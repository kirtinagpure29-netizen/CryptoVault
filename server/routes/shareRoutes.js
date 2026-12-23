import crypto from 'node:crypto';
import multer from 'multer';
import File from '../models/File.js';
import { User } from '../models/User.js';
import { Share, ShareEvent } from '../models/Share.js';
import {
  readStoredFileBuffer,
  replaceStoredFileBuffer,
  streamStoredFileToResponse,
} from '../utils/storage.js';
import {
  decryptWithDek,
  encryptWithDek,
  unwrapDekForServer,
} from '../utils/fileCrypto.js';

const editUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const resolveAppUrl = (req) => {
  const configured = (process.env.CLIENT_URL || '').trim().replace(/\/$/, '');
  if (configured) return configured;
  const origin = String(req?.headers?.origin || '').trim().replace(/\/$/, '');
  if (origin && /^https?:\/\//i.test(origin)) return origin;
  const host = req?.get?.('host');
  if (host) {
    return `${req.protocol || 'https'}://${host}`.replace(/\/$/, '');
  }
  return 'http://localhost:5173';
};

const UNLOCK_SECRET =
  process.env.SHARE_UNLOCK_SECRET || process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'cryptovault-share-unlock-key');
if (!UNLOCK_SECRET) throw new Error('SHARE_UNLOCK_SECRET must be set in production.');

const ownerFilter = (user) => ({
  $or: [{ ownerId: user.id }, { ownerEmail: user.email }],
});

const formatBytesLabel = (bytes = 0) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
};

const formatDisplayDateTime = (dateValue) => {
  if (!dateValue) return null;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace('T', ' ').slice(0, 16);
};

const getExtension = (fileName = '') => {
  const parts = String(fileName).split('.');
  return parts.length > 1 ? parts.pop().toUpperCase().slice(0, 6) : 'FILE';
};

const makeFingerprint = (email = '') => {
  const hex = crypto.createHash('sha256').update(String(email).toLowerCase()).digest('hex').toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
};

const generateTemporaryPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  const pick = (i) => chars[bytes[i] % chars.length];
  return `CV-${pick(0)}${pick(1)}${pick(2)}${pick(3)}-${pick(4)}${pick(5)}${pick(6)}${pick(7)}`;
};

const hashSharePasskey = (passkey) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(passkey), salt, 64).toString('hex');
  return { salt, hash };
};

