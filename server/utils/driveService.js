import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { google } from 'googleapis';
import { buildCiphertextPreview } from './fileCrypto.js';
import { buildOfficePreviewHtml } from './officeConverter.js';
import { pdf } from 'pdf-to-img';

const STATE_SECRET =
  process.env.DRIVE_STATE_SECRET ||
  process.env.JWT_SECRET ||
  'cryptovault-drive-oauth-state';

const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const DRIVE_PBKDF2_ITERATIONS = 10000;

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

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

async function buildPdfPreviewHtml(originalName, plainBuffer, mimeType = '') {
  const isPdf =
    mimeType === 'application/pdf' ||
    String(originalName || '').toLowerCase().endsWith('.pdf');
  if (!isPdf || !Buffer.isBuffer(plainBuffer) || plainBuffer.length === 0) {
    return null;
  }

  try {
    const doc = await pdf(plainBuffer, { scale: 1.5 });
    const MAX_PAGES = 25;
    const MAX_EMBEDDED_BYTES = 6 * 1024 * 1024;
    const pagesHtml = [];
    let totalBytes = 0;
    let pageNum = 0;
    let truncated = false;

    for await (const pageBuffer of doc) {
      pageNum += 1;
      if (pageNum > MAX_PAGES || totalBytes + pageBuffer.length > MAX_EMBEDDED_BYTES) {
        truncated = true;
        break;
      }
      totalBytes += pageBuffer.length;
      pagesHtml.push(
        `<div class="office-slide">
          <div class="office-slide-head">Page ${pageNum}</div>
          <img class="plain-img" src="data:image/png;base64,${pageBuffer.toString('base64')}" alt="Page ${pageNum}" />
        </div>`
      );
    }

    if (pagesHtml.length === 0) return null;
    if (truncated) {
      pagesHtml.push(
        `<p style="text-align:center;color:#9ca3af;font-size:12px;margin-top:8px;">
          Preview capped to keep decryption fast in Google Drive. Open CryptoVault App to view all pages.
        </p>`
      );
    }
    return pagesHtml.join('');
  } catch {
    return null;
  }
}

