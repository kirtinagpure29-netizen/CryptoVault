import { savePasskeyVaultEntry } from './passkeyVaultRoutes.js';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import File from '../models/File.js';
import { User } from '../models/User.js';
import { syncUploadedFileToMember4 } from '../member4.js';
import {
  deleteGridFsById,
  deleteStoredFile,
  readStoredFileBuffer,
  saveBufferLocally,
  saveBufferToGridFS,
  streamStoredFileToResponse,
} from '../utils/storage.js';
import {
  buildCiphertextPreview,
  createDriveKeyBundle,
  decryptWithDek,
  encryptWithDek,
  generateFileDek,
  unwrapDekForServer,
  unwrapDekWithPasskey,
  unwrapDriveKeyBundle,
  wrapDekForServer,
  wrapDekWithPasskey,
} from '../utils/fileCrypto.js';
import {
  deleteXorParity,
  generateXorParity,
  verifyAndRecoverWithXor,
} from '../utils/xorRecovery.js';
import {
  checkDriveFileExists,
  uploadEncryptedFileToDrive,
} from '../utils/driveService.js';
import {
  buildOfficePreviewHtml,
  inferPreviewMimeType,
} from '../utils/officeConverter.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const detectCategory = (fileName = '', mime = '') => {
  const lower = fileName.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpg|jpeg|gif|webp|svg)$/.test(lower)) return 'Images';
  if (/\.(zip|rar|7z|tar|gz)$/.test(lower)) return 'Archives';
  return 'Documents';
};

const formatFileDoc = (doc) => ({
  id: doc.vaultFileId || `CV-${doc._id.toString().slice(-4).toUpperCase()}`,
  mongoId: doc._id.toString(),
  name: doc.originalName || 'Unnamed File',
  category: doc.category || detectCategory(doc.originalName, doc.mimeType),
  size: doc.size || 0,
  encryptedSize: doc.encryptedSize || Math.round((doc.size || 0) * 1.03),
  fragments: doc.fragments || 1,
  version: doc.version || 'v1.0',
  recoveryEnabled: Boolean(doc.recoveryEnabled),
  integrityStatus: doc.integrityStatus || 'Verified',
  corruptedFragment: doc.corruptedFragment || null,
  driveFileId: doc.driveFileId || doc.storageKey || 'gridfs',
  driveWebViewLink: doc.driveWebViewLink || '',
  uploadedToDrive: Boolean(doc.uploadedToDrive),
  integrityRoot: doc.integrityRoot || '0xpending',
  txHash: doc.txHash || '0xpending',
  isEncrypted: Boolean(doc.isEncrypted),
  uploadedAt: doc.createdAt
    ? new Date(doc.createdAt).toISOString().replace('T', ' ').slice(0, 16)
    : 'Just now',
});

const ownerFilter = (req) => ({
  $or: [{ ownerId: req.authUser.id }, { ownerEmail: req.authUser.email }],
});

