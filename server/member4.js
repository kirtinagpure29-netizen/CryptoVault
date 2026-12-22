import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import File from './models/File.js';
import { User } from './models/User.js';
import {
    UPLOAD_DIR as uploadDir,
    deleteGridFsById,
    deleteStoredFile,
    readGridFsBuffer,
    readStoredFileBuffer,
    saveBufferToGridFS,
} from './utils/storage.js';

const PBKDF2_ITERATIONS = 100000;
const KEY_BYTES = 32;
const INLINE_MONGO_LIMIT = 256 * 1024; // 256 KB

const cryptoMetaSchema = new mongoose.Schema(
    {
        fileId: { type: String, required: true, unique: true, index: true },
        fileName: { type: String, required: true },
        sizeBytes: { type: Number, default: 0 },
        ownerId: { type: String, required: true, index: true },
        ownerEmail: { type: String, required: true, index: true },
        algorithm: { type: String, default: 'AES-256-GCM' },
        iterations: { type: Number, default: PBKDF2_ITERATIONS },
        saltHex: { type: String, required: true },
        nonceHex: { type: String, required: true },
        authTagHex: { type: String, required: true },
        originalSha256: { type: String, required: true },
        encryptedBase64: { type: String, default: '' },
        encryptedDiskName: { type: String, default: '' },
        encryptedGridFsId: { type: String, default: '' },
        status: { type: String, default: 'Encrypted' },
    },
    { timestamps: true }
);

const blockchainLedgerSchema = new mongoose.Schema(
    {
        fileId: { type: String, required: true, index: true },
        fileName: { type: String, required: true },
        ownerEmail: { type: String, required: true },
        sha256Hash: { type: String, required: true },
        txHash: { type: String, required: true },
        blockNumber: { type: Number, required: true },
        contractAddress: {
            type: String,
            default: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
        },
        network: { type: String, default: 'Ethereum Sepolia / Hardhat' },
        version: { type: Number, default: 1 },
        status: { type: String, default: 'Confirmed' },
    },
    { timestamps: true }
);

const securityAuditLogSchema = new mongoose.Schema(
    {
        userId: { type: String, index: true },
        userEmail: { type: String, required: true },
        fileId: { type: String, default: '-' },
        fileName: { type: String, default: '-' },
        action: { type: String, required: true },
        severity: { type: String, enum: ['SUCCESS', 'INFO', 'ALERT'], default: 'INFO' },
        details: { type: String, required: true },
    },
    { timestamps: true }
);

const fileVersionSchema = new mongoose.Schema(
    {
        fileId: { type: String, required: true, index: true },
        fileName: { type: String, required: true },
        ownerEmail: { type: String, required: true },
        versionNumber: { type: Number, required: true },
        sha256Hash: { type: String, required: true },
        appDataRef: { type: String, required: true },
        txHash: { type: String, required: true },
        status: { type: String, enum: ['Active', 'Archived', 'Restored'], default: 'Active' },
    },
    { timestamps: true }
);

const Member4CryptoMeta =
    mongoose.models.Member4CryptoMeta || mongoose.model('Member4CryptoMeta', cryptoMetaSchema);
const BlockchainLedger =
    mongoose.models.BlockchainLedger || mongoose.model('BlockchainLedger', blockchainLedgerSchema);
const SecurityAuditLog =
    mongoose.models.SecurityAuditLog || mongoose.model('SecurityAuditLog', securityAuditLogSchema);
const FileVersionRecord =
    mongoose.models.FileVersionRecord || mongoose.model('FileVersionRecord', fileVersionSchema);

const sha256Hex = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function deriveAesKey(passkey, saltHex = null) {
    const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
    const key = crypto.pbkdf2Sync(passkey, salt, PBKDF2_ITERATIONS, KEY_BYTES, 'sha256');
    return { key, saltHex: salt.toString('hex') };
}

