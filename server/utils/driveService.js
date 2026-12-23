import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { google } from 'googleapis';
import { buildCiphertextPreview } from './fileCrypto.js';

const STATE_SECRET =
  process.env.DRIVE_STATE_SECRET ||
  process.env.JWT_SECRET ||
  'cryptovault-drive-oauth-state';

const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

export function isDriveConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REDIRECT_URI
  );
}

function createOAuthClient() {
  if (!isDriveConfigured()) {
    throw new Error('Google Drive OAuth credentials are missing in server .env.');
  }
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

export function signDriveState(userId) {
  const payload = `${userId}.${Date.now()}`;
  const sig = crypto.createHmac('sha256', STATE_SECRET).update(payload).digest('hex');
  return Buffer.from(`${payload}.${sig}`).toString('base64url');
}

export function verifyDriveState(stateToken) {
  try {
    const decoded = Buffer.from(String(stateToken || ''), 'base64url').toString('utf8');
    const parts = decoded.split('.');
    if (parts.length !== 3) return null;
    const [userId, ts, sig] = parts;
    if (Date.now() - Number(ts) > 15 * 60 * 1000) return null;
    const expected = crypto
      .createHmac('sha256', STATE_SECRET)
      .update(`${userId}.${ts}`)
      .digest('hex');
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return userId;
  } catch {
    return null;
  }
}

export function getDriveAuthUrl(userId) {
  const oauth2Client = createOAuthClient();
  const state = signDriveState(userId);
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: DRIVE_SCOPES,
    state,
  });
}

export async function exchangeCodeForTokens(code) {
  const oauth2Client = createOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  let googleEmail = '';
  try {
    const drive = google.drive({ version: 'v3', auth: oauth2Client });
    const about = await drive.about.get({ fields: 'user(emailAddress)' });
    googleEmail = about?.data?.user?.emailAddress || '';
  } catch {
    // non-fatal if email lookup fails
  }

  return { tokens, googleEmail };
}

async function getOrCreateVaultFolder(drive) {
  const listRes = await drive.files.list({
    q: "mimeType = 'application/vnd.google-apps.folder' and name = 'CryptoVault' and trashed = false",
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  if (listRes.data.files && listRes.data.files.length > 0) {
    return listRes.data.files[0].id;
  }

  const folderRes = await drive.files.create({
    requestBody: {
      name: 'CryptoVault',
      mimeType: 'application/vnd.google-apps.folder',
    },
    fields: 'id',
  });

  return folderRes.data.id;
}

export async function uploadEncryptedFileToDrive({
  tokens,
  onTokensRefreshed,
  originalName,
  vaultFileId,
  encryptedBuffer,
}) {
  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials(tokens);

  oauth2Client.on('tokens', (newTokens) => {
    if (onTokensRefreshed) onTokensRefreshed(newTokens);
  });

  const drive = google.drive({ version: 'v3', auth: oauth2Client });
  const folderId = await getOrCreateVaultFolder(drive);

  const preview = buildCiphertextPreview(encryptedBuffer, 400);
  const fullCipherBase64 = encryptedBuffer.toString('base64');

  // Saved as .enc.txt so Google Drive always opens and displays unreadable ciphertext
  const drivePayload = [
    '====================================================',
    'CRYPTOVAULT ENCRYPTED FILE (AES-256-GCM)',
    '====================================================',
    `Original File : ${originalName}`,
    `CryptoVault ID: ${vaultFileId}`,
    'Status        : ENCRYPTED (PASSKEY REQUIRED)',
    '',
    'To decrypt and view the original file, return to the',
    'CryptoVault Preview or Decryption module and enter',
    'your personal passkey.',
    '====================================================',
    '',
    '--- UNREADABLE CIPHERTEXT PREVIEW ---',
    preview.rawSymbols,
    '',
    '--- ENCRYPTED PAYLOAD (BASE64 CIPHERTEXT) ---',
    fullCipherBase64,
  ].join('\n');

  const uploadRes = await drive.files.create({
    requestBody: {
      name: `${originalName}.enc.txt`,
      parents: [folderId],
      mimeType: 'text/plain',
      description: `CryptoVault encrypted file (${vaultFileId}). Decrypt inside CryptoVault.`,
    },
    media: {
      mimeType: 'text/plain',
      body: Readable.from([drivePayload]),
    },
    fields: 'id, name, webViewLink',
  });

  return {
    driveFileId: uploadRes.data.id,
    driveWebViewLink:
      uploadRes.data.webViewLink ||
      `https://drive.google.com/file/d/${uploadRes.data.id}/view`,
  };
}