// Upload a file + encrypt with AES-256-GCM + save to local folder AND MongoDB GridFS
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file.' });
    }

    const uploadPasskey =
      req.body?.passkey || req.body?.password || req.body?.encryptionKey || '';
    const passStr = String(uploadPasskey || '');
    const isStrongPasskey =
      passStr.length >= 8 &&
      /[A-Z]/.test(passStr) &&
      /[0-9]/.test(passStr) &&
      /[^A-Za-z0-9\s]/.test(passStr);

    if (!isStrongPasskey) {
      return res.status(400).json({
        error:
          'Password must be at least 8 characters and include 1 uppercase letter, 1 number, and 1 special character.',
      });
    }

    const plainBuffer = req.file.buffer;
    const dek = generateFileDek();
    const encryptedBuffer = encryptWithDek(plainBuffer, dek);
    const wrappedOwnerDek = wrapDekWithPasskey(dek, uploadPasskey);
    const wrappedShareDek = wrapDekForServer(dek);
    const { driveSalt, wrappedDriveKey } = createDriveKeyBundle(uploadPasskey);

    const sha256 = crypto.createHash('sha256').update(plainBuffer).digest('hex');
    const integrityRoot = `0x${sha256.slice(0, 8)}...${sha256.slice(-6)}`;
    const txHash = `0x${crypto.randomBytes(16).toString('hex').slice(0, 8)}...${crypto.randomBytes(4).toString('hex')}`;
    const storedName = `${crypto.randomUUID()}${path.extname(req.file.originalname)}.enc`;
    const vaultFileId = `CV-${crypto.randomInt(1000, 9999)}`;

    // 1. Save encrypted file in MongoDB GridFS
    const gridFsId = await saveBufferToGridFS(
      encryptedBuffer,
      `${req.file.originalname}.enc`,
      'application/octet-stream',
      { vaultFileId, ownerId: req.authUser.id }
    );

    // 2. Also save encrypted .enc file in local server/uploads/ folder
    saveBufferLocally(encryptedBuffer, storedName);

    const recoveryEnabled = String(req.body?.recoveryEnabled) === 'true';
    const fragments = Math.max(1, Number(req.body?.fragments) || Math.ceil(req.file.size / (256 * 1024)));

    // 3. Generate XOR parity chunk if recovery protection is enabled
    if (recoveryEnabled) {
      generateXorParity(encryptedBuffer, storedName);
    }

    const savedFile = await File.create({
      vaultFileId,
      originalName: req.file.originalname,
      storedName,
      mimeType: req.file.mimetype || 'application/octet-stream',
      category: detectCategory(req.file.originalname, req.file.mimetype),
      size: req.file.size,
      encryptedSize: encryptedBuffer.length,
      fragments,
      version: 'v1.0',
      recoveryEnabled,
      integrityStatus: 'Verified',
      corruptedFragment: null,
      integrityRoot,
      txHash,
      driveFileId: `local_${storedName.slice(0, 12)}`,
      driveWebViewLink: '',
      uploadedToDrive: false,
      ownerId: req.authUser.id,
      ownerEmail: req.authUser.email,
      storageKey: storedName,
      gridFsId,
      storageProvider: 'gridfs',
      isEncrypted: true,
      encryptionAlgorithm: 'AES-256-GCM',
      wrappedOwnerDek,
      wrappedShareDek,
      driveSalt,
      wrappedDriveKey,
    });

    await syncUploadedFileToMember4({
      fileDoc: savedFile,
      rawBuffer: plainBuffer,
      passkey: uploadPasskey,
      user: req.authUser,
    });

    const shouldSaveToVault = String(req.body?.saveToVault ?? 'true') !== 'false';
    let savedToVault = false;
    if (shouldSaveToVault) {
      try {
        const uid = String(req.authUser?.id || req.authUser?._id || '');
        if (uid && uploadPasskey) {
          await savePasskeyVaultEntry({
            userId: uid,
            fileId: String(savedFile._id),
            fileName: savedFile.originalName,
            label: savedFile.originalName,
            category: 'File Passkey',
            passkey: uploadPasskey,
            notes: 'Saved automatically on upload',
          });
          savedToVault = true;
        }
      } catch (vaultErr) {
        console.error('Auto-save to Passkey Vault failed:', vaultErr);
      }
    }

    res.status(201).json({
      message: 'File encrypted (AES-256-GCM) and saved to local folder and MongoDB.',
      file: formatFileDoc(savedFile),
      savedToVault,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'File upload failed.' });
  }
});

// List files belonging to the logged-in user
router.get('/', async (req, res) => {
  try {
    const files = await File.find(ownerFilter(req)).sort({ createdAt: -1 });
    res.json({ files: files.map(formatFileDoc) });
  } catch {
    res.status(500).json({ error: 'Could not retrieve files.' });
  }
});

// Update AIRP recovery in bulk + generate/remove real XOR parity chunks
router.patch('/bulk-recovery', async (req, res) => {
  try {
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    for (const u of updates) {
      if (!u?.mongoId) continue;
      const file = await File.findOne({ _id: u.mongoId, ...ownerFilter(req) });
      if (!file) continue;

      const enable = Boolean(u.recoveryEnabled);
      if (enable) {
        const storedBuffer = await readStoredFileBuffer(file);
        if (storedBuffer) {
          generateXorParity(storedBuffer, file.storedName);
        }
      } else {
        deleteXorParity(file.storedName);
      }

      file.recoveryEnabled = enable;
      await file.save();
    }
    const files = await File.find(ownerFilter(req)).sort({ createdAt: -1 });
    res.json({ files: files.map(formatFileDoc) });
  } catch {
    res.status(500).json({ error: 'Failed to update recovery preferences.' });
  }
});