async function buildDriveLockedHtml({
  originalName,
  vaultFileId,
  mimeType,
  plainBuffer,
  encryptedBuffer,
  salt,
  driveKey,
  appUrl,
}) {
  const officeHtml =
    (await buildPdfPreviewHtml(originalName, plainBuffer, mimeType)) ||
    (await buildOfficePreviewHtml(originalName, plainBuffer));
  const payloadBuffer = officeHtml ? Buffer.from(officeHtml, 'utf8') : plainBuffer;
  const payloadMime = officeHtml
    ? 'text/x-cryptovault-office-html'
    : mimeType || 'application/octet-stream';
    
  const iv = crypto.randomBytes(16);
  const encKey = driveKey.subarray(0, 32);
  const macKey = driveKey.subarray(32, 64);

  const cipher = crypto.createCipheriv('aes-256-ctr', encKey, iv);
  const driveCiphertext = Buffer.concat([cipher.update(payloadBuffer), cipher.final()]);
  const mac = crypto
    .createHmac('sha256', macKey)
    .update(Buffer.concat([iv, driveCiphertext]))
    .digest();

  const preview = buildCiphertextPreview(encryptedBuffer, 1200);
  const base64Snippet = encryptedBuffer.subarray(0, 4500).toString('base64');

  const safeName = escapeHtml(originalName);
  const safeId = escapeHtml(vaultFileId);
  const safeUrl = escapeHtml(appUrl);
  const safeSymbols = escapeHtml(preview.rawSymbols);
  const safeBase64 = escapeHtml(base64Snippet);

  const cryptoPayloadJson = JSON.stringify({
    fileName: originalName,
    mimeType: payloadMime,
    saltB64: salt.toString('base64'),
    ivB64: iv.toString('base64'),
    macB64: mac.toString('base64'),
    dataB64: driveCiphertext.toString('base64'),
    iterations: DRIVE_PBKDF2_ITERATIONS,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CryptoVault · ${safeName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #0b0f17;
      color: #f3f4f6;
      min-height: 100vh;
      position: relative;
    }
    .hidden-toggle {
      position: absolute;
      opacity: 0;
      pointer-events: none;
      width: 0;
      height: 0;
    }
    .cipher-bg {
      position: fixed;
      inset: 0;
      padding: 28px;
      font-family: "Courier New", Courier, monospace;
      font-size: 13px;
      line-height: 1.7;
      color: #c084fc;
      opacity: 0.45;
      filter: blur(2.5px);
      word-break: break-all;
      white-space: pre-wrap;
      overflow-y: auto;
      user-select: none;
      transition: filter 0.25s ease, opacity 0.25s ease;
    }
    #inspectToggle:checked ~ .cipher-bg {
      filter: none;
      opacity: 0.92;
      user-select: text;
    }
    .overlay {
      position: fixed;
      inset: 0;
      background: rgba(11, 15, 23, 0.72);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      z-index: 10;
    }
    #inspectToggle:checked ~ .overlay,
    body.unlocked .overlay,
    body.unlocked .cipher-bg,
    body.unlocked .floating-lock-bar {
      display: none;
    }
    .floating-lock-bar {
      display: none;
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 20;
      background: #131720;
      border: 1px solid rgba(168, 85, 247, 0.45);
      border-radius: 10px;
      padding: 10px 14px;
      gap: 10px;
      align-items: center;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }
    #inspectToggle:checked ~ .floating-lock-bar {
      display: flex;
    }
    .modal {
      width: 100%;
      max-width: 440px;
      background: #131720;
      border: 1px solid rgba(168, 85, 247, 0.35);
      border-radius: 16px;
      padding: 26px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.4px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(168, 85, 247, 0.16);
      color: #d8b4fe;
      border: 1px solid rgba(168, 85, 247, 0.35);
      margin-bottom: 12px;
    }
    h1 { font-size: 19px; margin-bottom: 6px; color: #ffffff; }
    .meta {
      font-size: 12px;
      color: #9ca3af;
      margin-bottom: 16px;
      word-break: break-all;
    }
    .field-label {
      display: block;
      font-size: 12px;
      color: #d1d5db;
      margin-bottom: 6px;
      font-weight: 500;
    }
    .passkey-wrap {
      position: relative;
      margin-bottom: 12px;
    }
    .passkey-input {
      width: 100%;
      padding: 10px 42px 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #0b0f17;
      color: #ffffff;
      font-size: 14px;
      outline: none;
    }
    .passkey-input:focus { border-color: #3b82f6; }
    .eye-btn {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      background: transparent;
      border: none;
      color: #9ca3af;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
    }
    .eye-btn:hover { color: #ffffff; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      text-decoration: none;
      margin-bottom: 8px;
      text-align: center;
    }
    .btn-primary { background: #2563eb; color: #ffffff; }
    .btn-primary:hover { background: #1d4ed8; }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.06);
      color: #e5e7eb;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .btn-secondary:hover { background: rgba(255, 255, 255, 0.1); }
    .row { display: flex; gap: 8px; margin-top: 4px; }
    .row .btn { flex: 1; font-size: 12px; padding: 9px 10px; margin-bottom: 0; }
    .notice {
      display: none;
      margin: 4px 0 12px;
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.35);
      color: #fca5a5;
      font-size: 12.5px;
      line-height: 1.45;
    }
    #noticeToggle:checked ~ .notice,
    .notice.show {
      display: block;
    }
    .viewer-shell {
      display: none;
      min-height: 100vh;
      padding: 20px;
      max-width: 980px;
      margin: 0 auto;
    }
    body.unlocked .viewer-shell {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .viewer-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: #131720;
      border: 1px solid rgba(16, 185, 129, 0.35);
      border-radius: 12px;
      padding: 12px 16px;
    }
    .viewer-content {
      flex: 1;
      background: #131720;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 20px;
      overflow: auto;
      min-height: 70vh;
    }
    .plain-text {
      font-family: "Courier New", Courier, monospace;
      font-size: 13.5px;
      line-height: 1.65;
      color: #e5e7eb;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .plain-img {
      max-width: 100%;
      max-height: 75vh;
      display: block;
      margin: 0 auto;
      border-radius: 8px;
    }
    .plain-pdf {
      width: 100%;
      height: 75vh;
      border: none;
      border-radius: 8px;
      background: #ffffff;
    }
    .office-doc { color: #e5e7eb; font-size: 14px; line-height: 1.7; }
    .office-doc h1, .office-doc h2, .office-doc h3 { color: #ffffff; margin: 14px 0 8px; }
    .office-doc p { margin-bottom: 10px; }
    .office-doc ul, .office-doc ol { margin: 8px 0 12px 22px; }
    .office-doc img { max-width: 100%; border-radius: 8px; margin: 10px 0; }
    .office-doc table, .office-table-wrap table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 16px;
      font-size: 13px;
    }
    .office-doc th, .office-doc td, .office-table-wrap th, .office-table-wrap td {
      border: 1px solid rgba(255, 255, 255, 0.14);
      padding: 8px 10px;
      text-align: left;
      color: #e5e7eb;
    }
    .office-doc th, .office-table-wrap th {
      background: rgba(37, 99, 235, 0.2);
      color: #93c5fd;
      font-weight: 600;
    }
    .office-sheet { margin-bottom: 22px; }
    .office-sheet-title {
      font-size: 14px;
      font-weight: 600;
      color: #60a5fa;
      margin-bottom: 8px;
    }
    .office-table-wrap { overflow-x: auto; }
    .office-slide {
      background: #0b0f17;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .office-slide-head {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #93c5fd;
      margin-bottom: 8px;
    }
    .office-slide-body p {
      font-size: 14px;
      line-height: 1.6;
      color: #f3f4f6;
      margin-bottom: 6px;
    }
  </style>
</head>
<body>
  <input type="checkbox" id="inspectToggle" class="hidden-toggle" />

  <pre class="cipher-bg">=== CRYPTOVAULT ENCRYPTED FILE (${encryptedBuffer.length} encrypted bytes) ===
File: ${safeName} | Vault ID: ${safeId}

--- ENCRYPTED DATA ---
${safeSymbols}

${safeBase64}
... [${encryptedBuffer.length} total encrypted bytes]</pre>

  <div class="floating-lock-bar">
    <span style="font-size:12px;color:#d8b4fe;">Viewing encrypted content only</span>
    <label for="inspectToggle" class="btn btn-primary" style="width:auto;margin:0;padding:6px 12px;font-size:12px;">
      Lock &amp; Show Pop-up
    </label>
  </div>

  <div class="overlay">
    <div class="modal">
      <div class="badge">ENCRYPTED FILE</div>
      <h1>Enter Passkey to View</h1>
      <p class="meta"><strong>${safeName}</strong> · ID: ${safeId}</p>

      <label for="passkeyInput" class="field-label">Personal Passkey</label>
      <div class="passkey-wrap">
        <input type="password" id="passkeyInput" class="passkey-input" placeholder="Enter your CryptoVault passkey..." autocomplete="off" />
        <button type="button" class="eye-btn" onclick="togglePasskey()" aria-label="Show or hide passkey">
          <svg id="eyeOpenIcon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
            <circle cx="12" cy="12" r="3"></circle>
          </svg>
          <svg id="eyeClosedIcon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none;">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>
            <line x1="1" y1="1" x2="23" y2="23"></line>
          </svg>
        </button>
      </div>

      <input type="radio" id="noticeToggle" class="hidden-toggle" />
      <div id="gateNotice" class="notice">
        To view inside Drive with your passkey, open drive.google.com in a web browser (Chrome/Edge), or open CryptoVault App below.
      </div>

      <label for="noticeToggle" class="btn btn-primary" onclick="handleUnlockAttempt(event)">
        Verify &amp; View File
      </label>

      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
        Open CryptoVault App &rarr;
      </a>

      <div class="row">
        <button type="button" class="btn btn-secondary" onclick="copyAppUrl()">Copy App Link</button>
        <label for="inspectToggle" class="btn btn-secondary">View Encrypted Data</label>
      </div>
    </div>
  </div>

  <div class="viewer-shell">
    <div class="viewer-bar">
      <div>
        <strong style="font-size:14px;color:#fff;">${safeName}</strong>
        <span style="display:block;font-size:11.5px;color:#34d399;">Temporary view active · Stored file remains encrypted</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="width:auto;margin:0;padding:7px 14px;font-size:12px;" onclick="lockViewer()">
          Lock File Again
        </button>
      </div>
    </div>
    <div id="viewerContent" class="viewer-content"></div>
  </div>

  <script>
    var APP_URL = ${JSON.stringify(appUrl)};
    var PAYLOAD = ${cryptoPayloadJson};

    function togglePasskey() {
      var input = document.getElementById('passkeyInput');
      var openIcon = document.getElementById('eyeOpenIcon');
      var closedIcon = document.getElementById('eyeClosedIcon');
      if (input.type === 'password') {
        input.type = 'text';
        openIcon.style.display = 'none';
        closedIcon.style.display = 'block';
      } else {
        input.type = 'password';
        openIcon.style.display = 'block';
        closedIcon.style.display = 'none';
      }
    }

    var SHA256_K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];

    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

    function sha256(bytes) {
      var len = bytes.length;
      var paddedLen = Math.ceil((len + 9) / 64) * 64;
      var msg = new Uint8Array(paddedLen);
      msg.set(bytes);
      msg[len] = 0x80;
      var bitLen = len * 8;
      var hi = Math.floor(bitLen / 0x100000000);
      var lo = bitLen >>> 0;
      msg[paddedLen - 8] = (hi >>> 24) & 0xff;
      msg[paddedLen - 7] = (hi >>> 16) & 0xff;
      msg[paddedLen - 6] = (hi >>> 8) & 0xff;
      msg[paddedLen - 5] = hi & 0xff;
      msg[paddedLen - 4] = (lo >>> 24) & 0xff;
      msg[paddedLen - 3] = (lo >>> 16) & 0xff;
      msg[paddedLen - 2] = (lo >>> 8) & 0xff;
      msg[paddedLen - 1] = lo & 0xff;

      var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
      var w = new Uint32Array(64);

      for (var off = 0; off < paddedLen; off += 64) {
        for (var i = 0; i < 16; i++) {
          var j = off + i * 4;
          w[i] = ((msg[j] << 24) | (msg[j + 1] << 16) | (msg[j + 2] << 8) | msg[j + 3]) >>> 0;
        }
        for (var i = 16; i < 64; i++) {
          var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (var i = 0; i < 64; i++) {
          var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          var ch = (e & f) ^ ((~e) & g);
          var temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
          var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          var maj = (a & b) ^ (a & c) ^ (b & c);
          var temp2 = (S0 + maj) >>> 0;
          h = g; g = f; f = e; e = (d + temp1) >>> 0;
          d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }
        H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
        H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
        H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
        H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
      }

      var out = new Uint8Array(32);
      for (var i = 0; i < 8; i++) {
        out[i * 4] = (H[i] >>> 24) & 0xff;
        out[i * 4 + 1] = (H[i] >>> 16) & 0xff;
        out[i * 4 + 2] = (H[i] >>> 8) & 0xff;
        out[i * 4 + 3] = H[i] & 0xff;
      }
      return out;
    }

    function hmacSha256(keyBytes, dataBytes) {
      var key = keyBytes.length > 64 ? sha256(keyBytes) : keyBytes;
      var kPad = new Uint8Array(64);
      kPad.set(key);
      var ipad = new Uint8Array(64 + dataBytes.length);
      var opad = new Uint8Array(64 + 32);
      for (var i = 0; i < 64; i++) {
        ipad[i] = kPad[i] ^ 0x36;
        opad[i] = kPad[i] ^ 0x5c;
      }
      ipad.set(dataBytes, 64);
      var inner = sha256(ipad);
      opad.set(inner, 64);
      return sha256(opad);
    }

    function pbkdf2Sha256(passBytes, saltBytes, iterations, dkLen) {
      var blocks = Math.ceil(dkLen / 32);
      var dk = new Uint8Array(blocks * 32);
      var saltBlock = new Uint8Array(saltBytes.length + 4);
      saltBlock.set(saltBytes);
      for (var b = 1; b <= blocks; b++) {
        saltBlock[saltBytes.length] = (b >>> 24) & 0xff;
        saltBlock[saltBytes.length + 1] = (b >>> 16) & 0xff;
        saltBlock[saltBytes.length + 2] = (b >>> 8) & 0xff;
        saltBlock[saltBytes.length + 3] = b & 0xff;
        var u = hmacSha256(passBytes, saltBlock);
        var t = new Uint8Array(u);
        for (var i = 1; i < iterations; i++) {
          u = hmacSha256(passBytes, u);
          for (var j = 0; j < 32; j++) t[j] ^= u[j];
        }
        dk.set(t, (b - 1) * 32);
      }
      return dk.slice(0, dkLen);
    }

    var SBOX = [
      0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
      0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
      0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
      0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
      0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
      0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
      0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
      0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
      0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
      0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
      0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
      0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
      0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
      0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
      0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
      0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
    ];
    var RCON = [0x01,0x02,0x04,0x08,0x10,0x20,0x40];

    function subWord(w) {
      return ((SBOX[(w >>> 24) & 0xff] << 24) |
              (SBOX[(w >>> 16) & 0xff] << 16) |
              (SBOX[(w >>> 8) & 0xff] << 8) |
               SBOX[w & 0xff]) >>> 0;
    }

    function expandAes256Key(key) {
      var w = new Uint32Array(60);
      for (var i = 0; i < 8; i++) {
        w[i] = ((key[4 * i] << 24) | (key[4 * i + 1] << 16) | (key[4 * i + 2] << 8) | key[4 * i + 3]) >>> 0;
      }
      for (var i = 8; i < 60; i++) {
        var temp = w[i - 1];
        if (i % 8 === 0) {
          temp = subWord(((temp << 8) | (temp >>> 24)) >>> 0) ^ (RCON[(i / 8) - 1] << 24);
        } else if (i % 8 === 4) {
          temp = subWord(temp);
        }
        w[i] = (w[i - 8] ^ temp) >>> 0;
      }
      return w;
    }

    function xtime(x) { return ((x << 1) ^ ((x & 0x80) ? 0x1b : 0)) & 0xff; }

    function addRoundKey(s, w, r) {
      for (var c = 0; c < 4; c++) {
        var word = w[4 * r + c];
        s[4 * c] ^= (word >>> 24) & 0xff;
        s[4 * c + 1] ^= (word >>> 16) & 0xff;
        s[4 * c + 2] ^= (word >>> 8) & 0xff;
        s[4 * c + 3] ^= word & 0xff;
      }
    }

    function aesEncryptBlock(input16, w) {
      var s = new Uint8Array(input16);
      addRoundKey(s, w, 0);
      for (var r = 1; r <= 14; r++) {
        for (var i = 0; i < 16; i++) s[i] = SBOX[s[i]];
        var t = s[1]; s[1] = s[5]; s[5] = s[9]; s[9] = s[13]; s[13] = t;
        t = s[2]; s[2] = s[10]; s[10] = t; t = s[6]; s[6] = s[14]; s[14] = t;
        t = s[15]; s[15] = s[11]; s[11] = s[7]; s[7] = s[3]; s[3] = t;
        if (r < 14) {
          for (var c = 0; c < 4; c++) {
            var i = 4 * c;
            var a0 = s[i], a1 = s[i + 1], a2 = s[i + 2], a3 = s[i + 3];
            var x = a0 ^ a1 ^ a2 ^ a3;
            s[i] = a0 ^ x ^ xtime(a0 ^ a1);
            s[i + 1] = a1 ^ x ^ xtime(a1 ^ a2);
            s[i + 2] = a2 ^ x ^ xtime(a2 ^ a3);
            s[i + 3] = a3 ^ x ^ xtime(a3 ^ a0);
          }
        }
        addRoundKey(s, w, r);
      }
      return s;
    }

    function aes256CtrDecrypt(ciphertext, key, iv) {
      var w = expandAes256Key(key);
      var counter = new Uint8Array(iv);
      var out = new Uint8Array(ciphertext.length);
      for (var off = 0; off < ciphertext.length; off += 16) {
        var keystream = aesEncryptBlock(counter, w);
        var blockLen = Math.min(16, ciphertext.length - off);
        for (var i = 0; i < blockLen; i++) {
          out[off + i] = ciphertext[off + i] ^ keystream[i];
        }
        for (var p = 15; p >= 0; p--) {
          counter[p] = (counter[p] + 1) & 0xff;
          if (counter[p] !== 0) break;
        }
      }
      return out;
    }

    function b64ToBytes(b64) {
      var bin = atob(b64);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }

    function bytesToBase64(bytes) {
      var parts = [];
      var chunkSize = 8192;
      for (var i = 0; i < bytes.length; i += chunkSize) {
        parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
      }
      return btoa(parts.join(''));
    }

    function showNotice(msg) {
      var box = document.getElementById('gateNotice');
      box.textContent = msg;
      box.className = 'notice show';
    }

    function inferMime(name, mime) {
      if (mime && mime !== 'application/octet-stream') return mime;
      var lower = (name || '').toLowerCase();
      if (lower.endsWith('.png')) return 'image/png';
      if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
      if (lower.endsWith('.gif')) return 'image/gif';
      if (lower.endsWith('.webp')) return 'image/webp';
      if (lower.endsWith('.svg')) return 'image/svg+xml';
      if (lower.endsWith('.pdf')) return 'application/pdf';
      if (/\\.(txt|json|csv|md|log|js|jsx|ts|tsx|html|css|xml)$/.test(lower)) return 'text/plain';
      return mime || 'application/octet-stream';
    }

    function handleUnlockAttempt(e) {
      if (e) e.preventDefault();
      var passkey = document.getElementById('passkeyInput').value || '';
      if (passkey.length < 8) {
        showNotice('Invalid passkey (minimum 8 characters required).');
        return;
      }

      try {
        var passBytes = new TextEncoder().encode(passkey);
        var salt = b64ToBytes(PAYLOAD.saltB64);
        var iv = b64ToBytes(PAYLOAD.ivB64);
        var expectedMac = b64ToBytes(PAYLOAD.macB64);
        var ciphertext = b64ToBytes(PAYLOAD.dataB64);

        var derived = pbkdf2Sha256(passBytes, salt, PAYLOAD.iterations, 64);
        var encKey = derived.slice(0, 32);
        var macKey = derived.slice(32, 64);

        var macInput = new Uint8Array(iv.length + ciphertext.length);
        macInput.set(iv, 0);
        macInput.set(ciphertext, iv.length);
        var actualMac = hmacSha256(macKey, macInput);

        var diff = 0;
        for (var i = 0; i < 32; i++) diff |= (actualMac[i] ^ expectedMac[i]);
        if (diff !== 0) {
          showNotice('Incorrect passkey! Access denied.');
          return;
        }

        var plainBytes = aes256CtrDecrypt(ciphertext, encKey, iv);
        renderDecryptedView(plainBytes);
      } catch (err) {
        showNotice('Could not open file: ' + (err && err.message ? err.message : 'Error'));
      }
    }

    function renderDecryptedView(plainBytes) {
      var container = document.getElementById('viewerContent');
      container.innerHTML = '';

      var mime = inferMime(PAYLOAD.fileName, PAYLOAD.mimeType);
      if (mime === 'text/x-cryptovault-office-html') {
        var rawHtml = new TextDecoder().decode(plainBytes);
        rawHtml = rawHtml.replace(/<script[\\s\\S]*?>[\\s\\S]*?<\\/script>/gi, '');
        var wrap = document.createElement('div');
        wrap.innerHTML = rawHtml;
        container.appendChild(wrap);
      } else if (mime.indexOf('text/') === 0) {
        var pre = document.createElement('pre');
        pre.className = 'plain-text';
        pre.textContent = new TextDecoder().decode(plainBytes);
        container.appendChild(pre);
      } else if (mime.indexOf('image/') === 0) {
        var img = document.createElement('img');
        img.className = 'plain-img';
        img.src = 'data:' + mime + ';base64,' + bytesToBase64(plainBytes);
        img.alt = PAYLOAD.fileName;
        container.appendChild(img);
      }  else if (mime === 'application/pdf') {
        var pdfMsg = document.createElement('p');
        pdfMsg.style.fontSize = '14px';
        pdfMsg.style.color = '#d1d5db';
        pdfMsg.textContent =
          'Google Drive blocks embedded PDF frames. Re-upload this PDF to enable image-page preview, or open it in the CryptoVault App.';
        container.appendChild(pdfMsg);
      } else {
        var msg = document.createElement('p');
        msg.style.fontSize = '14px';
        msg.style.color = '#d1d5db';
        msg.textContent = 'Passkey verified (' + plainBytes.length + ' bytes). This file format cannot be rendered directly inside HTML preview.';
        container.appendChild(msg);
      }

      document.getElementById('gateNotice').className = 'notice';
      document.body.classList.add('unlocked');
    }

    function lockViewer() {
      document.body.classList.remove('unlocked');
      document.getElementById('passkeyInput').value = '';
      document.getElementById('viewerContent').innerHTML = '';
    }

    function copyAppUrl() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(APP_URL).then(function() {
          alert('CryptoVault link copied!');
        }).catch(function() {
          prompt('Copy CryptoVault link:', APP_URL);
        });
      } else {
        prompt('Copy CryptoVault link:', APP_URL);
      }
    }
  </script>
</body>
</html>`;
}

export async function uploadEncryptedFileToDrive({
  tokens,
  onTokensRefreshed,
  originalName,
  vaultFileId,
  mimeType,
  plainBuffer,
  encryptedBuffer,
  salt,
  driveKey,
  appUrl = 'https://cryptovault-d8em.onrender.com',
}) {
  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials(tokens);

  oauth2Client.on('tokens', (newTokens) => {
    if (onTokensRefreshed) onTokensRefreshed(newTokens);
  });

  const drive = google.drive({ version: 'v3', auth: oauth2Client });
  const folderId = await getOrCreateVaultFolder(drive);

  const rawUrl = String(appUrl || '').trim();
  const cleanAppUrl =
    !rawUrl || /localhost|127\.0\.0\.1/i.test(rawUrl)
      ? 'https://cryptovault-d8em.onrender.com'
      : rawUrl.replace(/\/+$/, '');

  const htmlPayload = await buildDriveLockedHtml({
    originalName,
    vaultFileId,
    mimeType,
    plainBuffer,
    encryptedBuffer,
    salt,
    driveKey,
    appUrl: cleanAppUrl,
  });

  const uploadRes = await drive.files.create({
    requestBody: {
      name: `${originalName}.enc.html`,
      parents: [folderId],
      mimeType: 'text/html',
      description: `CryptoVault encrypted file (${vaultFileId}). Passkey required to view.`,
    },
    media: {
      mimeType: 'text/html',
      body: Readable.from([htmlPayload]),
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

// Check if the uploaded file still exists in Google Drive (and is NOT in Trash/Bin)
export async function checkDriveFileExists({
  tokens,
  onTokensRefreshed,
  driveFileId,
}) {
  if (!driveFileId) return false;
  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials(tokens);

  oauth2Client.on('tokens', (newTokens) => {
    if (onTokensRefreshed) onTokensRefreshed(newTokens);
  });

  const drive = google.drive({ version: 'v3', auth: oauth2Client });
  try {
    const res = await drive.files.get({
      fileId: driveFileId,
      fields: 'id, trashed',
    });
    return Boolean(res?.data?.id && !res?.data?.trashed);
  } catch (err) {
    const status = err?.code || err?.status || err?.response?.status;
    if (status === 404) {
      return false;
    }
    throw err;
  }
}