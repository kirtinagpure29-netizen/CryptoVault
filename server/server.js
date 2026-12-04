import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fileRoutes from './routes/fileRoutes.js';
import User from './models/User.js';
import Session from './models/Session.js';
import Activity from './models/Activity.js';

dotenv.config();

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) => ({
  salt,
  hash: crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha256').toString('hex'),
});

const verifyPassword = (password, salt, expectedHash) => {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const sha256Hex = (val) => crypto.createHash('sha256').update(val).digest('hex');

const safeEqualHex = (aHex, bHex) => {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const sanitizeUser = (u) => ({
  id: u.id,
  fullName: u.fullName,
  handle: u.handle,
  email: u.email,
  role: u.role,
  department: u.department,
  bio: u.bio,
  emailVerified: u.emailVerified,
  twoFactorEnabled: u.twoFactorEnabled,
  createdAt: u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
});

const recordActivity = async (user, event, category, outcome, req) => {
  await Activity.create({
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    userId: user.id,
    userEmail: user.email,
    event,
    category,
    outcome,
    ipAddress: req.socket.remoteAddress || '127.0.0.1',
    location: 'Verified Endpoint',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
  });
};

const issueSession = async (user, req) => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  await Session.create({
    id: `sess-${crypto.randomUUID().slice(0, 8)}`,
    tokenHash,
    userId: user.id,
    userEmail: user.email,
    device: 'Browser Session',
    location: 'Localhost',
    ipAddress: req.socket.remoteAddress || '127.0.0.1',
    lastActive: 'Active now',
  });
  return rawToken;
};

const issueOtpForUser = async (user) => {
  const code = String(crypto.randomInt(100000, 1000000));
  user.otpCodeHash = sha256Hex(code);
  user.otpExpiresAt = Date.now() + 600000;
  await user.save();
  return code;
};

const requireAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const rawToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!rawToken) return res.status(401).json({ error: 'Authentication required.' });

    const session = await Session.findOne({ tokenHash: sha256Hex(rawToken) });
    const user = session ? await User.findOne({ id: session.userId }) : null;
    if (!session || !user) return res.status(401).json({ error: 'Authentication required.' });

    req.authUser = user;
    req.authSession = session;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication required.' });
  }
};

app.use('/api/files', requireAuth, fileRoutes);

app.get('/api/auth/status', async (_req, res) => {
  const count = await User.countDocuments();
  res.json({ hasUsers: count > 0 });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, email, password } = req.body || {};
    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (cleanName.length < 2) return res.status(400).json({ error: 'Full name is required.' });
    if (!cleanEmail.includes('@')) return res.status(400).json({ error: 'Valid email is required.' });
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) return res.status(409).json({ error: 'Email already registered.' });

    const totalUsers = await User.countDocuments();
    const { salt, hash } = hashPassword(password);

    const newUser = await User.create({
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      fullName: cleanName,
      handle: cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'cryptouser',
      email: cleanEmail,
      role: totalUsers === 0 ? 'Team Leader' : 'Member',
      department: 'Authentication & Platform',
      bio: 'CryptoVault workspace member.',
      passwordSalt: salt,
      passwordHash: hash,
      emailVerified: false,
      twoFactorEnabled: true,
      settings: {
        twoFactorEnabled: true,
        loginAlerts: true,
        weeklySecurityDigest: true,
        sessionTimeoutMinutes: '30',
      },
    });

    const previewOtp = await issueOtpForUser(newUser);
    await recordActivity(newUser, 'Account registered with PBKDF2-SHA256', 'Authentication', 'Success', req);
    res.status(201).json({ email: cleanEmail, previewOtp });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

app.post('/api/auth/verify-email', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const user = await User.findOne({ email: cleanEmail });

    if (!user || !user.otpCodeHash || !user.otpExpiresAt || Date.now() > user.otpExpiresAt) {
      return res.status(400).json({ error: 'Verification code expired or invalid.' });
    }
    if (!/^\d{6}$/.test(code) || !safeEqualHex(sha256Hex(code), user.otpCodeHash)) {
      return res.status(400).json({ error: 'Invalid 6-digit verification code.' });
    }

    user.otpCodeHash = null;
    user.otpExpiresAt = null;
    user.emailVerified = true;
    await user.save();

    const token = await issueSession(user, req);
    await recordActivity(user, 'Email verified via OTP', 'Authentication', 'Success', req);
    res.json({ token, user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Verification failed.' });
  }
});

