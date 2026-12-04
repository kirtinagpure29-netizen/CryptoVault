import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fileRoutes from './routes/fileRoutes.js';
import { registerMember4Routes } from './member4.js';

dotenv.config();

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.json({ limit: '15mb' }));

const usersByEmail = new Map();
const usersById = new Map();
const sessionsByTokenHash = new Map();
const activitiesByUserId = new Map();
const pendingOtpsByEmail = new Map();
const resetTokensByHash = new Map();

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
  id: u.id, fullName: u.fullName, handle: u.handle, email: u.email,
  role: u.role, department: u.department, bio: u.bio,
  emailVerified: u.emailVerified, twoFactorEnabled: u.twoFactorEnabled, createdAt: u.createdAt,
});

const recordActivity = (userId, event, category, outcome, req) => {
  const list = activitiesByUserId.get(userId) || [];
  list.unshift({
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    userId, event, category, outcome,
    ipAddress: req.socket.remoteAddress || '127.0.0.1',
    location: 'Verified Endpoint',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
  });
  activitiesByUserId.set(userId, list.slice(0, 25));
};

const issueSession = (user, req) => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  sessionsByTokenHash.set(tokenHash, {
    id: `sess-${crypto.randomUUID().slice(0, 8)}`,
    tokenHash, userId: user.id,
    device: 'Browser Session',
    location: 'Localhost',
    ipAddress: req.socket.remoteAddress || '127.0.0.1',
    lastActive: 'Active now',
  });
  return rawToken;
};

const issueOtp = (email) => {
  const code = String(crypto.randomInt(100000, 1000000));
  pendingOtpsByEmail.set(email, { codeHash: sha256Hex(code), expiresAt: Date.now() + 600000 });
  return code;
};

const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const rawToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const session = rawToken ? sessionsByTokenHash.get(sha256Hex(rawToken)) : null;
  const user = session ? usersById.get(session.userId) : null;
  if (!session || !user) return res.status(401).json({ error: 'Authentication required.' });
  req.authUser = user;
  req.authSession = session;
  next();
};

app.use('/api/files', requireAuth, fileRoutes);
app.get('/api/auth/status', (_req, res) => res.json({ hasUsers: usersByEmail.size > 0 }));

app.post('/api/auth/register', (req, res) => {
  const { fullName, email, password } = req.body || {};
  const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (cleanName.length < 2) return res.status(400).json({ error: 'Full name is required.' });
  if (!cleanEmail.includes('@')) return res.status(400).json({ error: 'Valid email is required.' });
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  if (usersByEmail.has(cleanEmail)) return res.status(409).json({ error: 'Email already registered.' });

  const { salt, hash } = hashPassword(password);
  const newUser = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    fullName: cleanName,
    handle: cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'cryptouser',
    email: cleanEmail,
    role: usersByEmail.size === 0 ? 'Admin' : 'User',
    department: 'Authentication & Platform',
    bio: 'CryptoVault workspace member.',
    passwordSalt: salt, passwordHash: hash,
    emailVerified: false, twoFactorEnabled: true,
    createdAt: new Date().toISOString().slice(0, 10),
    settings: { twoFactorEnabled: true, loginAlerts: true, weeklySecurityDigest: true, sessionTimeoutMinutes: '30' },
  };
  usersByEmail.set(cleanEmail, newUser);
  usersById.set(newUser.id, newUser);
  recordActivity(newUser.id, 'Account registered with PBKDF2-SHA256', 'Authentication', 'Success', req);
  res.status(201).json({ email: cleanEmail, previewOtp: issueOtp(cleanEmail) });
});

app.post('/api/auth/verify-email', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const user = usersByEmail.get(cleanEmail);
  const pending = pendingOtpsByEmail.get(cleanEmail);
  if (!user || !pending || Date.now() > pending.expiresAt) {
    return res.status(400).json({ error: 'Verification code expired or invalid.' });
  }
  if (!/^\d{6}$/.test(code) || !safeEqualHex(sha256Hex(code), pending.codeHash)) {
    return res.status(400).json({ error: 'Invalid 6-digit verification code.' });
  }
  pendingOtpsByEmail.delete(cleanEmail);
  user.emailVerified = true;
  const token = issueSession(user, req);
  recordActivity(user.id, 'Email verified via OTP', 'Authentication', 'Success', req);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/resend-otp', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!usersByEmail.has(cleanEmail)) return res.status(404).json({ error: 'Account not found.' });
  res.json({ previewOtp: issueOtp(cleanEmail) });
});

