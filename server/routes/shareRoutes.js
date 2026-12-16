import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import File from '../models/File.js';
import { User } from '../models/User.js';
import { Share, ShareEvent } from '../models/Share.js';

const uploadDir = path.resolve('uploads');
const UNLOCK_SECRET =
  process.env.SHARE_UNLOCK_SECRET || process.env.JWT_SECRET || 'cryptovault-share-unlock-key';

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

const assertRecipientAccess = async (share, req) => {
  const userEmail = req.authUser.email.toLowerCase();
  const isRecipient =
    share.recipientId === req.authUser.id || share.recipientEmail.toLowerCase() === userEmail;
  if (!isRecipient) {
    return { ok: false, status: 403, error: 'You do not have access to this shared file.' };
  }

  const effectiveStatus = computeEffectiveStatus(share);
  if (effectiveStatus === 'revoked') {
    await logShareEvent({
      share,
      category: 'denied',
      eventLabel: 'Blocked access on revoked grant',
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Revoked',
    });
    return {
      ok: false,
      status: 403,
      error: 'Access revoked by sender. Even with the passkey, this file can no longer be opened.',
    };
  }
  if (effectiveStatus === 'expired') {
    await logShareEvent({
      share,
      category: 'denied',
      eventLabel: 'Blocked access on expired grant',
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Blocked',
    });
    return {
      ok: false,
      status: 403,
      error: 'Access duration expired or download limit reached. Request a fresh grant from the sender.',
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
          eventLabel: 'Incorrect Share Passkey attempt blocked',
          actorUser: req.authUser,
          actorRole: 'Recipient',
          outcome: 'Blocked',
        });
        return { ok: false, status: 401, error: 'Incorrect Share Passkey. Access denied.' };
      }
      return {
        ok: false,
        status: 401,
        error: 'Share Passkey required to unlock this file.',
      };
    }
  }

  return { ok: true };
};

