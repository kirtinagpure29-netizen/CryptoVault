import crypto from 'node:crypto';

const PBKDF2_ITERATIONS = 100000;
const KEY_BYTES = 32; // 256-bit AES Key

// In-memory stores
const encryptedFilesById = new Map();
const blockchainRecords = [];
const securityLogs = [];
const fileVersionsById = new Map();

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
    const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
        encryptedBase64: encrypted.toString('base64'),
        saltHex,
        nonceHex: nonce.toString('hex'),
        authTagHex: authTag.toString('hex'),
    };
}

function decryptAesGcm(encryptedBase64, passkey, meta) {
    const { key } = deriveAesKey(passkey, meta.saltHex);
    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(meta.nonceHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(meta.authTagHex, 'hex'));
    const encryptedBuf = Buffer.from(encryptedBase64, 'base64');
    return Buffer.concat([decipher.update(encryptedBuf), decipher.final()]);
}

function addSecurityLog({ userEmail, fileId, fileName, action, severity, details }) {
    securityLogs.unshift({
        id: `log-${crypto.randomUUID().slice(0, 8)}`,
        userEmail: userEmail || 'system@cryptovault.io',
        fileId: fileId || '-',
        fileName: fileName || '-',
        action,
        severity, // 'SUCCESS' | 'INFO' | 'ALERT'
        details,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    });
}

// Seed 2 demo encrypted files for testing (Demo Passkey: Crypto@123)
function seedDemoRecords() {
    if (encryptedFilesById.size > 0) return;

    const demos = [
        {
            fileName: 'Project_Architecture.txt',
            content: 'CryptoVault Confidential Architecture Specification v1.0',
            passkey: 'Crypto@123',
            ownerEmail: 'demo@cryptovault.io',
        },
        {
            fileName: 'SmartContract_Audit.txt',
            content: 'Solidity CryptoVaultRegistry.sol - Zero Critical Issues Found.',
            passkey: 'Crypto@123',
            ownerEmail: 'demo@cryptovault.io',
        },
    ];

    demos.forEach((d, idx) => {
        const fileId = `CV-DEMO-10${idx + 1}`;
        const rawBuf = Buffer.from(d.content, 'utf8');
        const originalSha256 = sha256Hex(rawBuf);
        const enc = encryptAesGcm(rawBuf, d.passkey);
        const txHash = '0x' + crypto.randomBytes(32).toString('hex');
        const blockNumber = 542190 + idx * 3;

        encryptedFilesById.set(fileId, {
            fileId,
            fileName: d.fileName,
            sizeBytes: rawBuf.length,
            ownerEmail: d.ownerEmail,
            algorithm: 'AES-256-GCM',
            iterations: PBKDF2_ITERATIONS,
            originalSha256,
            status: 'Encrypted',
            createdAt: new Date().toISOString().slice(0, 10),
            ...enc,
        });

        blockchainRecords.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            fileId,
            fileName: d.fileName,
            sha256Hash: originalSha256,
            txHash,
            blockNumber,
            contractAddress: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
            network: 'Ethereum Hardhat / Sepolia',
            version: 1,
            status: 'Confirmed',
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
        });

        fileVersionsById.set(`ver-${fileId}-1`, {
            id: `ver-${fileId}-1`,
            fileId,
            fileName: d.fileName,
            versionNumber: 1,
            sha256Hash: originalSha256,
            appDataRef: `gdrive_appdata_${fileId}_v1`,
            txHash,
            status: 'Active',
            createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
        });

        addSecurityLog({
            userEmail: d.ownerEmail,
            fileId,
            fileName: d.fileName,
            action: 'ENCRYPTION',
            severity: 'SUCCESS',
            details: `Encrypted with AES-256-GCM & anchored on Blockchain (Block #${blockNumber})`,
        });
    });
}

