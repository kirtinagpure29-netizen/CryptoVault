import mongoose from 'mongoose';

const encryptedBlobSchema = new mongoose.Schema(
  {
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    ciphertext: { type: String, required: true },
  },
  { _id: false }
);

const passkeyVaultEntrySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    fileId: { type: String, default: '' },
    fileName: { type: String, default: '', trim: true, maxlength: 180 },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['File Passkey', 'Shared Passkey', 'Recovery Key', 'Other'],
      default: 'File Passkey',
    },
    encryptedSecret: { type: encryptedBlobSchema, required: true },
    encryptedNotes: { type: encryptedBlobSchema, default: null },
  },
  { timestamps: true }
);

const passkeyVaultOtpSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

passkeyVaultOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasskeyVaultEntry =
  mongoose.models.PasskeyVaultEntry ||
  mongoose.model('PasskeyVaultEntry', passkeyVaultEntrySchema);

export const PasskeyVaultOtp =
  mongoose.models.PasskeyVaultOtp ||
  mongoose.model('PasskeyVaultOtp', passkeyVaultOtpSchema);