app.post('/api/auth/resend-otp', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = await User.findOne({ email: cleanEmail });
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  const previewOtp = await issueOtpForUser(user);
  res.json({ previewOtp });
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const user = await User.findOne({ email: cleanEmail });

    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.emailVerified) {
      const previewOtp = await issueOtpForUser(user);
      return res.status(403).json({
        error: 'Email verification required.',
        requiresVerification: true,
        email: cleanEmail,
        previewOtp,
      });
    }

    const token = await issueSession(user, req);
    await recordActivity(user, 'Signed in to CryptoVault', 'Authentication', 'Success', req);
    res.json({ token, user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Login failed.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = await User.findOne({ email: cleanEmail });
  let previewResetToken;
  if (user) {
    const raw = crypto.randomBytes(24).toString('hex');
    user.resetTokenHash = sha256Hex(raw);
    user.resetTokenExpiresAt = Date.now() + 900000;
    await user.save();
    previewResetToken = raw;
  }
  res.json({ message: 'Recovery token issued.', previewResetToken });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { token, newPassword } = req.body || {};
  const cleanToken = String(token || '').trim();
  const user = cleanToken
    ? await User.findOne({
        resetTokenHash: sha256Hex(cleanToken),
        resetTokenExpiresAt: { $gt: Date.now() },
      })
    : null;

  if (!user) return res.status(400).json({ error: 'Invalid or expired token.' });
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  await user.save();

  await recordActivity(user, 'Completed password reset', 'Security', 'Success', req);
  res.json({ message: 'Password updated.' });
});

app.post('/api/auth/logout', requireAuth, async (req, res) => {
  await Session.deleteOne({ tokenHash: req.authSession.tokenHash });
  res.json({ message: 'Signed out.' });
});

app.get('/api/dashboard', requireAuth, async (req, res) => {
  const user = req.authUser;
  const sessionsRaw = await Session.find({ userId: user.id }).sort({ createdAt: -1 }).lean();
  const sessions = sessionsRaw.map((s) => ({
    ...s,
    current: s.id === req.authSession.id,
  }));
  const activities = await Activity.find({ userId: user.id })
    .sort({ createdAt: -1 })
    .limit(25)
    .lean();

  res.json({
    user: sanitizeUser(user),
    sessions,
    activities,
    settings: user.settings,
  });
});

app.put('/api/profile', requireAuth, async (req, res) => {
  const user = req.authUser;
  const { fullName, handle, department, bio } = req.body || {};
  if (typeof fullName === 'string' && fullName.trim()) user.fullName = fullName.trim();
  if (typeof handle === 'string' && handle.trim()) user.handle = handle.trim().replace(/^@/, '');
  if (typeof department === 'string') user.department = department.trim();
  if (typeof bio === 'string') user.bio = bio.trim();
  await user.save();

  await recordActivity(user, 'Updated user profile', 'Profile', 'Success', req);
  res.json({ user: sanitizeUser(user) });
});

app.delete('/api/sessions/:id', requireAuth, async (req, res) => {
  const deleted = await Session.findOneAndDelete({
    id: req.params.id,
    userId: req.authUser.id,
  });
  if (!deleted) return res.status(404).json({ error: 'Session not found.' });
  res.json({ message: 'Session revoked.' });
});

app.put('/api/settings', requireAuth, async (req, res) => {
  const user = req.authUser;
  const { twoFactorEnabled, loginAlerts, weeklySecurityDigest, sessionTimeoutMinutes } = req.body || {};
  if (typeof twoFactorEnabled === 'boolean') {
    user.settings.twoFactorEnabled = twoFactorEnabled;
    user.twoFactorEnabled = twoFactorEnabled;
  }
  if (typeof loginAlerts === 'boolean') user.settings.loginAlerts = loginAlerts;
  if (typeof weeklySecurityDigest === 'boolean') user.settings.weeklySecurityDigest = weeklySecurityDigest;
  if (typeof sessionTimeoutMinutes === 'string') user.settings.sessionTimeoutMinutes = sessionTimeoutMinutes;
  user.markModified('settings');
  await user.save();

  res.json({ settings: user.settings, user: sanitizeUser(user) });
});

app.put('/api/settings/password', requireAuth, async (req, res) => {
  const user = req.authUser;
  const { currentPassword, newPassword } = req.body || {};
  if (!verifyPassword(String(currentPassword || ''), user.passwordSalt, user.passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  await user.save();

  await recordActivity(user, 'Changed account password', 'Security', 'Success', req);
  res.json({ message: 'Password updated.' });
});

app.delete('/api/account', requireAuth, async (req, res) => {
  await User.deleteOne({ id: req.authUser.id });
  await Session.deleteMany({ userId: req.authUser.id });
  await Activity.deleteMany({ userId: req.authUser.id });
  res.json({ message: 'Account deleted.' });
});

const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is missing from .env');
    }
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected successfully!');
    app.listen(PORT, () => {
      console.log(`CryptoVault server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
};

startServer();