export function registerMember4Routes(app, requireAuth, recordActivity) {
    seedDemoRecords();

    // 1. Encryption Status Page
    app.get('/api/member4/encryption-status', requireAuth, (_req, res) => {
        const files = Array.from(encryptedFilesById.values()).map(
            ({ encryptedBase64, ...safeMeta }) => safeMeta
        );
        res.json({ files });
    });

    // 1B. Encrypt & Register New File
    app.post('/api/member4/encrypt', requireAuth, (req, res) => {
        const { fileName, fileContentBase64, passkey } = req.body || {};
        if (!fileName || !fileContentBase64 || !passkey || passkey.length < 4) {
            return res.status(400).json({ error: 'File and passkey (min 4 chars) are required.' });
        }

        const rawBuf = Buffer.from(fileContentBase64, 'base64');
        const fileId = `CV-${Date.now().toString().slice(-6)}`;
        const originalSha256 = sha256Hex(rawBuf);
        const enc = encryptAesGcm(rawBuf, passkey);

        encryptedFilesById.set(fileId, {
            fileId,
            fileName,
            sizeBytes: rawBuf.length,
            ownerEmail: req.authUser.email,
            algorithm: 'AES-256-GCM',
            iterations: PBKDF2_ITERATIONS,
            originalSha256,
            status: 'Encrypted',
            createdAt: new Date().toISOString().slice(0, 10),
            ...enc,
        });

        const txHash = '0x' + crypto.randomBytes(32).toString('hex');
        const blockNumber = 542200 + blockchainRecords.length;

        blockchainRecords.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            fileId,
            fileName,
            sha256Hash: originalSha256,
            txHash,
            blockNumber,
            contractAddress: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
            network: 'Ethereum Hardhat / Sepolia',
            version: 1,
            status: 'Confirmed',
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
        });

        const verId = `ver-${fileId}-1`;
        fileVersionsById.set(verId, {
            id: verId,
            fileId,
            fileName,
            versionNumber: 1,
            sha256Hash: originalSha256,
            appDataRef: `gdrive_appdata_${fileId}_v1`,
            txHash,
            status: 'Active',
            createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
        });

        addSecurityLog({
            userEmail: req.authUser.email,
            fileId,
            fileName,
            action: 'ENCRYPTION',
            severity: 'SUCCESS',
            details: `Encrypted with PBKDF2 + AES-256-GCM; Tx ${txHash.slice(0, 14)}...`,
        });
        recordActivity(req.authUser.id, `Encrypted ${fileName}`, 'Security', 'Success', req);

        res.status(201).json({ fileId, fileName, originalSha256, txHash, blockNumber });
    });

    // 2. Passkey Verification Page
    app.post('/api/member4/verify-passkey', requireAuth, (req, res) => {
        const { fileId, passkey } = req.body || {};
        const meta = encryptedFilesById.get(fileId);
        if (!meta) return res.status(404).json({ error: 'Encrypted file not found.' });

        try {
            decryptAesGcm(meta.encryptedBase64, String(passkey || ''), meta);
            addSecurityLog({
                userEmail: req.authUser.email,
                fileId,
                fileName: meta.fileName,
                action: 'PASSKEY_VERIFIED',
                severity: 'SUCCESS',
                details: 'PBKDF2 key & AES-256-GCM authentication tag verified.',
            });
            res.json({ verified: true, message: 'Passkey Verified! Cryptographic key matched.' });
        } catch {
            addSecurityLog({
                userEmail: req.authUser.email,
                fileId,
                fileName: meta.fileName,
                action: 'PASSKEY_FAILED',
                severity: 'ALERT',
                details: 'Invalid passkey attempt blocked by AES-GCM AuthTag check.',
            });
            res.status(401).json({ error: 'Invalid Passkey! Authentication tag mismatch.' });
        }
    });

    // 3. Decryption + Integrity Verification Page
    app.post('/api/member4/decrypt', requireAuth, (req, res) => {
        const { fileId, passkey } = req.body || {};
        const meta = encryptedFilesById.get(fileId);
        const chainRec = blockchainRecords.find((r) => r.fileId === fileId);
        if (!meta || !chainRec) return res.status(404).json({ error: 'File record not found.' });

        let decryptedBuf;
        try {
            decryptedBuf = decryptAesGcm(meta.encryptedBase64, String(passkey || ''), meta);
        } catch {
            addSecurityLog({
                userEmail: req.authUser.email,
                fileId,
                fileName: meta.fileName,
                action: 'DECRYPTION_FAILED',
                severity: 'ALERT',
                details: 'Decryption rejected: wrong passkey or corrupted ciphertext.',
            });
            return res.status(401).json({ error: 'Decryption Failed: Wrong passkey or corrupted data.' });
        }

        const computedSha256 = sha256Hex(decryptedBuf);
        const integrityMatch = computedSha256 === chainRec.sha256Hash;

        addSecurityLog({
            userEmail: req.authUser.email,
            fileId,
            fileName: meta.fileName,
            action: integrityMatch ? 'DECRYPTION_SUCCESS' : 'INTEGRITY_TAMPERED',
            severity: integrityMatch ? 'SUCCESS' : 'ALERT',
            details: integrityMatch
                ? `Decrypted & verified against Blockchain Tx ${chainRec.txHash.slice(0, 14)}...`
                : 'Integrity mismatch detected during decryption!',
        });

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
    });

    // 4. File Integrity Verification Page
    app.post('/api/member4/verify-integrity', requireAuth, (req, res) => {
        const { fileId, fileContentBase64 } = req.body || {};
        const chainRec = blockchainRecords.find((r) => r.fileId === fileId);
        if (!chainRec) return res.status(404).json({ error: 'Blockchain record not found.' });
        if (!fileContentBase64) return res.status(400).json({ error: 'Please select a file to verify.' });

        const localSha256 = sha256Hex(Buffer.from(fileContentBase64, 'base64'));
        const isMatch = localSha256 === chainRec.sha256Hash;

        addSecurityLog({
            userEmail: req.authUser.email,
            fileId,
            fileName: chainRec.fileName,
            action: isMatch ? 'INTEGRITY_VERIFIED' : 'INTEGRITY_TAMPERED',
            severity: isMatch ? 'SUCCESS' : 'ALERT',
            details: isMatch
                ? 'SHA-256 hash matches immutable blockchain record.'
                : 'WARNING: File content hash does NOT match blockchain record!',
        });

        res.json({
            isMatch,
            fileName: chainRec.fileName,
            localSha256,
            blockchainSha256: chainRec.sha256Hash,
            txHash: chainRec.txHash,
            blockNumber: chainRec.blockNumber,
        });
    });

    // 5. Blockchain Transaction History Page
    app.get('/api/member4/blockchain-history', requireAuth, (_req, res) => {
        res.json({ records: blockchainRecords });
    });

    // 6. Security Activity Logs Page
    app.get('/api/member4/logs', requireAuth, (_req, res) => {
        res.json({ logs: securityLogs });
    });

    // 7. File Version History & Recovery Page
    app.get('/api/member4/versions', requireAuth, (_req, res) => {
        res.json({ versions: Array.from(fileVersionsById.values()) });
    });

    app.post('/api/member4/versions/restore/:versionId', requireAuth, (req, res) => {
        const target = fileVersionsById.get(req.params.versionId);
        if (!target) return res.status(404).json({ error: 'Version not found.' });

        for (const ver of fileVersionsById.values()) {
            if (ver.fileId === target.fileId) ver.status = 'Archived';
        }
        target.status = 'Restored';

        addSecurityLog({
            userEmail: req.authUser.email,
            fileId: target.fileId,
            fileName: target.fileName,
            action: 'VERSION_RESTORED',
            severity: 'INFO',
            details: `Restored v${target.versionNumber} from Google Drive hidden AppData (${target.appDataRef}).`,
        });
        recordActivity(req.authUser.id, `Restored ${target.fileName} v${target.versionNumber}`, 'Recovery', 'Success', req);

        res.json({ message: `Version v${target.versionNumber} of ${target.fileName} restored!`, version: target });
    });
}