// AIRP Verify & XOR Parity Recovery
router.patch('/:id/airp', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const storedBuffer = await readStoredFileBuffer(file);
    if (!storedBuffer) {
      return res.status(404).json({ error: 'Stored file is missing on server.' });
    }

    const result = verifyAndRecoverWithXor(storedBuffer, file.storedName);

    if (result.status === 'Unrecoverable') {
      file.integrityStatus = 'Tamper Alert';
      await file.save();
      return res.status(400).json({ error: result.message, file: formatFileDoc(file) });
    }

    if (result.recovered && result.recoveredBuffer) {
      saveBufferLocally(result.recoveredBuffer, file.storedName);
      if (file.gridFsId) {
        await deleteGridFsById(file.gridFsId);
        file.gridFsId = await saveBufferToGridFS(
          result.recoveredBuffer,
          `${file.originalName}.enc`,
          'application/octet-stream',
          { vaultFileId: file.vaultFileId, ownerId: req.authUser.id }
        );
      }
    }

    file.integrityStatus = 'Verified';
    file.corruptedFragment = null;
    await file.save();

    res.json({
      message: result.message,
      recovered: result.recovered,
      recoveredChunk: result.recoveredChunk || null,
      file: formatFileDoc(file),
    });
  } catch {
    res.status(500).json({ error: 'XOR parity recovery failed.' });
  }
});

// Return unreadable ciphertext preview (no passkey needed)
router.get('/:id/encrypted-preview', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const storedBuffer = await readStoredFileBuffer(file);
    if (!storedBuffer) {
      return res.status(404).json({ error: 'Stored file is missing on server.' });
    }

    const preview = buildCiphertextPreview(storedBuffer, 480);
    res.json({
      fileName: file.originalName,
      isEncrypted: Boolean(file.isEncrypted),
      algorithm: file.encryptionAlgorithm || 'AES-256-GCM',
      ...preview,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Could not load encrypted preview.' });
  }
});

// Decrypt and preview file using owner's passkey
router.post('/:id/decrypt-preview', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const passkey = req.body?.passkey || '';
    if (!passkey || String(passkey).length < 8) {
      return res.status(400).json({ error: 'Valid passkey (min 8 characters) is required.' });
    }

    const storedBuffer = await readStoredFileBuffer(file);
    if (!storedBuffer) {
      return res.status(404).json({ error: 'Stored file is missing on server.' });
    }

    let outputBuffer = storedBuffer;
    if (file.isEncrypted) {
      try {
        const dek = unwrapDekWithPasskey(file.wrappedOwnerDek, passkey);
        outputBuffer = decryptWithDek(storedBuffer, dek);
      } catch {
        return res.status(401).json({ error: 'Invalid passkey. AES-256-GCM decryption failed.' });
      }
    }

    // Stored file stays encrypted in GridFS/disk; preview is built only in memory
    const forceRaw = String(req.query?.raw || req.body?.raw || '') === 'true';
    if (!forceRaw) {
      const officeHtml = await buildOfficePreviewHtml(file.originalName, outputBuffer);
      if (officeHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-CryptoVault-Preview-Type', 'office-html');
        res.setHeader('Cache-Control', 'no-store');
        return res.send(officeHtml);
      }
    }

    const resolvedMime = inferPreviewMimeType(file.originalName, file.mimeType);
    res.setHeader('Content-Type', resolvedMime);
    res.setHeader('X-CryptoVault-Preview-Type', 'binary');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(file.originalName)}"`
    );
    res.send(outputBuffer);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Decryption failed.' });
  }
});


// Check if file still exists in Google Drive; if deleted/trashed in Drive, reset Drive status
router.get('/:id/drive-status', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    if (!file.uploadedToDrive || !file.driveFileId || file.driveFileId.startsWith('local_')) {
      return res.json({ existsInDrive: false, file: formatFileDoc(file) });
    }

    const user = await User.findOne({ id: req.authUser.id });
    if (!user?.googleDriveConnected || !user?.googleDriveTokens?.refresh_token) {
      return res.json({ existsInDrive: true, skippedCheck: true, file: formatFileDoc(file) });
    }

    const existsInDrive = await checkDriveFileExists({
      tokens: user.googleDriveTokens,
      onTokensRefreshed: async (newTokens) => {
        await User.updateOne(
          { id: user.id },
          { $set: { googleDriveTokens: { ...(user.googleDriveTokens || {}), ...newTokens } } }
        );
      },
      driveFileId: file.driveFileId,
    });

    if (!existsInDrive) {
      file.uploadedToDrive = false;
      file.driveWebViewLink = '';
      file.driveFileId = `local_${file.storedName.slice(0, 12)}`;
      await file.save();
    }

    res.json({ existsInDrive, file: formatFileDoc(file) });
  } catch {
    res.json({ existsInDrive: true, skippedCheck: true });
  }
});

