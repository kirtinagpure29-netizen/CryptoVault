import mongoose from 'mongoose';

const shareSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    fileMongoId: {
      type: String,
      required: true,
      index: true,
    },
    vaultFileId: {
      type: String,
      required: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    extension: {
      type: String,
      default: 'FILE',
    },
    mimeType: {
      type: String,
      default: 'application/octet-stream',
    },
    sizeBytes: {
      type: Number,
      default: 0,
    },
    sizeLabel: {
      type: String,
      default: '0 KB',
    },
    driveFileId: {
      type: String,
      default: 'local_vault',
    },
    integrityRoot: {
      type: String,
      default: '0xpending',
    },
    blockchainTxId: {
      type: String,
      default: '0xpending',
    },
    senderId: {
      type: String,
      required: true,
      index: true,
    },
    senderName: {
      type: String,
      required: true,
    },
    senderEmail: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    recipientId: {
      type: String,
      default: '',
      index: true,
    },
    recipientName: {
      type: String,
      required: true,
    },
    recipientHandle: {
      type: String,
      default: '',
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    recipientRegistered: {
      type: Boolean,
      default: true,
    },
    recipientFingerprint: {
      type: String,
      default: 'EXTERNAL-PENDING',
    },
    channel: {
      type: String,
      enum: ['direct', 'email', 'reshare'],
      default: 'direct',
    },
    permission: {
      type: String,
      enum: ['view_only', 'download_decrypt', 'view_verify', 'time_limited', 'custom'],
      default: 'view_only',
    },
    permissions: {
      view: { type: Boolean, default: true },
      edit: { type: Boolean, default: false },
      download: { type: Boolean, default: false },
      reshare: { type: Boolean, default: false },
    },
    parentShareId: {
      type: String,
      default: '',
    },
    resharedFromEmail: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
      index: true,
    },
    keyStatus: {
      type: String,
      enum: ['wrapped', 'unwrapped', 'revoked', 'expired'],
      default: 'wrapped',
    },
    wrappedAesKeyPreview: {
      type: String,
      required: true,
    },
    receiptHash: {
      type: String,
      required: true,
    },
    passkeyRequired: {
      type: Boolean,
      default: false,
    },
    sharePasskeySalt: {
      type: String,
      default: '',
    },
    sharePasskeyHash: {
      type: String,
      default: '',
    },
    failedPasskeyAttempts: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    maxDownloads: {
      type: Number,
      default: null,
    },
    downloadsCount: {
      type: Number,
      default: 0,
    },
    openCount: {
      type: Number,
      default: 0,
    },
    lastOpenedAt: {
      type: Date,
      default: null,
    },
    requireChainVerification: {
      type: Boolean,
      default: true,
    },
    chainVerified: {
      type: Boolean,
      default: false,
    },
    note: {
      type: String,
      default: '',
    },
    includeBlockchainReceipt: {
      type: Boolean,
      default: true,
    },
    revocationReason: {
      type: String,
      default: '',
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const shareEventSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    shareId: {
      type: String,
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: [
        'grant',
        'email',
        'unwrap',
        'download',
        'edit',
        'reshare',
        'verify',
        'revoke',
        'policy',
        'denied',
      ],
      default: 'grant',
    },
    eventLabel: {
      type: String,
      required: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    driveFileId: {
      type: String,
      default: 'local_vault',
    },
    actorName: {
      type: String,
      required: true,
    },
    actorRole: {
      type: String,
      default: 'Owner',
    },
    actorEmail: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    senderEmail: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    outcome: {
      type: String,
      enum: ['Success', 'Blocked', 'Revoked'],
      default: 'Success',
    },
    blockchainTxId: {
      type: String,
      default: '0xpending',
    },
  },
  { timestamps: true }
);

export const Share = mongoose.models.Share || mongoose.model('Share', shareSchema);
export const ShareEvent = mongoose.models.ShareEvent || mongoose.model('ShareEvent', shareEventSchema);

