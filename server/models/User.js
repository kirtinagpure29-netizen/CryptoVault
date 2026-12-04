import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    handle: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    role: { type: String, default: 'Member' },
    department: { type: String, default: 'Authentication & Platform' },
    bio: { type: String, default: 'CryptoVault workspace member.' },
    passwordSalt: { type: String, required: true },
    passwordHash: { type: String, required: true },
    emailVerified: { type: Boolean, default: false },
    twoFactorEnabled: { type: Boolean, default: true },
    otpCodeHash: { type: String, default: null },
    otpExpiresAt: { type: Number, default: null },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Number, default: null },
    settings: {
      twoFactorEnabled: { type: Boolean, default: true },
      loginAlerts: { type: Boolean, default: true },
      weeklySecurityDigest: { type: Boolean, default: true },
      sessionTimeoutMinutes: { type: String, default: '30' },
    },
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);
export default User;