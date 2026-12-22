import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { PasskeyVaultEntry, PasskeyVaultOtp } from '../models/PasskeyVault.js';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const UNLOCK_TTL_MS = 10 * 60 * 1000;
const ALLOWED_CATEGORIES = new Set([
  'File Passkey',
  'Shared Passkey',
  'Recovery Key',
  'Other',
]);

function getMasterSecret() {
  return (
    process.env.PASSKEY_VAULT_SECRET ||
    process.env.FILE_WRAP_SECRET ||
    process.env.SHARE_UNLOCK_SECRET ||
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production' ? '' : 'cryptovault-passkey-vault-key')
  );
}

function assertMasterSecret() { const s = getMasterSecret(); if (!s) throw new Error('PASSKEY_VAULT_SECRET or SHARE_UNLOCK_SECRET must be set in production.'); return s; }
function getEncryptionKey() {
  return crypto
    .createHash('sha256')
    .update(`passkey-vault-enc:${assertMasterSecret()}`)
    .digest();
}

function getSigningKey() {
  return crypto
    .createHash('sha256')
    .update(`passkey-vault-sign:${assertMasterSecret()}`)
    .digest();
}

function encryptField(plainText) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(String(plainText), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

function decryptField(blob) {
  if (!blob || !blob.iv || !blob.authTag || !blob.ciphertext) return '';
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(blob.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(blob.authTag, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(blob.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

function hashOtp(userId, code) {
  return crypto
    .createHmac('sha256', getSigningKey())
    .update(`${userId}:${String(code).trim()}`)
    .digest('hex');
}

function safeEqualHex(a, b) {
  try {
    const ba = Buffer.from(String(a), 'hex');
    const bb = Buffer.from(String(b), 'hex');
    if (ba.length !== bb.length || ba.length === 0) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

function signUnlockToken(userId) {
  const expiresAt = Date.now() + UNLOCK_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      uid: String(userId),
      scope: 'passkey-vault',
      exp: expiresAt,
      nonce: crypto.randomBytes(12).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyUnlockToken(token, expectedUserId) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed.scope !== 'passkey-vault') return null;
    if (String(parsed.uid) !== String(expectedUserId)) return null;
    if (!parsed.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getUserId(req) {
  return String(
    req.user?.id ||
      req.user?._id ||
      req.currentUser?.id ||
      req.currentUser?._id ||
      req.authUser?.id ||
      req.authUser?._id ||
      req.auth?.userId ||
      req.auth?.id ||
      req.session?.userId ||
      req.userId ||
      ''
  );
}

async function resolveUserInfo(req) {
  const userId = getUserId(req);
  const directEmail = String(
    req.user?.email || req.currentUser?.email || req.authUser?.email || req.auth?.email || ''
  )
    .trim()
    .toLowerCase();

  if (userId && directEmail) {
    return { userId, email: directEmail };
  }

  if (userId) {
    const byCustomId = await User.findOne({ id: userId }).select('id email').lean().catch(() => null);
    if (byCustomId?.email) {
      return {
        userId: String(byCustomId.id || byCustomId._id || userId),
        email: String(byCustomId.email).trim().toLowerCase(),
      };
    }

    if (mongoose.Types.ObjectId.isValid(userId)) {
      const byObjectId = await User.findById(userId).select('id email').lean().catch(() => null);
      if (byObjectId?.email) {
        return {
          userId: String(byObjectId.id || byObjectId._id || userId),
          email: String(byObjectId.email).trim().toLowerCase(),
        };
      }
    }
  }

  return { userId, email: directEmail };
}

function maskEmail(email) {
  const clean = String(email || '').trim();
  const at = clean.indexOf('@');
  if (at <= 0) return clean;
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

function formatEntry(doc) {
  let passkey = '';
  let notes = '';
  let undecryptable = false;
  try {
    passkey = decryptField(doc.encryptedSecret);
    notes = doc.encryptedNotes ? decryptField(doc.encryptedNotes) : '';
  } catch {
    undecryptable = true;
    notes = 'Saved with an older server key. Click Edit to re-save or Delete to remove.';
  }
  return {
    id: String(doc._id),
    fileId: doc.fileId || '',
    fileName: doc.fileName || '',
    label: doc.label,
    category: doc.category || 'File Passkey',
    passkey,
    notes,
    undecryptable,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function savePasskeyVaultEntry({
  userId,
  fileId = '',
  fileName = '',
  label = '',
  category = 'File Passkey',
  passkey = '',
  notes = '',
}) {
  const uid = String(userId || '').trim();
  const cleanLabel = String(label || fileName || '').trim().slice(0, 120);
  if (!uid || !cleanLabel || !String(passkey || '').trim()) {
    return null;
  }

  const safeCategory = ALLOWED_CATEGORIES.has(category) ? category : 'File Passkey';
  const cleanFileId = String(fileId || '').trim();
  const cleanFileName = String(fileName || '').trim().slice(0, 180);
  const cleanNotes = String(notes || '').trim().slice(0, 500);
  const encryptedSecret = encryptField(passkey);
  const encryptedNotes = cleanNotes ? encryptField(cleanNotes) : null;

  if (cleanFileId) {
    return PasskeyVaultEntry.findOneAndUpdate(
      { userId: uid, fileId: cleanFileId },
      {
        userId: uid,
        fileId: cleanFileId,
        fileName: cleanFileName,
        label: cleanLabel,
        category: safeCategory,
        encryptedSecret,
        encryptedNotes,
      },
      { upsert: true, new: true }
    );
  }

  return PasskeyVaultEntry.create({
    userId: uid,
    fileId: '',
    fileName: cleanFileName,
    label: cleanLabel,
    category: safeCategory,
    encryptedSecret,
    encryptedNotes,
  });
}

export function registerPasskeyVaultRoutes(app, requireAuth, sendEmail, recordActivity) {
  const log = async (req, userId, action, detail) => {
    try {
      await recordActivity?.(userId, action, detail, req);
    } catch {
      // Never block vault flows on audit logging
    }
  };

  const requireVaultUnlock = async (req, res, next) => {
    const { userId } = await resolveUserInfo(req);
    const token = req.headers['x-vault-unlock-token'];
    const payload = verifyUnlockToken(token, userId);
    if (!payload) {
      return res.status(403).json({
        error: 'Passkey Vault is locked. Please verify an email OTP to unlock.',
        code: 'VAULT_LOCKED',
      });
    }
    req.vaultUserId = userId;
    req.vaultUnlockExpiresAt = payload.exp;
    return next();
  };

  app.get('/api/passkey-vault/status', requireAuth, async (req, res) => {
    try {
      const { userId, email } = await resolveUserInfo(req);
      const token = req.headers['x-vault-unlock-token'];
      const payload = verifyUnlockToken(token, userId);
      const [entryCount, otpRecord] = await Promise.all([
        userId ? PasskeyVaultEntry.countDocuments({ userId }) : 0,
        userId ? PasskeyVaultOtp.findOne({ userId }).lean() : null,
      ]);

      let cooldownSeconds = 0;
      if (otpRecord?.lastSentAt) {
        const elapsed = Date.now() - new Date(otpRecord.lastSentAt).getTime();
        if (elapsed < OTP_COOLDOWN_MS) {
          cooldownSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        }
      }

      return res.json({
        entryCount,
        unlocked: Boolean(payload),
        expiresAt: payload?.exp || null,
        cooldownSeconds,
        emailMasked: maskEmail(email),
      });
    } catch (err) {
      console.error('Passkey vault status error:', err);
      return res.status(500).json({ error: 'Unable to load Passkey Vault status.' });
    }
  });

  app.post('/api/passkey-vault/send-otp', requireAuth, async (req, res) => {
    try {
      const { userId, email } = await resolveUserInfo(req);
      if (!userId || !email) {
        return res.status(400).json({
          error: 'No email address is linked to this account.',
        });
      }

      const existing = await PasskeyVaultOtp.findOne({ userId }).lean();
      if (existing?.lastSentAt) {
        const elapsed = Date.now() - new Date(existing.lastSentAt).getTime();
        if (elapsed < OTP_COOLDOWN_MS) {
          const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
          return res.status(429).json({
            error: `Please wait ${waitSeconds}s before requesting another OTP.`,
            cooldownSeconds: waitSeconds,
          });
        }
      }

      const otpCode = String(crypto.randomInt(100000, 1000000));
      const now = new Date();
      const expiresAt = new Date(Date.now() + OTP_TTL_MS);

      await PasskeyVaultOtp.findOneAndUpdate(
        { userId },
        {
          userId,
          codeHash: hashOtp(userId, otpCode),
          attempts: 0,
          lastSentAt: now,
          expiresAt,
        },
        { upsert: true, new: true }
      );

      await sendEmail({
        to: email,
        subject: 'Your CryptoVault Passkey Vault OTP',
        text: `Your CryptoVault Passkey Vault verification code is ${otpCode}. It expires in 5 minutes. If you did not request this, you can safely ignore this email.`,
        html: `
          <div style="font-family:Inter,Segoe UI,Arial,sans-serif;background:#090B10;color:#F3F4F6;padding:32px;border-radius:12px;max-width:480px;margin:0 auto;border:1px solid #1F2937;">
            <h2 style="margin:0 0 8px;font-size:20px;color:#FFFFFF;">Unlock Passkey Vault</h2>
            <p style="margin:0 0 20px;font-size:14px;color:#9CA3AF;line-height:1.5;">
              Use the 6-digit verification code below to unlock your saved file passwords in CryptoVault. This code expires in 5 minutes.
            </p>
            <div style="background:#131720;border:1px solid #2563EB;border-radius:10px;padding:18px;text-align:center;font-family:monospace;font-size:30px;letter-spacing:8px;font-weight:700;color:#60A5FA;">
              ${otpCode}
            </div>
            <p style="margin:20px 0 0;font-size:12px;color:#6B7280;">
              If you did not request this code, ignore this email and consider changing your account password.
            </p>
          </div>
        `,
      });

      await log(req, userId, 'VAULT_OTP_SENT', 'Sent OTP to unlock Passkey Vault');
      return res.json({
        sent: true,
        emailMasked: maskEmail(email),
        cooldownSeconds: Math.ceil(OTP_COOLDOWN_MS / 1000),
        expiresInSeconds: Math.ceil(OTP_TTL_MS / 1000),
      });
    } catch (err) {
      console.error('Passkey vault send-otp error:', err);
      return res.status(500).json({ error: 'Failed to send OTP email. Please try again.' });
    }
  });

  app.post('/api/passkey-vault/verify-otp', requireAuth, async (req, res) => {
    try {
      const { userId } = await resolveUserInfo(req);
      const code = String(req.body?.otp || '').replace(/\D/g, '').trim();
      if (code.length !== 6) {
        return res.status(400).json({ error: 'Enter the 6-digit OTP sent to your email.' });
      }

      const record = await PasskeyVaultOtp.findOne({ userId });
      if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
        if (record) await PasskeyVaultOtp.deleteOne({ userId });
        return res.status(400).json({ error: 'OTP expired or not found. Please send a new code.' });
      }

      if (record.attempts >= OTP_MAX_ATTEMPTS) {
        await PasskeyVaultOtp.deleteOne({ userId });
        return res.status(429).json({
          error: 'Too many incorrect attempts. Please request a new OTP.',
        });
      }

      const valid = safeEqualHex(record.codeHash, hashOtp(userId, code));
      if (!valid) {
        record.attempts += 1;
        if (record.attempts >= OTP_MAX_ATTEMPTS) {
          await PasskeyVaultOtp.deleteOne({ userId });
          return res.status(429).json({
            error: 'Too many incorrect attempts. Please request a new OTP.',
          });
        }
        await record.save();
        const left = OTP_MAX_ATTEMPTS - record.attempts;
        return res.status(400).json({
          error: `Incorrect OTP. ${left} attempt${left === 1 ? '' : 's'} remaining.`,
        });
      }

      await PasskeyVaultOtp.deleteOne({ userId });
      const { token, expiresAt } = signUnlockToken(userId);
      await log(req, userId, 'VAULT_UNLOCKED', 'Unlocked Passkey Vault via email OTP');

      return res.json({
        unlockToken: token,
        expiresAt,
        expiresInSeconds: Math.ceil(UNLOCK_TTL_MS / 1000),
      });
    } catch (err) {
      console.error('Passkey vault verify-otp error:', err);
      return res.status(500).json({ error: 'Unable to verify OTP right now.' });
    }
  });

  app.post('/api/passkey-vault/lock', requireAuth, async (req, res) => {
    const { userId } = await resolveUserInfo(req);
    await log(req, userId, 'VAULT_LOCKED', 'Locked Passkey Vault');
    return res.json({ locked: true });
  });

  app.get('/api/passkey-vault/entries', requireAuth, requireVaultUnlock, async (req, res) => {
    try {
      const docs = await PasskeyVaultEntry.find({ userId: req.vaultUserId })
        .sort({ updatedAt: -1 })
        .lean();
      return res.json({
        entries: docs.map(formatEntry),
        expiresAt: req.vaultUnlockExpiresAt,
      });
    } catch (err) {
      console.error('Passkey vault list error:', err);
      return res.status(500).json({ error: 'Failed to load saved passkeys.' });
    }
  });

  app.post('/api/passkey-vault/entries', requireAuth, requireVaultUnlock, async (req, res) => {
    try {
      const label = String(req.body?.label || '').trim();
      const passkey = String(req.body?.passkey || '');
      const category = ALLOWED_CATEGORIES.has(req.body?.category)
        ? req.body.category
        : 'File Passkey';
      const fileId = String(req.body?.fileId || '').trim();
      const fileName = String(req.body?.fileName || '').trim().slice(0, 180);
      const notes = String(req.body?.notes || '').trim().slice(0, 500);

      if (!label) {
        return res.status(400).json({ error: 'Please enter a label (for example, the file name).' });
      }
      if (!passkey.trim()) {
        return res.status(400).json({ error: 'Please enter the file password / passkey to store.' });
      }

      const created = await PasskeyVaultEntry.create({
        userId: req.vaultUserId,
        fileId,
        fileName,
        label: label.slice(0, 120),
        category,
        encryptedSecret: encryptField(passkey),
        encryptedNotes: notes ? encryptField(notes) : null,
      });

      await log(req, req.vaultUserId, 'VAULT_ENTRY_ADDED', `Added passkey entry "${created.label}"`);
      return res.status(201).json({ entry: formatEntry(created) });
    } catch (err) {
      console.error('Passkey vault create error:', err);
      return res.status(500).json({ error: 'Failed to save passkey.' });
    }
  });

  app.put('/api/passkey-vault/entries/:id', requireAuth, requireVaultUnlock, async (req, res) => {
    try {
      const doc = await PasskeyVaultEntry.findOne({
        _id: req.params.id,
        userId: req.vaultUserId,
      });
      if (!doc) {
        return res.status(404).json({ error: 'Saved passkey not found.' });
      }

      if (typeof req.body?.label === 'string') {
        const label = req.body.label.trim();
        if (!label) return res.status(400).json({ error: 'Label cannot be empty.' });
        doc.label = label.slice(0, 120);
      }
      if (typeof req.body?.category === 'string' && ALLOWED_CATEGORIES.has(req.body.category)) {
        doc.category = req.body.category;
      }
      if (typeof req.body?.fileId === 'string') {
        doc.fileId = req.body.fileId.trim();
      }
      if (typeof req.body?.fileName === 'string') {
        doc.fileName = req.body.fileName.trim().slice(0, 180);
      }
      if (typeof req.body?.passkey === 'string' && req.body.passkey.trim()) {
        doc.encryptedSecret = encryptField(req.body.passkey);
      }
      if (typeof req.body?.notes === 'string') {
        const notes = req.body.notes.trim().slice(0, 500);
        doc.encryptedNotes = notes ? encryptField(notes) : null;
      }

      await doc.save();
      await log(req, req.vaultUserId, 'VAULT_ENTRY_UPDATED', `Updated passkey entry "${doc.label}"`);
      return res.json({ entry: formatEntry(doc) });
    } catch (err) {
      console.error('Passkey vault update error:', err);
      return res.status(500).json({ error: 'Failed to update passkey.' });
    }
  });

  app.delete('/api/passkey-vault/entries/:id', requireAuth, requireVaultUnlock, async (req, res) => {
    try {
      const deleted = await PasskeyVaultEntry.findOneAndDelete({
        _id: req.params.id,
        userId: req.vaultUserId,
      });
      if (!deleted) {
        return res.status(404).json({ error: 'Saved passkey not found.' });
      }
      await log(req, req.vaultUserId, 'VAULT_ENTRY_DELETED', `Deleted passkey entry "${deleted.label}"`);
      return res.json({ deleted: true, id: String(deleted._id) });
    } catch (err) {
      console.error('Passkey vault delete error:', err);
      return res.status(500).json({ error: 'Failed to delete passkey.' });
    }
  });
}