const verifySharePasskey = (passkey, salt, expectedHash) => {
  if (!passkey || !salt || !expectedHash) return false;
  const derived = crypto.scryptSync(String(passkey), salt, 64);
  const stored = Buffer.from(expectedHash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
};

const issueUnlockToken = (shareId, userId) => {
  const expires = Date.now() + 30 * 60 * 1000;
  const payload = `${shareId}.${userId}.${expires}`;
  const sig = crypto.createHmac('sha256', UNLOCK_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
};

const verifyUnlockToken = (token, shareId, userId) => {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 4) return false;
  const [tShareId, tUserId, tExp, tSig] = parts;
  if (tShareId !== shareId || tUserId !== userId) return false;
  if (Number(tExp) < Date.now()) return false;
  const expectedSig = crypto
    .createHmac('sha256', UNLOCK_SECRET)
    .update(`${tShareId}.${tUserId}.${tExp}`)
    .digest('hex');
  const a = Buffer.from(tSig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

const normalizePermissions = (permissionsObj, legacyPermission = 'view_only') => {
  if (permissionsObj && typeof permissionsObj === 'object') {
    const viewOnly = Boolean(permissionsObj.viewOnly);
    if (viewOnly) {
      return { view: true, edit: false, download: false, reshare: false };
    }
    return {
      view: true,
      edit: Boolean(permissionsObj.edit),
      download: Boolean(permissionsObj.download),
      reshare: Boolean(permissionsObj.reshare),
    };
  }
  if (legacyPermission === 'download_decrypt' || legacyPermission === 'time_limited') {
    return { view: true, edit: false, download: true, reshare: false };
  }
  return { view: true, edit: false, download: false, reshare: false };
};

const resolveSharePermissions = (share) => {
  if (share?.permissions && typeof share.permissions.view === 'boolean') {
    return {
      view: true,
      edit: Boolean(share.permissions.edit),
      download: Boolean(share.permissions.download),
      reshare: Boolean(share.permissions.reshare),
    };
  }
  return normalizePermissions(null, share?.permission);
};

const summarizePermissions = (perms) => {
  const actions = ['View'];
  if (perms.edit) actions.push('Edit');
  if (perms.download) actions.push('Download');
  if (perms.reshare) actions.push('Reshare');
  return actions.length === 1 ? 'View Only' : actions.join(' · ');
};

const resolveExpiryDate = ({ expiresAt, durationHours }) => {
  if (durationHours !== undefined && durationHours !== null && durationHours !== '' && Number(durationHours) > 0) {
    return new Date(Date.now() + Number(durationHours) * 60 * 60 * 1000);
  }
  if (!expiresAt) return null;
  const parsed = new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
};

const computeEffectiveStatus = (share) => {
  if (share.status === 'revoked') return 'revoked';
  if (share.expiresAt && new Date(share.expiresAt).getTime() <= Date.now()) return 'expired';
  if (share.maxDownloads && share.downloadsCount >= share.maxDownloads) return 'expired';
  return 'active';
};

const serializeShare = (doc) => {
  const effectiveStatus = computeEffectiveStatus(doc);
  const effectiveKeyStatus =
    effectiveStatus === 'revoked'
      ? 'revoked'
      : effectiveStatus === 'expired'
      ? 'expired'
      : doc.keyStatus || 'wrapped';
  const perms = resolveSharePermissions(doc);

  return {
    id: doc.id,
    fileMongoId: doc.fileMongoId,
    vaultFileId: doc.vaultFileId,
    fileName: doc.fileName,
    extension: doc.extension,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    sizeLabel: doc.sizeLabel,
    driveFileId: doc.driveFileId,
    integrityRoot: doc.integrityRoot,
    blockchainTxId: doc.blockchainTxId,
    senderId: doc.senderId,
    senderName: doc.senderName,
    senderEmail: doc.senderEmail,
    recipientId: doc.recipientId,
    recipientName: doc.recipientName,
    recipientEmail: doc.recipientEmail,
    recipientRegistered: doc.recipientRegistered,
    recipientFingerprint: doc.recipientFingerprint,
    channel: doc.channel,
    permission: doc.permission,
    permissions: perms,
    permissionLabel: summarizePermissions(perms),
    parentShareId: doc.parentShareId || '',
    resharedFromEmail: doc.resharedFromEmail || '',
    status: effectiveStatus,
    keyStatus: effectiveKeyStatus,
    wrappedAesKeyPreview: doc.wrappedAesKeyPreview,
    receiptHash: doc.receiptHash,
    passkeyProtected: Boolean(doc.passkeyRequired),
    expiresAt: formatDisplayDateTime(doc.expiresAt),
    expiresAtIso: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    maxDownloads: doc.maxDownloads ?? null,
    downloadsCount: doc.downloadsCount || 0,
    downloadsUsed: doc.downloadsCount || 0,
    openCount: doc.openCount || 0,
    requireChainVerification: Boolean(doc.requireChainVerification),
    chainVerified: Boolean(doc.chainVerified),
    note: doc.note || '',
    revocationReason: doc.revocationReason || '',
    revokedAt: formatDisplayDateTime(doc.revokedAt),
    sharedAt: formatDisplayDateTime(doc.createdAt),
    sentAt: formatDisplayDateTime(doc.createdAt),
  };
};

const logShareEvent = async ({
  share,
  category,
  eventLabel,
  actorUser,
  actorRole = 'Owner',
  outcome = 'Success',
}) => {
  await ShareEvent.create({
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    shareId: share.id,
    category,
    eventLabel,
    fileName: share.fileName,
    driveFileId: share.driveFileId,
    actorName: actorUser.fullName || actorUser.email,
    actorRole,
    actorEmail: actorUser.email.toLowerCase(),
    senderEmail: share.senderEmail.toLowerCase(),
    recipientEmail: share.recipientEmail.toLowerCase(),
    outcome,
    blockchainTxId: share.blockchainTxId,
  });
};

const assertRecipientAccess = async (share, req, requiredAction = 'view') => {
  const userEmail = String(req.authUser.email || '').trim().toLowerCase();
  const isRecipient =
    share.recipientId === req.authUser.id || String(share.recipientEmail || '').trim().toLowerCase() === userEmail;
  if (!isRecipient) {
    return { ok: false, status: 403, error: 'You do not have access to this shared file.' };
  }

  const effectiveStatus = computeEffectiveStatus(share);
  if (effectiveStatus === 'revoked') {
    await logShareEvent({
      share,
      category: 'denied',
      eventLabel: 'Blocked access on revoked share',
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Revoked',
    });
    return {
      ok: false,
      status: 403,
      error: 'Access revoked by sender. This file can no longer be opened.',
    };
  }
  if (effectiveStatus === 'expired') {
    await logShareEvent({
      share,
      category: 'denied',
      eventLabel: 'Blocked access on expired share',
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Blocked',
    });
    return {
      ok: false,
      status: 403,
      error: 'Access expired. Request a new share from the sender.',
    };
  }

  const perms = resolveSharePermissions(share);
  if (requiredAction && !perms[requiredAction]) {
    await logShareEvent({
      share,
      category: 'denied',
      eventLabel: `Blocked unauthorized ${requiredAction} action`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Blocked',
    });
    return {
      ok: false,
      status: 403,
      error: `Permission denied: you do not have "${requiredAction}" permission for this file.`,
    };
  }

  if (share.passkeyRequired) {
    const providedPasskey = req.body?.sharePasskey || req.headers['x-share-passkey'] || '';
    const unlockToken = req.headers['x-share-unlock'] || '';
    const tokenOk = verifyUnlockToken(unlockToken, share.id, req.authUser.id);
    const passkeyOk = providedPasskey
      ? verifySharePasskey(providedPasskey, share.sharePasskeySalt, share.sharePasskeyHash)
      : false;

    if (!tokenOk && !passkeyOk) {
      if (providedPasskey) {
        await Share.updateOne({ id: share.id }, { $inc: { failedPasskeyAttempts: 1 } });
        await logShareEvent({
          share,
          category: 'denied',
          eventLabel: 'Incorrect temporary password blocked',
          actorUser: req.authUser,
          actorRole: 'Recipient',
          outcome: 'Blocked',
        });
        return { ok: false, status: 401, error: 'Incorrect temporary password. Access denied.' };
      }
      return {
        ok: false,
        status: 401,
        error: 'Temporary password required to unlock this file.',
      };
    }
  }

  return { ok: true, perms };
};

const readDecryptedShareBuffer = async (file) => {
  const storedBuffer = await readStoredFileBuffer(file);
  if (!storedBuffer) return null;
  if (!file.isEncrypted) return storedBuffer;
  const dek = unwrapDekForServer(file.wrappedShareDek);
  return decryptWithDek(storedBuffer, dek);
};

const writeEncryptedShareBuffer = async (file, plainBuffer, mimeType) => {
  if (!file.isEncrypted) {
    return replaceStoredFileBuffer(file, plainBuffer, mimeType);
  }
  const dek = unwrapDekForServer(file.wrappedShareDek);
  const encryptedBuffer = encryptWithDek(plainBuffer, dek);
  return replaceStoredFileBuffer(file, encryptedBuffer, 'application/octet-stream');
};

const updateFileAfterEdit = async (file, buffer, newSize) => {
  const fullSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const integrityRoot = `0x${fullSha256.slice(0, 8)}...${fullSha256.slice(-6)}`;
  const currentVersionNum = parseFloat(String(file.version || 'v1.0').replace(/^v/, '')) || 1.0;
  const nextVersion = `v${(currentVersionNum + 0.1).toFixed(1)}`;

  file.size = newSize;
  file.encryptedSize = Math.round(newSize * 1.03);
  file.integrityRoot = integrityRoot;
  file.version = nextVersion;
  await file.save();

  await Share.updateMany(
    { fileMongoId: String(file._id) },
    {
      $set: {
        sizeBytes: newSize,
        sizeLabel: formatBytesLabel(newSize),
        integrityRoot,
      },
    }
  );

  return { integrityRoot, nextVersion };
};

export const registerShareRoutes = (app, requireAuth, sendEmail, recordActivity) => {
  // 1. Context: files owned by user, registered recipients, recent shares
  app.get('/api/shares/context', requireAuth, async (req, res) => {
    try {
      const [userFiles, allUsers, recentGrants] = await Promise.all([
        File.find(ownerFilter(req.authUser)).sort({ createdAt: -1 }).lean(),
        User.find({ emailVerified: true }).sort({ fullName: 1 }).lean(),
        Share.find({ senderId: req.authUser.id }).sort({ createdAt: -1 }).limit(20).lean(),
      ]);

      const files = userFiles.map((f) => ({
        mongoId: String(f._id),
        vaultFileId: f.vaultFileId,
        fileName: f.originalName,
        extension: getExtension(f.originalName),
        sizeBytes: f.size,
        sizeLabel: formatBytesLabel(f.size),
        driveFileId: f.driveFileId,
        integrityRoot: f.integrityRoot,
        txHash: f.txHash,
      }));

      const recipients = allUsers
        .filter((u) => u.email.toLowerCase() !== req.authUser.email.toLowerCase())
        .map((u) => ({
          id: u.id,
          name: u.fullName,
          email: u.email,
          department: u.department || 'Member',
          publicKeyFingerprint: makeFingerprint(u.email),
        }));

      res.json({
        files,
        recipients,
        grants: recentGrants.map(serializeShare),
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to load sharing workspace.' });
    }
  });

  // 2. Lookup recipient email
  app.get('/api/shares/lookup-email', requireAuth, async (req, res) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    const found = await User.findOne({ email, emailVerified: true }).lean();
    res.json({
      email,
      registered: Boolean(found),
      recipientName: found?.fullName || email.split('@')[0],
      publicKeyFingerprint: found ? makeFingerprint(found.email) : 'EXTERNAL-PENDING',
    });
  });

  // 3. Create direct vault share
  app.post('/api/shares', requireAuth, async (req, res) => {
    try {
      const {
        fileMongoId,
        recipientId,
        permission = 'view_only',
        permissions: rawPermissions = null,
        expiresAt = null,
        durationHours = null,
        sharePasskey = '',
        note = '',
        maxDownloads = null,
      } = req.body || {};

      if (!fileMongoId || !recipientId) {
        return res.status(400).json({ error: 'File and recipient are required.' });
      }

      const [file, recipient] = await Promise.all([
        File.findOne({ _id: fileMongoId, ...ownerFilter(req.authUser) }).lean(),
        User.findOne({ id: recipientId }).lean(),
      ]);

      if (!file) return res.status(404).json({ error: 'File not found in your vault.' });
      if (!recipient) return res.status(404).json({ error: 'Recipient account not found.' });
      if (recipient.email.toLowerCase() === req.authUser.email.toLowerCase()) {
        return res.status(400).json({ error: 'Cannot share a file with your own account.' });
      }

      const perms = normalizePermissions(rawPermissions, permission);
      const effectivePasskey = String(sharePasskey || '').trim() || generateTemporaryPassword();
      if (effectivePasskey.length < 4) {
        return res.status(400).json({ error: 'Temporary password must be at least 4 characters.' });
      }

      const expiryDate = resolveExpiryDate({ expiresAt, durationHours });
      const passkeyData = hashSharePasskey(effectivePasskey);
      const wrappedPreview = `KEY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const grant = await Share.create({
        id: `shr-${crypto.randomUUID().slice(0, 8)}`,
        fileMongoId: String(file._id),
        vaultFileId: file.vaultFileId,
        fileName: file.originalName,
        extension: getExtension(file.originalName),
        mimeType: file.mimeType,
        sizeBytes: file.size,
        sizeLabel: formatBytesLabel(file.size),
        driveFileId: file.driveFileId,
        integrityRoot: file.integrityRoot,
        blockchainTxId: file.txHash,
        senderId: req.authUser.id,
        senderName: req.authUser.fullName,
        senderEmail: req.authUser.email.toLowerCase(),
        recipientId: recipient.id,
        recipientName: recipient.fullName,
        recipientEmail: recipient.email.toLowerCase(),
        recipientRegistered: true,
        recipientFingerprint: makeFingerprint(recipient.email),
        channel: 'direct',
        permission: perms.edit || perms.reshare ? 'custom' : perms.download ? 'download_decrypt' : 'view_only',
        permissions: perms,
        status: 'active',
        keyStatus: 'wrapped',
        wrappedAesKeyPreview: wrappedPreview,
        receiptHash: `0x${crypto.createHash('sha256').update(`${file._id}:${recipient.email}:${Date.now()}`).digest('hex').slice(0, 16)}`,
        passkeyRequired: true,
        sharePasskeySalt: passkeyData.salt,
        sharePasskeyHash: passkeyData.hash,
        expiresAt: expiryDate,
        maxDownloads: maxDownloads ? Number(maxDownloads) : null,
        requireChainVerification: true,
        note: String(note || '').trim(),
      });

      await logShareEvent({
        share: grant,
        category: 'grant',
        eventLabel: `Shared with ${recipient.email} (${summarizePermissions(perms)})`,
        actorUser: req.authUser,
        actorRole: 'Owner',
        outcome: 'Success',
      });
      recordActivity(req.authUser.id, `Shared ${file.originalName} with ${recipient.email}`, 'Security', 'Success', req);

      res.status(201).json({
        grant: serializeShare(grant),
        temporaryPassword: effectivePasskey,
        message: `Shared ${file.originalName} with ${recipient.fullName}.`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Could not create share grant.' });
    }
  });

  // 4. Share via Email — ALWAYS generates unique temporary password per receiver
  app.post('/api/shares/email', requireAuth, async (req, res) => {
    try {
      const {
        fileMongoId,
        emails = [],
        permission = 'view_only',
        permissions: rawPermissions = null,
        expiresAt = null,
        durationHours = null,
        sharePasskey = '',
        message = '',
        includeBlockchainReceipt = true,
      } = req.body || {};

      if (!fileMongoId || !Array.isArray(emails) || emails.length === 0) {
        return res.status(400).json({ error: 'Select a file and add at least one recipient email.' });
      }

      const file = await File.findOne({ _id: fileMongoId, ...ownerFilter(req.authUser) }).lean();
      if (!file) return res.status(404).json({ error: 'File not found in your vault.' });

      const perms = normalizePermissions(rawPermissions, permission);
      const expiryDate = resolveExpiryDate({ expiresAt, durationHours });
      if (!expiryDate) {
        return res.status(400).json({ error: 'Please select an expiry duration (2 hours, 1 day, 2 days, or custom).' });
      }
      if (expiryDate.getTime() <= Date.now()) {
        return res.status(400).json({ error: 'Expiry date/time must be in the future.' });
      }

      const appUrl = resolveAppUrl(req);
      const cleanCustomPasskey = String(sharePasskey || '').trim();
      if (cleanCustomPasskey && cleanCustomPasskey.length < 4) {
        return res.status(400).json({ error: 'Temporary password must be at least 4 characters.' });
      }

      const createdShares = [];
      const issuedCredentials = [];
      let emailWarning = '';

      for (const rawEmail of emails) {
        const cleanEmail = String(rawEmail || '').trim().toLowerCase();
        if (!cleanEmail || cleanEmail === req.authUser.email.toLowerCase()) continue;

        // Unique temporary password per receiver (never the original file password)
        const tempPassword =
          cleanCustomPasskey && emails.length === 1
            ? cleanCustomPasskey
            : generateTemporaryPassword();
        const passkeyData = hashSharePasskey(tempPassword);
        const registeredUser = await User.findOne({ email: cleanEmail, emailVerified: true }).lean();
        const wrappedPreview = `KEY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

        const shareDoc = await Share.create({
          id: `shr-${crypto.randomUUID().slice(0, 8)}`,
          fileMongoId: String(file._id),
          vaultFileId: file.vaultFileId,
          fileName: file.originalName,
          extension: getExtension(file.originalName),
          mimeType: file.mimeType,
          sizeBytes: file.size,
          sizeLabel: formatBytesLabel(file.size),
          driveFileId: file.driveFileId,
          integrityRoot: file.integrityRoot,
          blockchainTxId: file.txHash,
          senderId: req.authUser.id,
          senderName: req.authUser.fullName,
          senderEmail: req.authUser.email.toLowerCase(),
          recipientId: registeredUser?.id || '',
          recipientName: registeredUser?.fullName || cleanEmail.split('@')[0],
          recipientEmail: cleanEmail,
          recipientRegistered: Boolean(registeredUser),
          recipientFingerprint: registeredUser ? makeFingerprint(cleanEmail) : 'EXTERNAL-PENDING',
          channel: 'email',
          permission: perms.edit || perms.reshare ? 'custom' : perms.download ? 'download_decrypt' : 'view_only',
          permissions: perms,
          status: 'active',
          keyStatus: 'wrapped',
          wrappedAesKeyPreview: wrappedPreview,
          receiptHash: `0x${crypto.createHash('sha256').update(`${file._id}:${cleanEmail}:${Date.now()}`).digest('hex').slice(0, 16)}`,
          passkeyRequired: true,
          sharePasskeySalt: passkeyData.salt,
          sharePasskeyHash: passkeyData.hash,
          expiresAt: expiryDate,
          note: String(message || '').trim(),
          includeBlockchainReceipt: Boolean(includeBlockchainReceipt),
        });

        createdShares.push(serializeShare(shareDoc));
        issuedCredentials.push({
          shareId: shareDoc.id,
          recipientEmail: cleanEmail,
          temporaryPassword: tempPassword,
          expiresAt: formatDisplayDateTime(expiryDate),
        });

        await logShareEvent({
          share: shareDoc,
          category: 'email',
          eventLabel: `Email share sent to ${cleanEmail} (${summarizePermissions(perms)})`,
          actorUser: req.authUser,
          actorRole: 'Owner',
          outcome: 'Success',
        });

        try {
          const expiryText = `${formatDisplayDateTime(expiryDate)} UTC`;
          const permSummary = summarizePermissions(perms);
          const openLink = `${appUrl}/?view=shared-with-me&shareId=${encodeURIComponent(shareDoc.id)}`;

          await sendEmail({
            to: cleanEmail,
            subject: `${req.authUser.fullName} shared "${file.originalName}" with you on CryptoVault`,
            text: `${req.authUser.fullName} shared "${file.originalName}" with you.\n\nPermissions: ${permSummary}\nExpires: ${expiryText}\nTemporary Access Password: ${tempPassword}\n\nOpen file: ${openLink}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #0E1117; color: #F3F4F6; border-radius: 12px;">
                <h2 style="margin: 0 0 8px; color: #FFFFFF;">Encrypted File Shared With You</h2>
                <p style="color: #9CA3AF; font-size: 14px;">${req.authUser.fullName} (${req.authUser.email}) shared a file with you on CryptoVault.</p>
                <div style="margin: 16px 0; padding: 14px; background: #131720; border: 1px solid #262C3A; border-radius: 8px; font-size: 14px;">
                  <p style="margin: 5px 0;"><strong>File:</strong> ${file.originalName}</p>
                  <p style="margin: 5px 0;"><strong>Permissions:</strong> ${permSummary}</p>
                  <p style="margin: 5px 0;"><strong>Valid Until:</strong> ${expiryText}</p>
                </div>
                <div style="margin: 16px 0; padding: 14px; background: #131720; border: 1px solid #2563EB; border-radius: 8px;">
                  <p style="margin: 0 0 6px; font-size: 12px; color: #93C5FD;">Temporary Access Password (unique to you):</p>
                  <p style="margin: 0; font-size: 18px; font-weight: bold; letter-spacing: 1px; color: #FFFFFF; font-family: monospace;">${tempPassword}</p>
                </div>
                ${message ? `<p style="font-size: 13px; color: #D1D5DB; font-style: italic;">"${String(message).replace(/</g, '&lt;')}"</p>` : ''}
                <p style="margin: 18px 0;">
                  <a href="${openLink}" style="display: inline-block; padding: 11px 20px; background: #2563EB; color: #FFFFFF; text-decoration: none; border-radius: 8px; font-weight: 600;">Open Shared File</a>
                </p>
                <p style="font-size: 12px; color: #9CA3AF;">Or open: <a href="${openLink}" style="color: #60A5FA;">${openLink}</a></p>
              </div>
            `,
          });
        } catch (mailErr) {
          emailWarning = `Share saved, but email delivery failed: ${mailErr.message}`;
        }
      }

      if (createdShares.length === 0) {
        return res.status(400).json({ error: 'Add at least one valid recipient email other than your own.' });
      }

      recordActivity(req.authUser.id, `Shared ${file.originalName} via email`, 'Security', 'Success', req);
      res.status(201).json({
        shares: createdShares,
        issuedCredentials,
        emailWarning,
        message: `Shared with ${createdShares.length} recipient(s).`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Email share failed.' });
    }
  });

  // 5. List shares created by current user
  app.get('/api/shares/by-me', requireAuth, async (req, res) => {
    const filter = { senderId: req.authUser.id };
    if (req.query.channel) {
      filter.channel = String(req.query.channel);
    }
    const docs = await Share.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ shares: docs.map(serializeShare) });
  });

  // 6. List shares received by current user (auto-links recipientId on first login)
  app.get('/api/shares/with-me', requireAuth, async (req, res) => {
    const email = String(req.authUser.email || '').trim().toLowerCase();
    const emailRegex = new RegExp('^' + email.replace(/[.*+?^${}()|[\]\\]/g, '\\  app.get('/api/shares/with-me', requireAuth, async (req, res) => {
    const email = req.authUser.email.toLowerCase();
    const docs = await Share.find({
      $or: [{ recipientId: req.authUser.id }, { recipientEmail: email }],
    })') + '
      .sort({ createdAt: -1 })
      .lean();

    const unlinkedIds = docs.filter((d) => !d.recipientId && d.recipientEmail === email).map((d) => d._id);
    if (unlinkedIds.length > 0) {
      await Share.updateMany(
        { _id: { $in: unlinkedIds } },
        { $set: { recipientId: req.authUser.id, recipientName: req.authUser.fullName, recipientRegistered: true } }
      );
    }

    res.json({ shares: docs.map(serializeShare) });
  });

  // 7. Update share permissions / expiry / temporary password
  app.patch('/api/shares/:id/permissions', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id, senderId: req.authUser.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });
    if (share.status === 'revoked') {
      return res.status(400).json({ error: 'Revoked shares cannot be modified.' });
    }

    const { permission, permissions: rawPermissions, expiresAt, durationHours, maxDownloads, sharePasskey } =
      req.body || {};

    if (rawPermissions || permission) {
      const perms = normalizePermissions(rawPermissions, permission || share.permission);
      share.permissions = perms;
      share.permission = perms.edit || perms.reshare ? 'custom' : perms.download ? 'download_decrypt' : 'view_only';
    }
    if (durationHours !== undefined || expiresAt !== undefined) {
      share.expiresAt = resolveExpiryDate({ expiresAt, durationHours });
      if (share.expiresAt && share.expiresAt.getTime() > Date.now()) {
        share.status = 'active';
      }
    }
    if (maxDownloads !== undefined) {
      share.maxDownloads = maxDownloads ? Number(maxDownloads) : null;
    }
    if (typeof sharePasskey === 'string' && sharePasskey.trim()) {
      const { salt, hash } = hashSharePasskey(sharePasskey.trim());
      share.passkeyRequired = true;
      share.sharePasskeySalt = salt;
      share.sharePasskeyHash = hash;
    }

    await share.save();
    await logShareEvent({
      share,
      category: 'policy',
      eventLabel: `Updated permissions (${summarizePermissions(resolveSharePermissions(share))})`,
      actorUser: req.authUser,
      actorRole: 'Owner',
      outcome: 'Success',
    });

    res.json({ share: serializeShare(share) });
  });

  // 8. Revoke single share
  app.post('/api/shares/:id/revoke', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id, senderId: req.authUser.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const reason = String(req.body?.reason || 'Revoked by owner').trim();
    share.status = 'revoked';
    share.keyStatus = 'revoked';
    share.wrappedAesKeyPreview = 'REVOKED';
    share.sharePasskeyHash = '';
    share.sharePasskeySalt = '';
    share.revocationReason = reason;
    share.revokedAt = new Date();
    await share.save();

    await logShareEvent({
      share,
      category: 'revoke',
      eventLabel: `Revoked access for ${share.recipientEmail}`,
      actorUser: req.authUser,
      actorRole: 'Owner',
      outcome: 'Revoked',
    });
    recordActivity(req.authUser.id, `Revoked share for ${share.fileName}`, 'Security', 'Success', req);

    res.json({ share: serializeShare(share) });
  });

  // 9. Bulk revoke shares
  app.post('/api/shares/bulk-revoke', requireAuth, async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const reason = String(req.body?.reason || 'Revoked by owner').trim();
    if (ids.length === 0) return res.status(400).json({ error: 'No shares selected.' });

    const targets = await Share.find({ id: { $in: ids }, senderId: req.authUser.id });
    for (const share of targets) {
      share.status = 'revoked';
      share.keyStatus = 'revoked';
      share.wrappedAesKeyPreview = 'REVOKED';
      share.sharePasskeyHash = '';
      share.sharePasskeySalt = '';
      share.revocationReason = reason;
      share.revokedAt = new Date();
      await share.save();

      await logShareEvent({
        share,
        category: 'revoke',
        eventLabel: `Revoked access for ${share.recipientEmail}`,
        actorUser: req.authUser,
        actorRole: 'Owner',
        outcome: 'Revoked',
      });
    }

    res.json({ revokedCount: targets.length });
  });

  // 10. Verify integrity
  app.post('/api/shares/:id/verify', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'view');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    const buffer = await readDecryptedShareBuffer(file);
    if (!buffer) {
      return res.status(404).json({ error: 'File payload missing on server.' });
    }
    const fullSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const shortRoot = `0x${fullSha256.slice(0, 8)}...${fullSha256.slice(-6)}`;
    const verified = shortRoot === file.integrityRoot;

    share.chainVerified = verified;
    await share.save();

    await logShareEvent({
      share,
      category: 'verify',
      eventLabel: verified ? 'File integrity verified' : 'Integrity mismatch detected',
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: verified ? 'Success' : 'Blocked',
    });

    res.json({
      verified,
      computedSha256: `0x${fullSha256}`,
      share: serializeShare(share),
    });
  });

  // 11. Unlock / unwrap shared file with Temporary Password
  app.post('/api/shares/:id/unwrap', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'view');
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    share.keyStatus = 'unwrapped';
    share.openCount = (share.openCount || 0) + 1;
    share.lastOpenedAt = new Date();
    await share.save();

    const unlockToken = issueUnlockToken(share.id, req.authUser.id);
    await logShareEvent({
      share,
      category: 'unwrap',
      eventLabel: `Unlocked shared file (${summarizePermissions(access.perms)})`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });

    res.json({
      unlockToken,
      previewText: `Unlocked (${summarizePermissions(access.perms)})`,
      share: serializeShare(share),
    });
  });

  // 12. Preview shared file (requires View)
  app.get('/api/shares/:id/preview', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'view');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    if (file.isEncrypted) {
  const plainBuffer = await readDecryptedShareBuffer(file);
  if (!plainBuffer) return res.status(404).json({ error: 'File missing on server.' });
  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.originalName)}"`);
  return res.send(plainBuffer);
}
const streamed = await streamStoredFileToResponse(file, res, {
  disposition: 'inline',
  fileName: file.originalName,
});
if (!streamed) return res.status(404).json({ error: 'File missing on server.' });
  });

  // 13. Download shared file (requires Download permission)
  app.get('/api/shares/:id/download', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'download');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    if (file.isEncrypted) {
  const plainBuffer = await readDecryptedShareBuffer(file);
  if (!plainBuffer) return res.status(404).json({ error: 'File missing on server.' });
  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.originalName)}"`);
  res.send(plainBuffer);
} else {
  const streamed = await streamStoredFileToResponse(file, res, {
    disposition: 'attachment',
    fileName: file.originalName,
  });
  if (!streamed) return res.status(404).json({ error: 'File missing on server.' });
}
    share.downloadsCount = (share.downloadsCount || 0) + 1;
    await share.save();

    await logShareEvent({
      share,
      category: 'download',
      eventLabel: `Downloaded file (${share.downloadsCount} total)`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });
  });

  // 14. Edit shared text content (requires Edit permission)
  app.put('/api/shares/:id/edit', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'edit');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const { content } = req.body || {};
    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'Updated text content is required.' });
    }

    const file = await File.findOne({ _id: share.fileMongoId });
    if (!file) return res.status(404).json({ error: 'Original file no longer exists.' });

    const buffer = Buffer.from(content, 'utf8');
    await writeEncryptedShareBuffer(file, buffer, file.mimeType);
    const { nextVersion } = await updateFileAfterEdit(file, buffer, buffer.length);
    const updatedShare = await Share.findOne({ id: share.id });

    await logShareEvent({
      share: updatedShare,
      category: 'edit',
      eventLabel: `Edited file content (${nextVersion})`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });
    recordActivity(req.authUser.id, `Edited shared file ${file.originalName}`, 'File Management', 'Success', req);

    res.json({
      message: `Saved changes (${nextVersion}).`,
      share: serializeShare(updatedShare),
    });
  });

  // 15. Edit shared file by uploading replacement file (requires Edit permission)
  app.post('/api/shares/:id/edit-file', requireAuth, editUpload.single('file'), async (req, res) => {
    try {
      const share = await Share.findOne({ id: req.params.id });
      if (!share) {
        return res.status(404).json({ error: 'Share not found.' });
      }

      const access = await assertRecipientAccess(share, req, 'edit');
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }

      if (!req.file) return res.status(400).json({ error: 'Please select an updated file.' });

      const file = await File.findOne({ _id: share.fileMongoId });
      if (!file) {
        return res.status(404).json({ error: 'Original file no longer exists.' });
      }

      const buffer = req.file.buffer;
      await writeEncryptedShareBuffer(file, buffer, req.file.mimetype || file.mimeType);  
      
      const { nextVersion } = await updateFileAfterEdit(file, buffer, req.file.size);
      const updatedShare = await Share.findOne({ id: share.id });

      await logShareEvent({
        share: updatedShare,
        category: 'edit',
        eventLabel: `Uploaded updated file (${nextVersion})`,
        actorUser: req.authUser,
        actorRole: 'Recipient',
        outcome: 'Success',
      });

      res.json({
        message: `File updated (${nextVersion}).`,
        share: serializeShare(updatedShare),
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'File update failed.' });
    }
  });

  // 16. Reshare file to another email (requires Reshare permission; enforces subset of permissions & expiry)
  app.post('/api/shares/:id/reshare', requireAuth, async (req, res) => {
    try {
      const parentShare = await Share.findOne({ id: req.params.id });
      if (!parentShare) return res.status(404).json({ error: 'Share not found.' });

      const access = await assertRecipientAccess(parentShare, req, 'reshare');
      if (!access.ok) return res.status(access.status).json({ error: access.error });

      const { recipientEmail, permissions: requestedPerms, durationHours = 24, expiresAt = null } = req.body || {};
      const cleanEmail = String(recipientEmail || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Enter a valid recipient email.' });
      }
      if (cleanEmail === req.authUser.email.toLowerCase() || cleanEmail === parentShare.senderEmail.toLowerCase()) {
        return res.status(400).json({ error: 'Cannot reshare back to yourself or the file owner.' });
      }

      // Recipient cannot grant permissions they do not hold
      const parentPerms = access.perms;
      const desired = normalizePermissions(requestedPerms, 'view_only');
      const finalPerms = {
        view: true,
        edit: parentPerms.edit && desired.edit,
        download: parentPerms.download && desired.download,
        reshare: parentPerms.reshare && desired.reshare,
      };

      // Child expiry cannot exceed parent share expiry
      let childExpiry = resolveExpiryDate({ expiresAt, durationHours });
      if (parentShare.expiresAt) {
        const parentExpMs = new Date(parentShare.expiresAt).getTime();
        if (!childExpiry || childExpiry.getTime() > parentExpMs) {
          childExpiry = new Date(parentExpMs);
        }
      }

      const tempPassword = generateTemporaryPassword();
      const passkeyData = hashSharePasskey(tempPassword);
      const registeredUser = await User.findOne({ email: cleanEmail, emailVerified: true }).lean();

      const childShare = await Share.create({
        id: `shr-${crypto.randomUUID().slice(0, 8)}`,
        fileMongoId: parentShare.fileMongoId,
        vaultFileId: parentShare.vaultFileId,
        fileName: parentShare.fileName,
        extension: parentShare.extension,
        mimeType: parentShare.mimeType,
        sizeBytes: parentShare.sizeBytes,
        sizeLabel: parentShare.sizeLabel,
        driveFileId: parentShare.driveFileId,
        integrityRoot: parentShare.integrityRoot,
        blockchainTxId: parentShare.blockchainTxId,
        senderId: req.authUser.id,
        senderName: req.authUser.fullName,
        senderEmail: req.authUser.email.toLowerCase(),
        recipientId: registeredUser?.id || '',
        recipientName: registeredUser?.fullName || cleanEmail.split('@')[0],
        recipientEmail: cleanEmail,
        recipientRegistered: Boolean(registeredUser),
        recipientFingerprint: registeredUser ? makeFingerprint(cleanEmail) : 'EXTERNAL-PENDING',
        channel: 'reshare',
        permission: finalPerms.edit || finalPerms.reshare ? 'custom' : finalPerms.download ? 'download_decrypt' : 'view_only',
        permissions: finalPerms,
        parentShareId: parentShare.id,
        resharedFromEmail: parentShare.senderEmail,
        status: 'active',
        keyStatus: 'wrapped',
        wrappedAesKeyPreview: `KEY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        receiptHash: `0x${crypto.createHash('sha256').update(`${parentShare.fileMongoId}:${cleanEmail}:${Date.now()}`).digest('hex').slice(0, 16)}`,
        passkeyRequired: true,
        sharePasskeySalt: passkeyData.salt,
        sharePasskeyHash: passkeyData.hash,
        expiresAt: childExpiry,
      });

      await logShareEvent({
        share: childShare,
        category: 'reshare',
        eventLabel: `Reshared to ${cleanEmail} (${summarizePermissions(finalPerms)})`,
        actorUser: req.authUser,
        actorRole: 'Recipient',
        outcome: 'Success',
      });

      const appUrl = resolveAppUrl(req);
      let emailWarning = '';
      if (sendEmail) {
        try {
          const openLink = `${appUrl}/?view=shared-with-me&shareId=${encodeURIComponent(childShare.id)}`;
          await sendEmail({
            to: cleanEmail,
            subject: `${req.authUser.fullName} shared "${parentShare.fileName}" with you on CryptoVault`,
            text: `${req.authUser.fullName} shared "${parentShare.fileName}" with you.\nPermissions: ${summarizePermissions(finalPerms)}\nTemporary Password: ${tempPassword}\nOpen: ${openLink}`,
            html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0E1117;color:#F3F4F6;border-radius:10px"><h3>File Shared With You</h3><p>${req.authUser.fullName} shared <strong>${parentShare.fileName}</strong> (${summarizePermissions(finalPerms)}).</p><p><strong>Temporary Password:</strong> <code>${tempPassword}</code></p><p><a href="${openLink}" style="display:inline-block;padding:10px 18px;background:#2563EB;color:#fff;text-decoration:none;border-radius:8px">Open Shared File</a></p></div>`,
          });
        } catch (mailErr) {
          emailWarning = mailErr.message;
        }
      }

      res.status(201).json({
        share: serializeShare(childShare),
        temporaryPassword: tempPassword,
        emailWarning,
        message: `Reshared with ${cleanEmail}.`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Reshare failed.' });
    }
  });

  // 17. Share audit history
  app.get('/api/shares/history', requireAuth, async (req, res) => {
    const email = req.authUser.email.toLowerCase();
    const events = await ShareEvent.find({
      $or: [{ actorEmail: email }, { senderEmail: email }, { recipientEmail: email }],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      events: events.map((ev) => ({
        id: ev.id,
        shareId: ev.shareId,
        category: ev.category,
        eventLabel: ev.eventLabel,
        timestamp: formatDisplayDateTime(ev.createdAt) + ' UTC',
        fileName: ev.fileName,
        driveFileId: ev.driveFileId,
        actorName: ev.actorName,
        actorRole: ev.actorRole,
        actorEmail: ev.actorEmail,
        outcome: ev.outcome,
        blockchainTxId: ev.blockchainTxId,
      })),
    });
  });
};, 'i');
    const docs = await Share.find({
      $or: [{ recipientId: req.authUser.id }, { recipientEmail: emailRegex }],
    })
      .sort({ createdAt: -1 })
      .lean();

    const unlinkedIds = docs.filter((d) => !d.recipientId && d.recipientEmail === email).map((d) => d._id);
    if (unlinkedIds.length > 0) {
      await Share.updateMany(
        { _id: { $in: unlinkedIds } },
        { $set: { recipientId: req.authUser.id, recipientName: req.authUser.fullName, recipientRegistered: true } }
      );
    }

    res.json({ shares: docs.map(serializeShare) });
  });

  // 7. Update share permissions / expiry / temporary password
  app.patch('/api/shares/:id/permissions', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id, senderId: req.authUser.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });
    if (share.status === 'revoked') {
      return res.status(400).json({ error: 'Revoked shares cannot be modified.' });
    }

    const { permission, permissions: rawPermissions, expiresAt, durationHours, maxDownloads, sharePasskey } =
      req.body || {};

    if (rawPermissions || permission) {
      const perms = normalizePermissions(rawPermissions, permission || share.permission);
      share.permissions = perms;
      share.permission = perms.edit || perms.reshare ? 'custom' : perms.download ? 'download_decrypt' : 'view_only';
    }
    if (durationHours !== undefined || expiresAt !== undefined) {
      share.expiresAt = resolveExpiryDate({ expiresAt, durationHours });
      if (share.expiresAt && share.expiresAt.getTime() > Date.now()) {
        share.status = 'active';
      }
    }
    if (maxDownloads !== undefined) {
      share.maxDownloads = maxDownloads ? Number(maxDownloads) : null;
    }
    if (typeof sharePasskey === 'string' && sharePasskey.trim()) {
      const { salt, hash } = hashSharePasskey(sharePasskey.trim());
      share.passkeyRequired = true;
      share.sharePasskeySalt = salt;
      share.sharePasskeyHash = hash;
    }

    await share.save();
    await logShareEvent({
      share,
      category: 'policy',
      eventLabel: `Updated permissions (${summarizePermissions(resolveSharePermissions(share))})`,
      actorUser: req.authUser,
      actorRole: 'Owner',
      outcome: 'Success',
    });

    res.json({ share: serializeShare(share) });
  });

  // 8. Revoke single share
  app.post('/api/shares/:id/revoke', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id, senderId: req.authUser.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const reason = String(req.body?.reason || 'Revoked by owner').trim();
    share.status = 'revoked';
    share.keyStatus = 'revoked';
    share.wrappedAesKeyPreview = 'REVOKED';
    share.sharePasskeyHash = '';
    share.sharePasskeySalt = '';
    share.revocationReason = reason;
    share.revokedAt = new Date();
    await share.save();

    await logShareEvent({
      share,
      category: 'revoke',
      eventLabel: `Revoked access for ${share.recipientEmail}`,
      actorUser: req.authUser,
      actorRole: 'Owner',
      outcome: 'Revoked',
    });
    recordActivity(req.authUser.id, `Revoked share for ${share.fileName}`, 'Security', 'Success', req);

    res.json({ share: serializeShare(share) });
  });

  // 9. Bulk revoke shares
  app.post('/api/shares/bulk-revoke', requireAuth, async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const reason = String(req.body?.reason || 'Revoked by owner').trim();
    if (ids.length === 0) return res.status(400).json({ error: 'No shares selected.' });

    const targets = await Share.find({ id: { $in: ids }, senderId: req.authUser.id });
    for (const share of targets) {
      share.status = 'revoked';
      share.keyStatus = 'revoked';
      share.wrappedAesKeyPreview = 'REVOKED';
      share.sharePasskeyHash = '';
      share.sharePasskeySalt = '';
      share.revocationReason = reason;
      share.revokedAt = new Date();
      await share.save();

      await logShareEvent({
        share,
        category: 'revoke',
        eventLabel: `Revoked access for ${share.recipientEmail}`,
        actorUser: req.authUser,
        actorRole: 'Owner',
        outcome: 'Revoked',
      });
    }

    res.json({ revokedCount: targets.length });
  });

  // 10. Verify integrity
  app.post('/api/shares/:id/verify', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'view');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    const buffer = await readDecryptedShareBuffer(file);
    if (!buffer) {
      return res.status(404).json({ error: 'File payload missing on server.' });
    }
    const fullSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const shortRoot = `0x${fullSha256.slice(0, 8)}...${fullSha256.slice(-6)}`;
    const verified = shortRoot === file.integrityRoot;

    share.chainVerified = verified;
    await share.save();

    await logShareEvent({
      share,
      category: 'verify',
      eventLabel: verified ? 'File integrity verified' : 'Integrity mismatch detected',
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: verified ? 'Success' : 'Blocked',
    });

    res.json({
      verified,
      computedSha256: `0x${fullSha256}`,
      share: serializeShare(share),
    });
  });

  // 11. Unlock / unwrap shared file with Temporary Password
  app.post('/api/shares/:id/unwrap', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'view');
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    share.keyStatus = 'unwrapped';
    share.openCount = (share.openCount || 0) + 1;
    share.lastOpenedAt = new Date();
    await share.save();

    const unlockToken = issueUnlockToken(share.id, req.authUser.id);
    await logShareEvent({
      share,
      category: 'unwrap',
      eventLabel: `Unlocked shared file (${summarizePermissions(access.perms)})`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });

    res.json({
      unlockToken,
      previewText: `Unlocked (${summarizePermissions(access.perms)})`,
      share: serializeShare(share),
    });
  });

  // 12. Preview shared file (requires View)
  app.get('/api/shares/:id/preview', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'view');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    if (file.isEncrypted) {
  const plainBuffer = await readDecryptedShareBuffer(file);
  if (!plainBuffer) return res.status(404).json({ error: 'File missing on server.' });
  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.originalName)}"`);
  return res.send(plainBuffer);
}
const streamed = await streamStoredFileToResponse(file, res, {
  disposition: 'inline',
  fileName: file.originalName,
});
if (!streamed) return res.status(404).json({ error: 'File missing on server.' });
  });

  // 13. Download shared file (requires Download permission)
  app.get('/api/shares/:id/download', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'download');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    if (file.isEncrypted) {
  const plainBuffer = await readDecryptedShareBuffer(file);
  if (!plainBuffer) return res.status(404).json({ error: 'File missing on server.' });
  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.originalName)}"`);
  res.send(plainBuffer);
} else {
  const streamed = await streamStoredFileToResponse(file, res, {
    disposition: 'attachment',
    fileName: file.originalName,
  });
  if (!streamed) return res.status(404).json({ error: 'File missing on server.' });
}
    share.downloadsCount = (share.downloadsCount || 0) + 1;
    await share.save();

    await logShareEvent({
      share,
      category: 'download',
      eventLabel: `Downloaded file (${share.downloadsCount} total)`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });
  });

  // 14. Edit shared text content (requires Edit permission)
  app.put('/api/shares/:id/edit', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share not found.' });

    const access = await assertRecipientAccess(share, req, 'edit');
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const { content } = req.body || {};
    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'Updated text content is required.' });
    }

    const file = await File.findOne({ _id: share.fileMongoId });
    if (!file) return res.status(404).json({ error: 'Original file no longer exists.' });

    const buffer = Buffer.from(content, 'utf8');
    await writeEncryptedShareBuffer(file, buffer, file.mimeType);
    const { nextVersion } = await updateFileAfterEdit(file, buffer, buffer.length);
    const updatedShare = await Share.findOne({ id: share.id });

    await logShareEvent({
      share: updatedShare,
      category: 'edit',
      eventLabel: `Edited file content (${nextVersion})`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });
    recordActivity(req.authUser.id, `Edited shared file ${file.originalName}`, 'File Management', 'Success', req);

    res.json({
      message: `Saved changes (${nextVersion}).`,
      share: serializeShare(updatedShare),
    });
  });

  // 15. Edit shared file by uploading replacement file (requires Edit permission)
  app.post('/api/shares/:id/edit-file', requireAuth, editUpload.single('file'), async (req, res) => {
    try {
      const share = await Share.findOne({ id: req.params.id });
      if (!share) {
        return res.status(404).json({ error: 'Share not found.' });
      }

      const access = await assertRecipientAccess(share, req, 'edit');
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }

      if (!req.file) return res.status(400).json({ error: 'Please select an updated file.' });

      const file = await File.findOne({ _id: share.fileMongoId });
      if (!file) {
        return res.status(404).json({ error: 'Original file no longer exists.' });
      }

      const buffer = req.file.buffer;
      await writeEncryptedShareBuffer(file, buffer, req.file.mimetype || file.mimeType);  
      
      const { nextVersion } = await updateFileAfterEdit(file, buffer, req.file.size);
      const updatedShare = await Share.findOne({ id: share.id });

      await logShareEvent({
        share: updatedShare,
        category: 'edit',
        eventLabel: `Uploaded updated file (${nextVersion})`,
        actorUser: req.authUser,
        actorRole: 'Recipient',
        outcome: 'Success',
      });

      res.json({
        message: `File updated (${nextVersion}).`,
        share: serializeShare(updatedShare),
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'File update failed.' });
    }
  });

  // 16. Reshare file to another email (requires Reshare permission; enforces subset of permissions & expiry)
  app.post('/api/shares/:id/reshare', requireAuth, async (req, res) => {
    try {
      const parentShare = await Share.findOne({ id: req.params.id });
      if (!parentShare) return res.status(404).json({ error: 'Share not found.' });

      const access = await assertRecipientAccess(parentShare, req, 'reshare');
      if (!access.ok) return res.status(access.status).json({ error: access.error });

      const { recipientEmail, permissions: requestedPerms, durationHours = 24, expiresAt = null } = req.body || {};
      const cleanEmail = String(recipientEmail || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Enter a valid recipient email.' });
      }
      if (cleanEmail === req.authUser.email.toLowerCase() || cleanEmail === parentShare.senderEmail.toLowerCase()) {
        return res.status(400).json({ error: 'Cannot reshare back to yourself or the file owner.' });
      }

      // Recipient cannot grant permissions they do not hold
      const parentPerms = access.perms;
      const desired = normalizePermissions(requestedPerms, 'view_only');
      const finalPerms = {
        view: true,
        edit: parentPerms.edit && desired.edit,
        download: parentPerms.download && desired.download,
        reshare: parentPerms.reshare && desired.reshare,
      };

      // Child expiry cannot exceed parent share expiry
      let childExpiry = resolveExpiryDate({ expiresAt, durationHours });
      if (parentShare.expiresAt) {
        const parentExpMs = new Date(parentShare.expiresAt).getTime();
        if (!childExpiry || childExpiry.getTime() > parentExpMs) {
          childExpiry = new Date(parentExpMs);
        }
      }

      const tempPassword = generateTemporaryPassword();
      const passkeyData = hashSharePasskey(tempPassword);
      const registeredUser = await User.findOne({ email: cleanEmail, emailVerified: true }).lean();

      const childShare = await Share.create({
        id: `shr-${crypto.randomUUID().slice(0, 8)}`,
        fileMongoId: parentShare.fileMongoId,
        vaultFileId: parentShare.vaultFileId,
        fileName: parentShare.fileName,
        extension: parentShare.extension,
        mimeType: parentShare.mimeType,
        sizeBytes: parentShare.sizeBytes,
        sizeLabel: parentShare.sizeLabel,
        driveFileId: parentShare.driveFileId,
        integrityRoot: parentShare.integrityRoot,
        blockchainTxId: parentShare.blockchainTxId,
        senderId: req.authUser.id,
        senderName: req.authUser.fullName,
        senderEmail: req.authUser.email.toLowerCase(),
        recipientId: registeredUser?.id || '',
        recipientName: registeredUser?.fullName || cleanEmail.split('@')[0],
        recipientEmail: cleanEmail,
        recipientRegistered: Boolean(registeredUser),
        recipientFingerprint: registeredUser ? makeFingerprint(cleanEmail) : 'EXTERNAL-PENDING',
        channel: 'reshare',
        permission: finalPerms.edit || finalPerms.reshare ? 'custom' : finalPerms.download ? 'download_decrypt' : 'view_only',
        permissions: finalPerms,
        parentShareId: parentShare.id,
        resharedFromEmail: parentShare.senderEmail,
        status: 'active',
        keyStatus: 'wrapped',
        wrappedAesKeyPreview: `KEY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        receiptHash: `0x${crypto.createHash('sha256').update(`${parentShare.fileMongoId}:${cleanEmail}:${Date.now()}`).digest('hex').slice(0, 16)}`,
        passkeyRequired: true,
        sharePasskeySalt: passkeyData.salt,
        sharePasskeyHash: passkeyData.hash,
        expiresAt: childExpiry,
      });

      await logShareEvent({
        share: childShare,
        category: 'reshare',
        eventLabel: `Reshared to ${cleanEmail} (${summarizePermissions(finalPerms)})`,
        actorUser: req.authUser,
        actorRole: 'Recipient',
        outcome: 'Success',
      });

      const appUrl = resolveAppUrl(req);
      let emailWarning = '';
      if (sendEmail) {
        try {
          const openLink = `${appUrl}/?view=shared-with-me&shareId=${encodeURIComponent(childShare.id)}`;
          await sendEmail({
            to: cleanEmail,
            subject: `${req.authUser.fullName} shared "${parentShare.fileName}" with you on CryptoVault`,
            text: `${req.authUser.fullName} shared "${parentShare.fileName}" with you.\nPermissions: ${summarizePermissions(finalPerms)}\nTemporary Password: ${tempPassword}\nOpen: ${openLink}`,
            html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0E1117;color:#F3F4F6;border-radius:10px"><h3>File Shared With You</h3><p>${req.authUser.fullName} shared <strong>${parentShare.fileName}</strong> (${summarizePermissions(finalPerms)}).</p><p><strong>Temporary Password:</strong> <code>${tempPassword}</code></p><p><a href="${openLink}" style="display:inline-block;padding:10px 18px;background:#2563EB;color:#fff;text-decoration:none;border-radius:8px">Open Shared File</a></p></div>`,
          });
        } catch (mailErr) {
          emailWarning = mailErr.message;
        }
      }

      res.status(201).json({
        share: serializeShare(childShare),
        temporaryPassword: tempPassword,
        emailWarning,
        message: `Reshared with ${cleanEmail}.`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Reshare failed.' });
    }
  });

  // 17. Share audit history
  app.get('/api/shares/history', requireAuth, async (req, res) => {
    const email = req.authUser.email.toLowerCase();
    const events = await ShareEvent.find({
      $or: [{ actorEmail: email }, { senderEmail: email }, { recipientEmail: email }],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      events: events.map((ev) => ({
        id: ev.id,
        shareId: ev.shareId,
        category: ev.category,
        eventLabel: ev.eventLabel,
        timestamp: formatDisplayDateTime(ev.createdAt) + ' UTC',
        fileName: ev.fileName,
        driveFileId: ev.driveFileId,
        actorName: ev.actorName,
        actorRole: ev.actorRole,
        actorEmail: ev.actorEmail,
        outcome: ev.outcome,
        blockchainTxId: ev.blockchainTxId,
      })),
    });
  });
};