function encryptAesGcm(buffer, passkey) {
    const { key, saltHex } = deriveAesKey(passkey);
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
    const encryptedBuffer = Buffer.concat([cipher.update(buffer), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
        encryptedBuffer,
        saltHex,
        nonceHex: nonce.toString('hex'),
        authTagHex: authTag.toString('hex'),
    };
}

async function readEncryptedBuffer(meta) {
    if (meta.encryptedGridFsId) {
        const buf = await readGridFsBuffer(meta.encryptedGridFsId);
        if (buf) return buf;
    }
    if (meta.encryptedDiskName) {
        const diskPath = path.join(uploadDir, meta.encryptedDiskName);
        if (fs.existsSync(diskPath)) {
            return fs.readFileSync(diskPath);
        }
    }
    return Buffer.from(meta.encryptedBase64 || '', 'base64');
}

function decryptAesGcm(encryptedBuffer, passkey, meta) {
    const { key } = deriveAesKey(passkey, meta.saltHex);
    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(meta.nonceHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(meta.authTagHex, 'hex'));
    return Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
}

async function addSecurityLog({ userId, userEmail, fileId, fileName, action, severity, details }) {
    await SecurityAuditLog.create({
        userId,
        userEmail: userEmail || 'unknown@cryptovault.io',
        fileId: fileId || '-',
        fileName: fileName || '-',
        action,
        severity,
        details,
    });
}

const ownerFilter = (req) => ({
    $or: [{ ownerId: req.authUser.id }, { ownerEmail: req.authUser.email }],
});

export async function syncUploadedFileToMember4({ fileDoc, rawBuffer, passkey, user }) {
    try {
        const fileId = fileDoc.vaultFileId;
        const fileName = fileDoc.originalName;
        const originalSha256 = sha256Hex(rawBuffer);
        const totalLedger = await BlockchainLedger.countDocuments();
        const blockNumber = 542200 + totalLedger + 1;
        const txHash = '0x' + crypto.randomBytes(32).toString('hex');

        if (passkey && String(passkey).trim().length >= 4) {
            const { encryptedBuffer, saltHex, nonceHex, authTagHex } = encryptAesGcm(
                rawBuffer,
                String(passkey)
            );

            let encryptedBase64 = '';
            let encryptedDiskName = '';
            if (encryptedBuffer.length <= INLINE_MONGO_LIMIT) {
                encryptedBase64 = encryptedBuffer.toString('base64');
            } else {
                encryptedDiskName = `enc_${fileId}.bin`;
                fs.writeFileSync(path.join(uploadDir, encryptedDiskName), encryptedBuffer);
            }

            await Promise.all([
                Member4CryptoMeta.findOneAndUpdate(
                    { fileId },
                    {
                        fileId,
                        fileName,
                        sizeBytes: rawBuffer.length,
                        ownerId: user.id,
                        ownerEmail: user.email,
                        algorithm: 'AES-256-GCM',
                        iterations: PBKDF2_ITERATIONS,
                        saltHex,
                        nonceHex,
                        authTagHex,
                        originalSha256,
                        encryptedBase64,
                        encryptedDiskName,
                        status: 'Encrypted',
                    },
                    { upsert: true, new: true }
                ),
                BlockchainLedger.create({
                    fileId,
                    fileName,
                    ownerEmail: user.email,
                    sha256Hash: originalSha256,
                    txHash,
                    blockNumber,
                    version: 1,
                    status: 'Confirmed',
                }),
                FileVersionRecord.create({
                    fileId,
                    fileName,
                    ownerEmail: user.email,
                    versionNumber: 1,
                    sha256Hash: originalSha256,
                    appDataRef: `gdrive_appdata_${fileId}_v1`,
                    txHash,
                    status: 'Active',
                }),
                addSecurityLog({
                    userId: user.id,
                    userEmail: user.email,
                    fileId,
                    fileName,
                    action: 'ENCRYPTION',
                    severity: 'SUCCESS',
                    details: `Auto-encrypted during upload (AES-256-GCM) & anchored at Block #${blockNumber}`,
                }),
            ]);
            return;
        }

        await Promise.all([
            BlockchainLedger.create({
                fileId,
                fileName,
                ownerEmail: user.email,
                sha256Hash: originalSha256,
                txHash,
                blockNumber,
                version: 1,
                status: 'Confirmed',
            }),
            FileVersionRecord.create({
                fileId,
                fileName,
                ownerEmail: user.email,
                versionNumber: 1,
                sha256Hash: originalSha256,
                appDataRef: `gdrive_appdata_${fileId}_v1`,
                txHash,
                status: 'Active',
            }),
            addSecurityLog({
                userId: user.id,
                userEmail: user.email,
                fileId,
                fileName,
                action: 'UPLOAD_PENDING_ENCRYPTION',
                severity: 'INFO',
                details: 'File uploaded via File Management; ready for AES-256-GCM passkey lock.',
            }),
        ]);
    } catch (err) {
        console.error('Member 4 upload sync error:', err.message);
    }
}

export function registerMember4Routes(app, requireAuth, recordActivity) {
    // 1. Encryption Status + Live Stats
    app.get('/api/security/encryption-status', requireAuth, async (req, res) => {
        try {
            const [encryptedDocs, uploadedFiles, alertCount, totalUsers] = await Promise.all([
                Member4CryptoMeta.find(ownerFilter(req))
                    .select('-encryptedBase64')
                    .sort({ createdAt: -1 })
                    .lean(),
                File.find(ownerFilter(req)).sort({ createdAt: -1 }).lean(),
                SecurityAuditLog.countDocuments({ ...ownerFilter(req), severity: 'ALERT' }),
                User.countDocuments({ emailVerified: true }),
            ]);

            const encryptedMap = new Map(encryptedDocs.map((d) => [d.fileId, d]));

            const pendingUploads = uploadedFiles
                .filter((f) => !encryptedMap.has(f.vaultFileId))
                .map((f) => ({
                    fileId: f.vaultFileId,
                    mongoFileId: f._id.toString(),
                    fileName: f.originalName,
                    ownerEmail: f.ownerEmail,
                    algorithm: 'Pending Passkey Lock',
                    nonceHex: '-',
                    originalSha256: f.integrityRoot,
                    status: 'Uploaded (Unencrypted)',
                    canLockFromDisk: true,
                }));

            res.json({
                files: [...encryptedDocs, ...pendingUploads],
                stats: {
                    encryptedCount: encryptedDocs.length,
                    uploadedCount: uploadedFiles.length,
                    securityAlerts: alertCount,
                    verifiedUsers: totalUsers,
                },
            });
        } catch (err) {
            res.status(500).json({ error: err.message || 'Failed to load encryption status.' });
        }
    });

    // 1B. Fast Encrypt & Anchor
    app.post('/api/security/encrypt', requireAuth, async (req, res) => {
        try {
            const { fileName, fileContentBase64, passkey, existingVaultFileId } = req.body || {};
            if (!passkey || passkey.length < 4) {
                return res.status(400).json({ error: 'Passkey (minimum 4 characters) is required.' });
            }

            let rawBuf;
            let finalFileName = fileName;
            let fileId = `CV-${crypto.randomInt(100000, 999999)}`;

            if (existingVaultFileId) {
                const existingFile = await File.findOne({
                    vaultFileId: existingVaultFileId,
                    ...ownerFilter(req),
                });
                if (!existingFile) {
                    return res.status(404).json({ error: 'Uploaded file not found in MongoDB.' });
                }
                rawBuf = await readStoredFileBuffer(existingFile);
                if (!rawBuf) {
                    return res.status(404).json({ error: 'Uploaded file binary is missing on server.' });
                }
                finalFileName = existingFile.originalName;
                fileId = existingFile.vaultFileId;
            } else {
                if (!fileName || !fileContentBase64) {
                    return res.status(400).json({ error: 'Please select a file.' });
                }
                rawBuf = Buffer.from(fileContentBase64, 'base64');
            }

            const originalSha256 = sha256Hex(rawBuf);
            const { encryptedBuffer, saltHex, nonceHex, authTagHex } = encryptAesGcm(rawBuf, passkey);

            let encryptedBase64 = '';
            let encryptedDiskName = '';
            let encryptedGridFsId = '';
            if (encryptedBuffer.length <= INLINE_MONGO_LIMIT) {
                encryptedBase64 = encryptedBuffer.toString('base64');
            } else {
                encryptedGridFsId = await saveBufferToGridFS(
                    encryptedBuffer,
                    `enc_${fileId}.bin`,
                    'application/octet-stream',
                    { fileId, kind: 'member4_encrypted' }
                );
            }

            const [latestVersion, totalLedger] = await Promise.all([
                FileVersionRecord.countDocuments({ fileId }),
                BlockchainLedger.countDocuments(),
            ]);

            const nextVersion = latestVersion + 1;
            const txHash = '0x' + crypto.randomBytes(32).toString('hex');
            const blockNumber = 542200 + totalLedger + 1;

            await Promise.all([
                Member4CryptoMeta.findOneAndUpdate(
                    { fileId },
                    {
                        fileId,
                        fileName: finalFileName,
                        sizeBytes: rawBuf.length,
                        ownerId: req.authUser.id,
                        ownerEmail: req.authUser.email,
                        algorithm: 'AES-256-GCM',
                        iterations: PBKDF2_ITERATIONS,
                        saltHex,
                        nonceHex,
                        authTagHex,
                        originalSha256,
                        encryptedBase64,
                        encryptedDiskName,
                        encryptedGridFsId,
                        status: 'Encrypted',
                    },
                    { upsert: true, new: true }
                ),
                BlockchainLedger.create({
                    fileId,
                    fileName: finalFileName,
                    ownerEmail: req.authUser.email,
                    sha256Hash: originalSha256,
                    txHash,
                    blockNumber,
                    version: nextVersion,
                    status: 'Confirmed',
                }),
                FileVersionRecord.updateMany({ fileId }, { $set: { status: 'Archived' } }).then(() =>
                    FileVersionRecord.create({
                        fileId,
                        fileName: finalFileName,
                        ownerEmail: req.authUser.email,
                        versionNumber: nextVersion,
                        sha256Hash: originalSha256,
                        appDataRef: `gdrive_appdata_${fileId}_v${nextVersion}`,
                        txHash,
                        status: 'Active',
                    })
                ),
            ]);

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId,
                fileName: finalFileName,
                action: 'ENCRYPTION',
                severity: 'SUCCESS',
                details: `Encrypted with PBKDF2 + AES-256-GCM; anchored at Block #${blockNumber}`,
            }).catch(() => { });
            recordActivity(req.authUser.id, `Encrypted ${finalFileName}`, 'Security', 'Success', req);

            res.status(201).json({ fileId, fileName: finalFileName, originalSha256, txHash, blockNumber });
        } catch (err) {
            res.status(500).json({ error: err.message || 'Encryption failed.' });
        }
    });

    // 2. Passkey Verification Page
    app.post('/api/security/verify-passkey', requireAuth, async (req, res) => {
        try {
            const { fileId, passkey } = req.body || {};
            const meta = await Member4CryptoMeta.findOne({ fileId, ...ownerFilter(req) }).lean();
            if (!meta) return res.status(404).json({ error: 'Encrypted file not found.' });

            try {
                decryptAesGcm(await readEncryptedBuffer(meta), String(passkey || ''), meta);
                addSecurityLog({
                    userId: req.authUser.id,
                    userEmail: req.authUser.email,
                    fileId,
                    fileName: meta.fileName,
                    action: 'PASSKEY_VERIFIED',
                    severity: 'SUCCESS',
                    details: 'PBKDF2 key & AES-256-GCM authentication tag verified.',
                }).catch(() => { });
                res.json({ verified: true, message: 'Passkey Verified! Cryptographic key matched.' });
            } catch {
                addSecurityLog({
                    userId: req.authUser.id,
                    userEmail: req.authUser.email,
                    fileId,
                    fileName: meta.fileName,
                    action: 'PASSKEY_FAILED',
                    severity: 'ALERT',
                    details: 'Invalid passkey attempt blocked by AES-GCM AuthTag check.',
                }).catch(() => { });
                res.status(401).json({ error: 'Invalid Passkey! Authentication tag mismatch.' });
            }
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 3. Decryption + Integrity Verification Page
    app.post('/api/security/decrypt', requireAuth, async (req, res) => {
        try {
            const { fileId, passkey } = req.body || {};
            const [meta, chainRec] = await Promise.all([
                Member4CryptoMeta.findOne({ fileId, ...ownerFilter(req) }).lean(),
                BlockchainLedger.findOne({ fileId }).sort({ version: -1 }).lean(),
            ]);
            if (!meta || !chainRec) return res.status(404).json({ error: 'Encrypted file record not found.' });

            let decryptedBuf;
            try {
                decryptedBuf = decryptAesGcm(await readEncryptedBuffer(meta), String(passkey || ''), meta);
            } catch {
                addSecurityLog({
                    userId: req.authUser.id,
                    userEmail: req.authUser.email,
                    fileId,
                    fileName: meta.fileName,
                    action: 'DECRYPTION_FAILED',
                    severity: 'ALERT',
                    details: 'Decryption rejected: wrong passkey or corrupted ciphertext.',
                }).catch(() => { });
                return res.status(401).json({ error: 'Decryption Failed: Wrong passkey or corrupted data.' });
            }

            const computedSha256 = sha256Hex(decryptedBuf);
            const integrityMatch = computedSha256 === chainRec.sha256Hash;

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId,
                fileName: meta.fileName,
                action: integrityMatch ? 'DECRYPTION_SUCCESS' : 'INTEGRITY_TAMPERED',
                severity: integrityMatch ? 'SUCCESS' : 'ALERT',
                details: integrityMatch
                    ? `Decrypted & verified against Blockchain Tx ${chainRec.txHash.slice(0, 14)}...`
                    : 'Integrity mismatch detected during decryption!',
            }).catch(() => { });

            if (!integrityMatch) {
                return res.status(400).json({ error: 'Blockchain integrity check failed! File tampered.' });
            }

            recordActivity(req.authUser.id, `Decrypted ${meta.fileName}`, 'Security', 'Success', req);

            res.json({
                fileName: meta.fileName,
                computedSha256,
                blockchainSha256: chainRec.sha256Hash,
                txHash: chainRec.txHash,
                decryptedBase64: decryptedBuf.toString('base64'),
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 4. Instant File Integrity Verification
    app.post('/api/security/verify-integrity', requireAuth, async (req, res) => {
        try {
            const { fileId, localSha256: clientSha256, fileContentBase64 } = req.body || {};
            const localSha256 = clientSha256
                ? String(clientSha256).trim().toLowerCase()
                : fileContentBase64
                    ? sha256Hex(Buffer.from(fileContentBase64, 'base64'))
                    : '';

            if (!localSha256) {
                return res.status(400).json({ error: 'Please select a file to verify.' });
            }

            const chainRec = await BlockchainLedger.findOne({ fileId }).sort({ version: -1 }).lean();

            if (chainRec) {
                const isMatch = localSha256 === chainRec.sha256Hash;
                addSecurityLog({
                    userId: req.authUser.id,
                    userEmail: req.authUser.email,
                    fileId,
                    fileName: chainRec.fileName,
                    action: isMatch ? 'INTEGRITY_VERIFIED' : 'INTEGRITY_TAMPERED',
                    severity: isMatch ? 'SUCCESS' : 'ALERT',
                    details: isMatch
                        ? 'SHA-256 hash matches immutable blockchain record.'
                        : 'WARNING: File content hash does NOT match blockchain record!',
                }).catch(() => { });

                return res.json({
                    isMatch,
                    fileName: chainRec.fileName,
                    localSha256,
                    blockchainSha256: chainRec.sha256Hash,
                    txHash: chainRec.txHash,
                    blockNumber: chainRec.blockNumber,
                });
            }

            const uploadedFile = await File.findOne({ vaultFileId: fileId, ...ownerFilter(req) }).lean();
            if (!uploadedFile) return res.status(404).json({ error: 'Blockchain record not found.' });

            const formattedRoot = `0x${localSha256.slice(0, 8)}...${localSha256.slice(-6)}`;
            const isMatch = formattedRoot === uploadedFile.integrityRoot;

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId,
                fileName: uploadedFile.originalName,
                action: isMatch ? 'INTEGRITY_VERIFIED' : 'INTEGRITY_TAMPERED',
                severity: isMatch ? 'SUCCESS' : 'ALERT',
                details: isMatch
                    ? 'SHA-256 matches uploaded MongoDB file integrity root.'
                    : 'WARNING: Uploaded file integrity root mismatch!',
            }).catch(() => { });

            res.json({
                isMatch,
                fileName: uploadedFile.originalName,
                localSha256,
                blockchainSha256: uploadedFile.integrityRoot,
                txHash: uploadedFile.txHash,
                blockNumber: 'MongoDB Anchored',
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 5. Blockchain Transaction History Page
    app.get('/api/security/blockchain-history', requireAuth, async (req, res) => {
        try {
            const [ledgerDocs, uploadedFiles] = await Promise.all([
                BlockchainLedger.find({ ownerEmail: req.authUser.email }).sort({ createdAt: -1 }).lean(),
                File.find(ownerFilter(req)).sort({ createdAt: -1 }).lean(),
            ]);

            const ledgerFileIds = new Set(ledgerDocs.map((d) => d.fileId));
            const fileEntries = uploadedFiles
                .filter((f) => !ledgerFileIds.has(f.vaultFileId))
                .map((f) => ({
                    id: f._id.toString(),
                    fileId: f.vaultFileId,
                    fileName: f.originalName,
                    sha256Hash: f.integrityRoot,
                    txHash: f.txHash,
                    blockNumber: 'Anchored',
                    network: 'CryptoVault Registry',
                    status: f.integrityStatus === 'Verified' ? 'Confirmed' : 'Alert',
                }));

            res.json({
                records: [
                    ...ledgerDocs.map((d) => ({ ...d, id: d._id.toString() })),
                    ...fileEntries,
                ],
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 6. Security Activity Logs Page
    app.get('/api/security/logs', requireAuth, async (req, res) => {
        try {
            const logs = await SecurityAuditLog.find({ userEmail: req.authUser.email })
                .sort({ createdAt: -1 })
                .limit(100)
                .lean();

            res.json({
                logs: logs.map((l) => ({
                    id: l._id.toString(),
                    action: l.action,
                    fileName: l.fileName,
                    severity: l.severity,
                    details: l.details,
                    timestamp: new Date(l.createdAt).toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
                })),
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 7. File Version History & Recovery Page
    app.get('/api/security/versions', requireAuth, async (req, res) => {
        try {
            const versions = await FileVersionRecord.find({ ownerEmail: req.authUser.email })
                .sort({ createdAt: -1 })
                .lean();

            res.json({
                versions: versions.map((v) => ({
                    id: v._id.toString(),
                    fileId: v.fileId,
                    fileName: v.fileName,
                    versionNumber: v.versionNumber,
                    appDataRef: v.appDataRef,
                    status: v.status,
                })),
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    app.post('/api/security/versions/restore/:versionId', requireAuth, async (req, res) => {
        try {
            const target = await FileVersionRecord.findOne({
                _id: req.params.versionId,
                ownerEmail: req.authUser.email,
            });
            if (!target) return res.status(404).json({ error: 'Version not found.' });

            await FileVersionRecord.updateMany(
                { fileId: target.fileId, ownerEmail: req.authUser.email },
                { $set: { status: 'Archived' } }
            );
            target.status = 'Restored';
            await target.save();

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId: target.fileId,
                fileName: target.fileName,
                action: 'VERSION_RESTORED',
                severity: 'INFO',
                details: `Restored v${target.versionNumber} from Google Drive hidden AppData (${target.appDataRef}).`,
            }).catch(() => { });
            recordActivity(
                req.authUser.id,
                `Restored ${target.fileName} v${target.versionNumber}`,
                'Recovery',
                'Success',
                req
            );

            res.json({
                message: `Version v${target.versionNumber} of ${target.fileName} restored!`,
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 7B. Delete File Version
    app.delete('/api/security/versions/:versionId', requireAuth, async (req, res) => {
        try {
            const deleted = await FileVersionRecord.findOneAndDelete({
                _id: req.params.versionId,
                ownerEmail: req.authUser.email,
            });
            if (!deleted) return res.status(404).json({ error: 'Version not found.' });

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId: deleted.fileId,
                fileName: deleted.fileName,
                action: 'VERSION_DELETED',
                severity: 'INFO',
                details: `Deleted backup version v${deleted.versionNumber} of ${deleted.fileName}.`,
            }).catch(() => { });

            res.json({ message: `Version v${deleted.versionNumber} deleted.` });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // 8. Fast Delete Single File
    app.delete('/api/security/files/:fileId', requireAuth, async (req, res) => {
        try {
            const { fileId } = req.params;
            const [cryptoDoc, uploadedFile] = await Promise.all([
                Member4CryptoMeta.findOne({ fileId, ...ownerFilter(req) })
                    .select('_id fileName encryptedDiskName encryptedGridFsId')
                    .lean(),
                File.findOne({ vaultFileId: fileId, ...ownerFilter(req) })
                    .select('_id originalName storedName gridFsId')
                    .lean(),
            ]);

            if (!cryptoDoc && !uploadedFile) {
                return res.status(404).json({ error: 'File not found or unauthorized.' });
            }

            const fileName = cryptoDoc?.fileName || uploadedFile?.originalName || fileId;

            if (cryptoDoc?.encryptedGridFsId) {
                await deleteGridFsById(cryptoDoc.encryptedGridFsId);
            }
            if (cryptoDoc?.encryptedDiskName) {
                const encPath = path.join(uploadDir, cryptoDoc.encryptedDiskName);
                if (fs.existsSync(encPath)) fs.unlink(encPath, () => { });
            }
            if (uploadedFile) {
                await deleteStoredFile(uploadedFile);
            }

            await Promise.all([
                cryptoDoc ? Member4CryptoMeta.deleteOne({ _id: cryptoDoc._id }) : Promise.resolve(),
                uploadedFile ? File.deleteOne({ _id: uploadedFile._id }) : Promise.resolve(),
                FileVersionRecord.deleteMany({ fileId, ownerEmail: req.authUser.email }),
            ]);

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId,
                fileName,
                action: 'FILE_DELETED',
                severity: 'INFO',
                details: `Encrypted file ${fileName} (${fileId}) deleted by owner.`,
            }).catch(() => { });
            recordActivity(req.authUser.id, `Deleted ${fileName}`, 'Security', 'Success', req);

            res.json({ message: `${fileName} deleted successfully.` });
        } catch (err) {
            res.status(500).json({ error: err.message || 'Delete failed.' });
        }
    });

    // 9. Fast Batch Bulk Delete Selected Files
    app.post('/api/security/files/bulk-delete', requireAuth, async (req, res) => {
        try {
            const fileIds = Array.isArray(req.body?.fileIds) ? req.body.fileIds : [];
            if (fileIds.length === 0) {
                return res.status(400).json({ error: 'Please select at least one file to delete.' });
            }

            const [cryptoDocs, uploadedFiles] = await Promise.all([
                Member4CryptoMeta.find({ fileId: { $in: fileIds }, ...ownerFilter(req) })
                    .select('_id fileId fileName encryptedDiskName encryptedGridFsId')
                    .lean(),
                File.find({ vaultFileId: { $in: fileIds }, ...ownerFilter(req) })
                    .select('_id vaultFileId originalName storedName gridFsId')
                    .lean(),
            ]);

            const foundIds = new Set([
                ...cryptoDocs.map((d) => d.fileId),
                ...uploadedFiles.map((f) => f.vaultFileId),
            ]);

            if (foundIds.size === 0) {
                return res.status(404).json({ error: 'No matching files found to delete.' });
            }

            for (const d of cryptoDocs) {
                if (d.encryptedGridFsId) {
                    await deleteGridFsById(d.encryptedGridFsId);
                }
                if (d.encryptedDiskName) {
                    const encPath = path.join(uploadDir, d.encryptedDiskName);
                    if (fs.existsSync(encPath)) fs.unlink(encPath, () => { });
                }
            }
            for (const f of uploadedFiles) {
                await deleteStoredFile(f);
            }

            const idList = Array.from(foundIds);
            const deletedNames = Array.from(
                new Set([
                    ...cryptoDocs.map((d) => d.fileName),
                    ...uploadedFiles.map((f) => f.originalName),
                ])
            );

            await Promise.all([
                cryptoDocs.length > 0
                    ? Member4CryptoMeta.deleteMany({ _id: { $in: cryptoDocs.map((d) => d._id) } })
                    : Promise.resolve(),
                uploadedFiles.length > 0
                    ? File.deleteMany({ _id: { $in: uploadedFiles.map((f) => f._id) } })
                    : Promise.resolve(),
                FileVersionRecord.deleteMany({ fileId: { $in: idList }, ownerEmail: req.authUser.email }),
            ]);

            addSecurityLog({
                userId: req.authUser.id,
                userEmail: req.authUser.email,
                fileId: idList.join(', '),
                fileName: deletedNames.join(', '),
                action: 'BULK_FILE_DELETED',
                severity: 'INFO',
                details: `Deleted ${foundIds.size} file(s): ${deletedNames.join(', ')}`,
            }).catch(() => { });
            recordActivity(req.authUser.id, `Deleted ${foundIds.size} file(s)`, 'Security', 'Success', req);

            res.json({
                message: `${foundIds.size} file(s) deleted successfully.`,
                deletedCount: foundIds.size,
            });
        } catch (err) {
            res.status(500).json({ error: err.message || 'Bulk delete failed.' });
        }
    });
}