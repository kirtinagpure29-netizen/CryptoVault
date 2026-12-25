import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const BUCKET_NAME = 'cryptovault_files';

function getBucket() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection is not ready.');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
}

function toObjectId(id) {
  if (!id) return null;
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch {
    return null;
  }
}

export async function saveBufferToGridFS(buffer, filename, contentType = 'application/octet-stream', metadata = {}) {
  const bucket = getBucket();
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename || 'file', {
      contentType,
      metadata,
    });
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(uploadStream.id.toString()));
    uploadStream.end(buffer);
  });
}

export function saveBufferLocally(buffer, storedName) {
  if (!storedName) return '';
  const localPath = getLocalFilePath(storedName);
  fs.writeFileSync(localPath, buffer);
  return localPath;
}

export async function readGridFsBuffer(gridFsId) {
  const oid = toObjectId(gridFsId);
  if (!oid) return null;
  const bucket = getBucket();
  return new Promise((resolve, reject) => {
    const chunks = [];
    const stream = bucket.openDownloadStream(oid);
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', (err) => {
      if (err?.code === 'ENOENT' || /FileNotFound/i.test(String(err?.message))) {
        return resolve(null);
      }
      reject(err);
    });
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

export async function deleteGridFsById(gridFsId) {
  const oid = toObjectId(gridFsId);
  if (!oid) return;
  try {
    const bucket = getBucket();
    await bucket.delete(oid);
  } catch {
    // Ignore if already deleted or missing
  }
}

export async function gridFsFileExists(gridFsId) {
  const oid = toObjectId(gridFsId);
  if (!oid) return false;
  try {
    const bucket = getBucket();
    const docs = await bucket.find({ _id: oid }).limit(1).toArray();
    return docs.length > 0;
  } catch {
    return false;
  }
}

export function getLocalFilePath(storedName) {
  if (!storedName) return '';
  return path.join(UPLOAD_DIR, storedName);
}

export async function storedFileExists(fileDoc) {
  if (!fileDoc) return false;
  if (fileDoc.gridFsId && (await gridFsFileExists(fileDoc.gridFsId))) {
    return true;
  }
  const localPath = getLocalFilePath(fileDoc.storedName);
  return Boolean(localPath && fs.existsSync(localPath));
}

export async function readStoredFileBuffer(fileDoc) {
  if (!fileDoc) return null;
  if (fileDoc.gridFsId) {
    const buf = await readGridFsBuffer(fileDoc.gridFsId);
    if (buf) return buf;
  }
  const localPath = getLocalFilePath(fileDoc.storedName);
  if (localPath && fs.existsSync(localPath)) {
    return fs.readFileSync(localPath);
  }
  return null;
}

export async function replaceStoredFileBuffer(fileDoc, buffer, contentType) {
  const oldGridFsId = fileDoc.gridFsId || '';
  const newGridFsId = await saveBufferToGridFS(
    buffer,
    fileDoc.originalName || fileDoc.storedName || 'file',
    contentType || fileDoc.mimeType || 'application/octet-stream',
    { vaultFileId: fileDoc.vaultFileId, storedName: fileDoc.storedName }
  );

  fileDoc.gridFsId = newGridFsId;
  fileDoc.storageProvider = 'gridfs';

  if (oldGridFsId && oldGridFsId !== newGridFsId) {
    await deleteGridFsById(oldGridFsId);
  }

  const localPath = getLocalFilePath(fileDoc.storedName);
  if (localPath && fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
    } catch {
      // ignore cleanup error
    }
  }

  return newGridFsId;
}

export async function deleteStoredFile(fileDoc) {
  if (!fileDoc) return;
  if (fileDoc.gridFsId) {
    await deleteGridFsById(fileDoc.gridFsId);
  }
  const localPath = getLocalFilePath(fileDoc.storedName);
  if (localPath && fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
    } catch {
      // ignore cleanup error
    }
  }
}

export async function streamStoredFileToResponse(fileDoc, res, { disposition = 'attachment', fileName } = {}) {
  const downloadName = fileName || fileDoc.originalName || 'cryptovault-file';
  const contentType = fileDoc.mimeType || 'application/octet-stream';

  if (fileDoc.gridFsId && (await gridFsFileExists(fileDoc.gridFsId))) {
    const oid = toObjectId(fileDoc.gridFsId);
    const bucket = getBucket();
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(downloadName)}"`);
    const stream = bucket.openDownloadStream(oid);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).json({ error: 'Stored file is missing on server.' });
      } else {
        res.end();
      }
    });
    stream.pipe(res);
    return true;
  }

  const localPath = getLocalFilePath(fileDoc.storedName);
  if (localPath && fs.existsSync(localPath)) {
    if (disposition === 'inline') {
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(downloadName)}"`);
      fs.createReadStream(localPath).pipe(res);
    } else {
      res.download(localPath, downloadName);
    }
    return true;
  }

  return false;
}