export const registerShareRoutes = (app, requireAuth, sendEmail, recordActivity) => {
  // 1. Context: files owned by user, registered recipients, recent direct shares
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
          department: u.department || 'CryptoVault Member',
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
        permission = 'download_decrypt',
        expiresAt = null,
        durationHours = null,
        sharePasskey = '',
        note = '',
        maxDownloads = null,
        requireChainVerification = true,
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
        return res.status(400).json({ error: 'Cannot create a share grant to your own account.' });
      }

      const cleanPasskey = String(sharePasskey || '').trim();
      if (cleanPasskey && cleanPasskey.length < 4) {
        return res.status(400).json({ error: 'Share Passkey must be at least 4 characters.' });
      }

      const expiryDate = resolveExpiryDate({ expiresAt, durationHours });
      if (permission === 'time_limited' && !expiryDate) {
        return res.status(400).json({ error: 'Please choose an access duration or expiry date.' });
      }

      const passkeyData = cleanPasskey ? hashSharePasskey(cleanPasskey) : { salt: '', hash: '' };
      const wrappedPreview = `AES256-${crypto.randomBytes(4).toString('hex').toUpperCase()}...${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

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
        permission,
        status: 'active',
        keyStatus: 'wrapped',
        wrappedAesKeyPreview: wrappedPreview,
        receiptHash: `0x${crypto.createHash('sha256').update(`${file._id}:${recipient.email}:${Date.now()}`).digest('hex').slice(0, 16)}`,
        passkeyRequired: Boolean(cleanPasskey),
        sharePasskeySalt: passkeyData.salt,
        sharePasskeyHash: passkeyData.hash,
        expiresAt: expiryDate,
        maxDownloads: maxDownloads ? Number(maxDownloads) : null,
        requireChainVerification: Boolean(requireChainVerification),
        note: String(note || '').trim(),
      });

      await logShareEvent({
        share: grant,
        category: 'grant',
        eventLabel: `Shared with ${recipient.email}${cleanPasskey ? ' (Passkey Protected)' : ''}`,
        actorUser: req.authUser,
        actorRole: 'Owner',
        outcome: 'Success',
      });
      recordActivity(req.authUser.id, `Shared ${file.originalName} with ${recipient.email}`, 'Security', 'Success', req);

      res.status(201).json({
        grant: serializeShare(grant),
        message: `Shared ${file.originalName} with ${recipient.fullName}.`,
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Could not create share grant.' });
    }
  });

  // 4. Share via Email (with optional separate passkey - NEVER sent in email body)
  app.post('/api/shares/email', requireAuth, async (req, res) => {
    try {
      const {
        fileMongoId,
        emails = [],
        permission = 'download_decrypt',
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

      const cleanPasskey = String(sharePasskey || '').trim();
      if (cleanPasskey && cleanPasskey.length < 4) {
        return res.status(400).json({ error: 'Share Passkey must be at least 4 characters.' });
      }

      const expiryDate = resolveExpiryDate({ expiresAt, durationHours });
      if (permission === 'time_limited' && !expiryDate) {
        return res.status(400).json({ error: 'Please choose an access duration or expiry date.' });
      }

      const appUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      const createdShares = [];
      let emailWarning = '';

      for (const rawEmail of emails) {
        const cleanEmail = String(rawEmail || '').trim().toLowerCase();
        if (!cleanEmail || cleanEmail === req.authUser.email.toLowerCase()) continue;

        const registeredUser = await User.findOne({ email: cleanEmail, emailVerified: true }).lean();
        const passkeyData = cleanPasskey ? hashSharePasskey(cleanPasskey) : { salt: '', hash: '' };
        const wrappedPreview = `AES256-${crypto.randomBytes(4).toString('hex').toUpperCase()}...${crypto
          .randomBytes(3)
          .toString('hex')
          .toUpperCase()}`;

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
          permission,
          status: 'active',
          keyStatus: 'wrapped',
          wrappedAesKeyPreview: wrappedPreview,
          receiptHash: `0x${crypto.createHash('sha256').update(`${file._id}:${cleanEmail}:${Date.now()}`).digest('hex').slice(0, 16)}`,
          passkeyRequired: Boolean(cleanPasskey),
          sharePasskeySalt: passkeyData.salt,
          sharePasskeyHash: passkeyData.hash,
          expiresAt: expiryDate,
          note: String(message || '').trim(),
          includeBlockchainReceipt: Boolean(includeBlockchainReceipt),
        });

        createdShares.push(serializeShare(shareDoc));

        await logShareEvent({
          share: shareDoc,
          category: 'email',
          eventLabel: `Sent encrypted share invite to ${cleanEmail}${cleanPasskey ? ' (Passkey Protected)' : ''}`,
          actorUser: req.authUser,
          actorRole: 'Owner',
          outcome: 'Success',
        });

        try {
          const expiryText = expiryDate ? `Valid until: ${formatDisplayDateTime(expiryDate)} UTC` : 'Valid until revoked by sender';
          const passkeyNotice = cleanPasskey
            ? 'Security Notice: This file is protected by a separate Share Passkey. Ask the sender privately for the passkey (it is never sent over email).'
            : 'Open CryptoVault -> Shared with Me to inspect and verify this file.';

          await sendEmail({
            to: cleanEmail,
            subject: `${req.authUser.fullName} shared "${file.originalName}" with you on CryptoVault`,
            text: `${req.authUser.fullName} (${req.authUser.email}) shared an encrypted file with you.\n\nFile: ${file.originalName}\nPermission: ${permission}\n${expiryText}\n${passkeyNotice}\n\nOpen Vault: ${appUrl}/?view=shared-with-me`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #0E1117; color: #F3F4F6; border-radius: 12px;">
                <h2 style="margin: 0 0 8px; color: #FFFFFF;">Encrypted File Shared With You</h2>
                <p style="color: #9CA3AF; font-size: 14px;">${req.authUser.fullName} (${req.authUser.email}) granted you access to a file on CryptoVault.</p>
                <div style="margin: 16px 0; padding: 14px; background: #131720; border: 1px solid #262C3A; border-radius: 8px;">
                  <p style="margin: 4px 0;"><strong>File:</strong> ${file.originalName}</p>
                  <p style="margin: 4px 0;"><strong>Permission:</strong> ${permission}</p>
                  <p style="margin: 4px 0;"><strong>Access Duration:</strong> ${expiryText}</p>
                  ${includeBlockchainReceipt ? `<p style="margin: 4px 0;"><strong>SHA-256 Anchor:</strong> <code>${file.integrityRoot}</code></p>` : ''}
                </div>
                ${message ? `<p style="font-size: 13px; color: #D1D5DB; font-style: italic;">"${String(message).replace(/</g, '&lt;')}"</p>` : ''}
                <p style="font-size: 13px; color: #93C5FD;">${passkeyNotice}</p>
                <a href="${appUrl}/?view=shared-with-me" style="display: inline-block; margin-top: 12px; padding: 10px 18px; background: #2563EB; color: #FFFFFF; text-decoration: none; border-radius: 8px; font-weight: 600;">Open Shared With Me</a>
              </div>
            `,
          });
        } catch (mailErr) {
          emailWarning = `Share saved in CryptoVault, but email dispatch warning: ${mailErr.message}`;
        }
      }

      if (createdShares.length === 0) {
        return res.status(400).json({ error: 'Add at least one valid recipient email other than your own.' });
      }

      recordActivity(req.authUser.id, `Dispatched email share for ${file.originalName}`, 'Security', 'Success', req);
      res.status(201).json({
        shares: createdShares,
        emailWarning,
        message: `Created ${createdShares.length} share grant(s).`,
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

  // 6. List shares received by current user
  app.get('/api/shares/with-me', requireAuth, async (req, res) => {
    const email = req.authUser.email.toLowerCase();
    const docs = await Share.find({
      $or: [{ recipientId: req.authUser.id }, { recipientEmail: email }],
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ shares: docs.map(serializeShare) });
  });

  // 7. Update share permissions / expiry / passkey
  app.patch('/api/shares/:id/permissions', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id, senderId: req.authUser.id });
    if (!share) return res.status(404).json({ error: 'Share grant not found.' });
    if (share.status === 'revoked') {
      return res.status(400).json({ error: 'Revoked grants cannot be modified.' });
    }

    const { permission, expiresAt, durationHours, maxDownloads, requireChainVerification, sharePasskey } = req.body || {};
    if (permission) share.permission = permission;
    if (durationHours !== undefined || expiresAt !== undefined) {
      share.expiresAt = resolveExpiryDate({ expiresAt, durationHours });
    }
    if (maxDownloads !== undefined) {
      share.maxDownloads = maxDownloads ? Number(maxDownloads) : null;
    }
    if (typeof requireChainVerification === 'boolean') {
      share.requireChainVerification = requireChainVerification;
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
      eventLabel: `Updated permissions (${share.permission})`,
      actorUser: req.authUser,
      actorRole: 'Owner',
      outcome: 'Success',
    });

    res.json({ share: serializeShare(share) });
  });

  // 8. Revoke single share
  app.post('/api/shares/:id/revoke', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id, senderId: req.authUser.id });
    if (!share) return res.status(404).json({ error: 'Share grant not found.' });

    const reason = String(req.body?.reason || 'Revoked by file owner').trim();
    share.status = 'revoked';
    share.keyStatus = 'revoked';
    share.wrappedAesKeyPreview = 'REVOKED — KEY INVALIDATED';
    share.sharePasskeyHash = '';
    share.sharePasskeySalt = '';
    share.revocationReason = reason;
    share.revokedAt = new Date();
    await share.save();

    await logShareEvent({
      share,
      category: 'revoke',
      eventLabel: `Revoked access for ${share.recipientEmail}: ${reason}`,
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
    const reason = String(req.body?.reason || 'Bulk access revocation').trim();
    if (ids.length === 0) return res.status(400).json({ error: 'No share IDs provided.' });

    const targets = await Share.find({ id: { $in: ids }, senderId: req.authUser.id });
    for (const share of targets) {
      share.status = 'revoked';
      share.keyStatus = 'revoked';
      share.wrappedAesKeyPreview = 'REVOKED — KEY INVALIDATED';
      share.sharePasskeyHash = '';
      share.sharePasskeySalt = '';
      share.revocationReason = reason;
      share.revokedAt = new Date();
      await share.save();

      await logShareEvent({
        share,
        category: 'revoke',
        eventLabel: `Bulk revoked access for ${share.recipientEmail}`,
        actorUser: req.authUser,
        actorRole: 'Owner',
        outcome: 'Revoked',
      });
    }

    res.json({ revokedCount: targets.length });
  });

  // 10. Verify integrity on server file
  app.post('/api/shares/:id/verify', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share grant not found.' });

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'Underlying file no longer exists.' });

    const filePath = path.join(uploadDir, file.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Stored file payload missing on server.' });
    }

    const buffer = fs.readFileSync(filePath);
    const fullSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const shortRoot = `0x${fullSha256.slice(0, 8)}...${fullSha256.slice(-6)}`;
    const verified = shortRoot === file.integrityRoot;

    share.chainVerified = verified;
    await share.save();

    await logShareEvent({
      share,
      category: 'verify',
      eventLabel: verified ? 'SHA-256 integrity verified' : 'Integrity mismatch detected',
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

  // 11. Unlock / unwrap shared file using Separate Share Passkey
  app.post('/api/shares/:id/unwrap', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share grant not found.' });

    const access = await assertRecipientAccess(share, req);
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
      eventLabel: `Unlocked shared file${share.passkeyRequired ? ' with Share Passkey' : ''}`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });

    res.json({
      unlockToken,
      previewText: `Access verified (${share.openCount} open${share.openCount === 1 ? '' : 's'}). ${
        share.permission === 'view_verify'
          ? 'Read-only preview enabled.'
          : 'Preview and decrypted download enabled.'
      }`,
      share: serializeShare(share),
    });
  });

  // 12. Real in-vault preview stream (honors revocation, expiry & passkey)
  app.get('/api/shares/:id/preview', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share grant not found.' });

    const access = await assertRecipientAccess(share, req);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    const filePath = path.join(uploadDir, file.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Stored file missing on server.' });
    }

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.originalName)}"`);
    fs.createReadStream(filePath).pipe(res);
  });

  // 13. Download decrypted shared file (blocked for view_verify, revoked, expired, wrong passkey)
  app.get('/api/shares/:id/download', requireAuth, async (req, res) => {
    const share = await Share.findOne({ id: req.params.id });
    if (!share) return res.status(404).json({ error: 'Share grant not found.' });

    if (share.permission === 'view_verify') {
      await logShareEvent({
        share,
        category: 'denied',
        eventLabel: 'Download blocked by View-Only policy',
        actorUser: req.authUser,
        actorRole: 'Recipient',
        outcome: 'Blocked',
      });
      return res.status(403).json({ error: 'Download is disabled by sender policy (Verify & Read-Only).' });
    }

    const access = await assertRecipientAccess(share, req);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const file = await File.findOne({ _id: share.fileMongoId }).lean();
    if (!file) return res.status(404).json({ error: 'File no longer exists.' });

    const filePath = path.join(uploadDir, file.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Stored file missing on server.' });
    }

    share.downloadsCount = (share.downloadsCount || 0) + 1;
    await share.save();

    await logShareEvent({
      share,
      category: 'download',
      eventLabel: `Downloaded shared file (${share.downloadsCount} total)`,
      actorUser: req.authUser,
      actorRole: 'Recipient',
      outcome: 'Success',
    });

    res.download(filePath, file.originalName);
  });

  // 14. Share audit history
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