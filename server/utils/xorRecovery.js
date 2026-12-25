import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { UPLOAD_DIR } from './storage.js';

const DATA_CHUNKS = 3; // 3 data chunks + 1 XOR parity chunk (~33% overhead)

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const getParityPaths = (storedName) => ({
  parityPath: path.join(UPLOAD_DIR, `${storedName}.parity`),
  metaPath: path.join(UPLOAD_DIR, `${storedName}.parity.json`),
});

function splitIntoChunks(buffer, chunkSize) {
  const chunks = [];
  for (let i = 0; i < DATA_CHUNKS; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, buffer.length);
    const slice = start < buffer.length ? buffer.subarray(start, end) : Buffer.alloc(0);

    // Pad last chunk with 0s to match chunkSize so byte-by-byte XOR works evenly
    const padded = Buffer.alloc(chunkSize);
    slice.copy(padded, 0);
    chunks.push(padded);
  }
  return chunks;
}

function xorBuffers(buffers) {
  const length = buffers[0].length;
  const result = Buffer.alloc(length);
  for (const buf of buffers) {
    for (let i = 0; i < length; i++) {
      result[i] ^= buf[i];
    }
  }
  return result;
}

// Generate 1 XOR parity chunk + SHA-256 checksums for all 3 chunks
export function generateXorParity(fileBuffer, storedName) {
  if (!fileBuffer || fileBuffer.length === 0 || !storedName) return null;

  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  const chunkSize = Math.max(1, Math.ceil(fileBuffer.length / DATA_CHUNKS));
  const chunks = splitIntoChunks(fileBuffer, chunkSize);
  const parityChunk = xorBuffers(chunks);
  const chunkHashes = chunks.map((c) => sha256(c));

  const { parityPath, metaPath } = getParityPaths(storedName);
  fs.writeFileSync(parityPath, parityChunk);
  fs.writeFileSync(
    metaPath,
    JSON.stringify({
      dataChunks: DATA_CHUNKS,
      chunkSize,
      originalLength: fileBuffer.length,
      chunkHashes,
    })
  );

  return { chunkSize, paritySize: parityChunk.length, chunkHashes };
}

// Verify chunks using SHA-256; if 1 chunk is corrupted, reconstruct it via XOR!
export function verifyAndRecoverWithXor(fileBuffer, storedName) {
  const { parityPath, metaPath } = getParityPaths(storedName);
  if (!fs.existsSync(parityPath) || !fs.existsSync(metaPath)) {
    return { status: 'NoParity', recovered: false, message: 'Recovery parity not enabled for this file.' };
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const parityChunk = fs.readFileSync(parityPath);
  const chunks = splitIntoChunks(fileBuffer, meta.chunkSize);

  const corruptedIndices = [];
  for (let i = 0; i < meta.dataChunks; i++) {
    if (sha256(chunks[i]) !== meta.chunkHashes[i]) {
      corruptedIndices.push(i);
    }
  }

  if (corruptedIndices.length === 0) {
    return { status: 'Verified', recovered: false, message: 'All file chunks verified intact.' };
  }

  if (corruptedIndices.length > 1) {
    return {
      status: 'Unrecoverable',
      recovered: false,
      corruptedIndices,
      message: `${corruptedIndices.length} chunks corrupted; single-parity XOR can recover 1 damaged chunk.`,
    };
  }

  // Reconstruct the single damaged chunk: Damaged = Healthy_A XOR Healthy_B XOR Parity
  const badIdx = corruptedIndices[0];
  const healthyPlusParity = [parityChunk];
  for (let i = 0; i < meta.dataChunks; i++) {
    if (i !== badIdx) healthyPlusParity.push(chunks[i]);
  }

  const rebuiltChunk = xorBuffers(healthyPlusParity);
  if (sha256(rebuiltChunk) !== meta.chunkHashes[badIdx]) {
    return { status: 'Unrecoverable', recovered: false, message: 'XOR reconstruction checksum mismatch.' };
  }

  chunks[badIdx] = rebuiltChunk;
  const fullRecovered = Buffer.concat(chunks).subarray(0, meta.originalLength);

  return {
    status: 'Recovered',
    recovered: true,
    recoveredChunk: `F${badIdx + 1}`,
    recoveredBuffer: fullRecovered,
    message: `Corrupted chunk F${badIdx + 1} reconstructed successfully using XOR parity.`,
  };
}

export function deleteXorParity(storedName) {
  if (!storedName) return;
  const { parityPath, metaPath } = getParityPaths(storedName);
  if (fs.existsSync(parityPath)) fs.unlinkSync(parityPath);
  if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
}