import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const PBKDF2_ITERATIONS = 100000;

const SERVER_WRAP_SECRET =
  process.env.FILE_WRAP_SECRET ||
  process.env.SHARE_UNLOCK_SECRET ||
  process.env.JWT_SECRET ||
  'cryptovault-dek-wrap-secret';

function deriveKeyFromPasskey(passkey, salt) {
  return crypto.pbkdf2Sync(String(passkey), salt, PBKDF2_ITERATIONS, 32, 'sha256');
}

function getServerWrapKey() {
  return crypto.createHash('sha256').update(SERVER_WRAP_SECRET).digest();
}

export function generateFileDek() {
  return crypto.randomBytes(32);
}

// Encrypts file buffer with a 32-byte DEK -> [iv (12B) + authTag (16B) + ciphertext]
export function encryptWithDek(plainBuffer, dek) {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGORITHM, dek, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

// Decrypts stored GridFS buffer using the 32-byte DEK
export function decryptWithDek(storedBuffer, dek) {
  if (!Buffer.isBuffer(storedBuffer) || storedBuffer.length < IV_LEN + TAG_LEN) {
    throw new Error('Stored file data is corrupted or not in encrypted format.');
  }
  const iv = storedBuffer.subarray(0, IV_LEN);
  const authTag = storedBuffer.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const ciphertext = storedBuffer.subarray(IV_LEN + TAG_LEN);

  const decipher = crypto.createDecipheriv(ALGORITHM, dek, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

// Wrap DEK with user's passkey (PBKDF2 + AES-256-GCM)
export function wrapDekWithPasskey(dek, passkey) {
  const salt = crypto.randomBytes(SALT_LEN);
  const kek = deriveKeyFromPasskey(passkey, salt);
  const iv = crypto.randomBytes(IV_LEN);

  const cipher = crypto.createCipheriv(ALGORITHM, kek, iv);
  const wrapped = Buffer.concat([cipher.update(dek), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([salt, iv, authTag, wrapped]).toString('base64');
}

// Unwrap DEK with user's passkey (throws if passkey is wrong)
export function unwrapDekWithPasskey(wrappedBase64, passkey) {
  const buf = Buffer.from(String(wrappedBase64 || ''), 'base64');
  if (buf.length < SALT_LEN + IV_LEN + TAG_LEN) {
    throw new Error('Invalid key wrapper.');
  }
  const salt = buf.subarray(0, SALT_LEN);
  const iv = buf.subarray(SALT_LEN, SALT_LEN + IV_LEN);
  const authTag = buf.subarray(SALT_LEN + IV_LEN, SALT_LEN + IV_LEN + TAG_LEN);
  const wrapped = buf.subarray(SALT_LEN + IV_LEN + TAG_LEN);

  const kek = deriveKeyFromPasskey(passkey, salt);
  const decipher = crypto.createDecipheriv(ALGORITHM, kek, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(wrapped), decipher.final()]);
}

// Wrap/Unwrap DEK for authorized shareRoutes operations
export function wrapDekForServer(dek) {
  return encryptWithDek(dek, getServerWrapKey()).toString('base64');
}

export function unwrapDekForServer(wrappedBase64) {
  const buf = Buffer.from(String(wrappedBase64 || ''), 'base64');
  return decryptWithDek(buf, getServerWrapKey());
}

// Generates unreadable ciphertext preview from stored encrypted bytes
export function buildCiphertextPreview(storedBuffer, maxBytes = 480) {
  const slice = storedBuffer.subarray(0, maxBytes);
  const rawSymbols = slice
    .toString('utf8')
    .replace(/[\x00-\x1F\x7F]/g, '@');
  const base64Snippet = slice.toString('base64');
  const hexSnippet = slice.toString('hex').match(/.{1,2}/g)?.join(' ') || '';

  return {
    rawSymbols,
    base64Snippet,
    hexSnippet,
    totalEncryptedBytes: storedBuffer.length,
  };
}

export function createDriveKeyBundle(passkey) {
  const salt = crypto.randomBytes(16);
  const driveKey = crypto.pbkdf2Sync(String(passkey), salt, 10000, 64, 'sha256');
  return {
    driveSalt: salt.toString('base64'),
    wrappedDriveKey: wrapDekForServer(driveKey),
  };
}

export function unwrapDriveKeyBundle(driveSaltB64, wrappedDriveKeyB64) {
  const salt = Buffer.from(String(driveSaltB64 || ''), 'base64');
  const driveKey = unwrapDekForServer(wrappedDriveKeyB64);
  return { salt, driveKey };
}