// 1-click Upload encrypted file (.enc.html) to user's Google Drive (no passkey box needed here!)
router.post('/:id/upload-to-drive', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    if (!file.wrappedDriveKey || !file.driveSalt || !file.wrappedShareDek) {
      return res.status(400).json({
        error: 'This older file was uploaded before Drive passkey view was enabled. Please upload this file again first.',
      });
    }

    const user = await User.findOne({ id: req.authUser.id });
    if (!user?.googleDriveConnected || !user?.googleDriveTokens?.refresh_token) {
      return res.status(400).json({
        error: 'Please connect your Google Drive account first.',
        needsDriveAuth: true,
      });
    }

    const storedBuffer = await readStoredFileBuffer(file);
    if (!storedBuffer) {
      return res.status(404).json({ error: 'Encrypted file payload missing on server.' });
    }

    const dek = unwrapDekForServer(file.wrappedShareDek);
    const plainBuffer = file.isEncrypted ? decryptWithDek(storedBuffer, dek) : storedBuffer;
    const { salt, driveKey } = unwrapDriveKeyBundle(file.driveSalt, file.wrappedDriveKey);

    const rawAppUrl = (process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}` || '').trim();
    const appUrl =
      !rawAppUrl || /localhost|127\.0\.0\.1/i.test(rawAppUrl)
        ? 'https://cryptovault-d8em.onrender.com'
        : rawAppUrl.replace(/\/+$/, '');

    const result = await uploadEncryptedFileToDrive({
      tokens: user.googleDriveTokens,
      onTokensRefreshed: async (newTokens) => {
        await User.updateOne(
          { id: user.id },
          { $set: { googleDriveTokens: { ...(user.googleDriveTokens || {}), ...newTokens } } }
        );
      },
      originalName: file.originalName,
      vaultFileId: file.vaultFileId,
      mimeType: file.mimeType,
      plainBuffer,
      encryptedBuffer: storedBuffer,
      salt,
      driveKey,
      appUrl,
    });

    file.driveFileId = result.driveFileId;
    file.driveWebViewLink = result.driveWebViewLink;
    file.uploadedToDrive = true;
    await file.save();

    res.json({
      message: 'Encrypted file uploaded to Google Drive.',
      file: formatFileDoc(file),
      driveFileId: result.driveFileId,
      driveWebViewLink: result.driveWebViewLink,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Google Drive upload failed.' });
  }
});

// Download a file (requires valid passkey for encrypted files; streams raw .enc if ?raw=true)
router.get('/:id/download', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    if (file.isEncrypted && String(req.query?.raw) !== 'true') {
      const passkey = req.headers['x-file-passkey'] || req.query?.passkey || '';
      if (!passkey || String(passkey).length < 8) {
        return res.status(401).json({ error: 'Passkey is required to decrypt and download this file.' });
      }

      const storedBuffer = await readStoredFileBuffer(file);
      if (!storedBuffer) {
        return res.status(404).json({ error: 'Stored file is missing on server.' });
      }

      try {
        const dek = unwrapDekWithPasskey(file.wrappedOwnerDek, passkey);
        const plainBuffer = decryptWithDek(storedBuffer, dek);
        res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.originalName)}"`);
        return res.send(plainBuffer);
      } catch {
        return res.status(401).json({ error: 'Invalid passkey. AES-256-GCM decryption failed.' });
      }
    }

    const streamed = await streamStoredFileToResponse(file, res, {
      disposition: 'attachment',
      fileName: file.isEncrypted ? `${file.originalName}.enc` : file.originalName,
    });
    if (!streamed) {
      return res.status(404).json({ error: 'Stored file is missing on server.' });
    }
  } catch {
    if (!res.headersSent) {
      res.status(500).json({ error: 'Download failed.' });
    }
  }
});

// Delete a file from GridFS/disk + parity files + MongoDB
router.delete('/:id', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    await deleteStoredFile(file);
    deleteXorParity(file.storedName);
    await File.deleteOne({ _id: file._id });
    res.json({ message: 'File deleted successfully.' });
  } catch {
    res.status(500).json({ error: 'File deletion failed.' });
  }
});

export default router;