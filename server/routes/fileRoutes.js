import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import File from '../models/File.js';
import { syncUploadedFileToMember4 } from '../member4.js';

const router = express.Router();
const uploadDir = path.resolve('uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${crypto.randomUUID()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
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
  driveFileId: doc.driveFileId || doc.storageKey || 'local',
  integrityRoot: doc.integrityRoot || '0xpending',
  txHash: doc.txHash || '0xpending',
  uploadedAt: doc.createdAt
    ? new Date(doc.createdAt).toISOString().replace('T', ' ').slice(0, 16)
    : 'Just now',
});

const ownerFilter = (req) => ({
  $or: [{ ownerId: req.authUser.id }, { ownerEmail: req.authUser.email }],
});

// Upload a file + compute real SHA-256 integrity root + save to MongoDB
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file.' });
    }

    const fileBuffer = fs.readFileSync(req.file.path);
    const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    const integrityRoot = `0x${sha256.slice(0, 8)}...${sha256.slice(-6)}`;
    const txHash = `0x${crypto.randomBytes(16).toString('hex').slice(0, 8)}...${crypto.randomBytes(4).toString('hex')}`;

    const recoveryEnabled = String(req.body?.recoveryEnabled) === 'true';
    const fragments = Math.max(1, Number(req.body?.fragments) || Math.ceil(req.file.size / (256 * 1024)));

    const savedFile = await File.create({
      vaultFileId: `CV-${crypto.randomInt(1000, 9999)}`,
      originalName: req.file.originalname,
      storedName: req.file.filename,
      mimeType: req.file.mimetype || 'application/octet-stream',
      category: detectCategory(req.file.originalname, req.file.mimetype),
      size: req.file.size,
      encryptedSize: Math.round(req.file.size * 1.03),
      fragments,
      version: 'v1.0',
      recoveryEnabled,
      integrityStatus: 'Verified',
      corruptedFragment: null,
      integrityRoot,
      txHash,
      driveFileId: `local_${req.file.filename.slice(0, 12)}`,
      ownerId: req.authUser.id,
      ownerEmail: req.authUser.email,
      storageKey: req.file.filename,
      storageProvider: 'local',
    });

    const uploadPasskey =
      req.body?.passkey || req.body?.password || req.body?.encryptionKey || '';

    await syncUploadedFileToMember4({
      fileDoc: savedFile,
      rawBuffer: fileBuffer,
      passkey: uploadPasskey,
      user: req.authUser,
    });

    res.status(201).json({
      message: 'File uploaded and saved to MongoDB.',
      file: formatFileDoc(savedFile),
    });
  } catch (error) {
    if (req.file) fs.unlink(req.file.path, () => { });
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

// Update AIRP recovery in bulk (for Select Manually & Select All)
router.patch('/bulk-recovery', async (req, res) => {
  try {
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    for (const u of updates) {
      if (!u?.mongoId) continue;
      await File.updateOne(
        { _id: u.mongoId, ...ownerFilter(req) },
        { $set: { recoveryEnabled: Boolean(u.recoveryEnabled) } }
      );
    }
    const files = await File.find(ownerFilter(req)).sort({ createdAt: -1 });
    res.json({ files: files.map(formatFileDoc) });
  } catch {
    res.status(500).json({ error: 'Failed to update recovery preferences.' });
  }
});

// AIRP Verify / Recover status update
router.patch('/:id/airp', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    file.integrityStatus = 'Verified';
    file.corruptedFragment = null;
    await file.save();

    res.json({ file: formatFileDoc(file) });
  } catch {
    res.status(500).json({ error: 'AIRP verification update failed.' });
  }
});

// Download a file
router.get('/:id/download', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const filePath = path.join(uploadDir, file.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Stored file is missing on server.' });
    }

    res.download(filePath, file.originalName);
  } catch {
    res.status(500).json({ error: 'Download failed.' });
  }
});

// Delete a file from disk + MongoDB
router.delete('/:id', async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const filePath = path.join(uploadDir, file.storedName);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await File.deleteOne({ _id: file._id });
    res.json({ message: 'File deleted successfully.' });
  } catch {
    res.status(500).json({ error: 'File deletion failed.' });
  }
});

export default router;