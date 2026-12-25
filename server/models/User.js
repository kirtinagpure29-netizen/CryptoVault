import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true },
  handle: { type: String, required: true, lowercase: true, trim: true, index: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  role: { type: String, default: 'User' },
  department: { type: String, default: 'Authentication & Platform' },
  bio: { type: String, default: 'CryptoVault workspace member.' },
  passwordSalt: { type: String, required: true },
  passwordHash: { type: String, required: true },
  emailVerified: { type: Boolean, default: false },
  twoFactorEnabled: { type: Boolean, default: true },
  createdAt: { type: String, required: true },
  settings: {
    twoFactorEnabled: { type: Boolean, default: true },
    loginAlerts: { type: Boolean, default: true },
    weeklySecurityDigest: { type: Boolean, default: true },
    sessionTimeoutMinutes: { type: String, default: '30' },
  },
  googleDriveConnected: {
      type: Boolean,
      default: false,
    },
    googleDriveEmail: {
      type: String,
      default: '',
    },
    googleDriveTokens: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
});

const sessionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  tokenHash: { type: String, required: true, unique: true, index: true },
  userId: { type: String, required: true, index: true },
  device: { type: String, default: 'Browser Session' },
  location: { type: String, default: 'Localhost' },
  ipAddress: { type: String, default: '127.0.0.1' },
  lastActive: { type: String, default: 'Active now' },
});

const activitySchema = new mongoose.Schema({
  id: { type: String, required: true },
  userId: { type: String, required: true, index: true },
  event: { type: String, required: true },
  category: { type: String, required: true },
  outcome: { type: String, required: true },
  ipAddress: { type: String, default: '127.0.0.1' },
  location: { type: String, default: 'Verified Endpoint' },
  timestamp: { type: String, required: true },
});

const pendingOtpSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Number, required: true },
});

const resetTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, index: true },
  email: { type: String, required: true, lowercase: true },
  expiresAt: { type: Number, required: true },
});

export const User = mongoose.model('User', userSchema);
export const Session = mongoose.model('Session', sessionSchema);
export const Activity = mongoose.model('Activity', activitySchema);
export const PendingOtp = mongoose.model('PendingOtp', pendingOtpSchema);
export const ResetToken = mongoose.model('ResetToken', resetTokenSchema);