app.post('/api/auth/login', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = usersByEmail.get(cleanEmail);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.emailVerified) {
    return res.status(403).json({
      error: 'Email verification required.',
      requiresVerification: true, email: cleanEmail, previewOtp: issueOtp(cleanEmail),
    });
  }
  const token = issueSession(user, req);
  recordActivity(user.id, 'Signed in to CryptoVault', 'Authentication', 'Success', req);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = usersByEmail.get(cleanEmail);
  let previewResetToken;
  if (user) {
    const raw = crypto.randomBytes(24).toString('hex');
    resetTokensByHash.set(sha256Hex(raw), { email: cleanEmail, expiresAt: Date.now() + 900000 });
    previewResetToken = raw;
  }
  res.json({ message: 'Recovery token issued.', previewResetToken });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { token, newPassword } = req.body || {};
  const record = token ? resetTokensByHash.get(sha256Hex(String(token).trim())) : null;
  if (!record || Date.now() > record.expiresAt) return res.status(400).json({ error: 'Invalid or expired token.' });
  const user = usersByEmail.get(record.email);
  if (!user || typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  resetTokensByHash.delete(sha256Hex(String(token).trim()));
  recordActivity(user.id, 'Completed password reset', 'Security', 'Success', req);
  res.json({ message: 'Password updated.' });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  sessionsByTokenHash.delete(req.authSession.tokenHash);
  res.json({ message: 'Signed out.' });
});

app.get('/api/dashboard', requireAuth, (req, res) => {
  const user = req.authUser;
  const sessions = Array.from(sessionsByTokenHash.values())
    .filter((s) => s.userId === user.id)
    .map((s) => ({ ...s, current: s.id === req.authSession.id }));
  res.json({
    user: sanitizeUser(user),
    sessions,
    activities: activitiesByUserId.get(user.id) || [],
    settings: user.settings,
  });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const user = req.authUser;
  const { fullName, handle, department, bio } = req.body || {};
  if (typeof fullName === 'string' && fullName.trim()) user.fullName = fullName.trim();
  if (typeof handle === 'string' && handle.trim()) user.handle = handle.trim().replace(/^@/, '');
  if (typeof department === 'string') user.department = department.trim();
  if (typeof bio === 'string') user.bio = bio.trim();
  recordActivity(user.id, 'Updated user profile', 'Profile', 'Success', req);
  res.json({ user: sanitizeUser(user) });
});

app.delete('/api/sessions/:id', requireAuth, (req, res) => {
  for (const [key, sess] of sessionsByTokenHash.entries()) {
    if (sess.id === req.params.id && sess.userId === req.authUser.id) {
      sessionsByTokenHash.delete(key);
      return res.json({ message: 'Session revoked.' });
    }
  }
  res.status(404).json({ error: 'Session not found.' });
});

app.put('/api/settings', requireAuth, (req, res) => {
  const user = req.authUser;
  const { twoFactorEnabled, loginAlerts, weeklySecurityDigest, sessionTimeoutMinutes } = req.body || {};
  if (typeof twoFactorEnabled === 'boolean') {
    user.settings.twoFactorEnabled = twoFactorEnabled;
    user.twoFactorEnabled = twoFactorEnabled;
  }
  if (typeof loginAlerts === 'boolean') user.settings.loginAlerts = loginAlerts;
  if (typeof weeklySecurityDigest === 'boolean') user.settings.weeklySecurityDigest = weeklySecurityDigest;
  if (typeof sessionTimeoutMinutes === 'string') user.settings.sessionTimeoutMinutes = sessionTimeoutMinutes;
  res.json({ settings: user.settings, user: sanitizeUser(user) });
});

app.put('/api/settings/password', requireAuth, (req, res) => {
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
  recordActivity(user.id, 'Changed account password', 'Security', 'Success', req);
  res.json({ message: 'Password updated.' });
});

app.delete('/api/account', requireAuth, (req, res) => {
  usersByEmail.delete(req.authUser.email);
  usersById.delete(req.authUser.id);
  res.json({ message: 'Account deleted.' });
});

registerMember4Routes(app, requireAuth, recordActivity);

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