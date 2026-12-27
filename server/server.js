import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import fileRoutes from './routes/fileRoutes.js';
import { registerShareRoutes } from './routes/shareRoutes.js';
import { registerDriveRoutes } from './routes/driveRoutes.js';
import { registerPasskeyVaultRoutes } from './routes/passkeyVaultRoutes.js';
import { registerMember4Routes } from './member4.js';
import { Activity, PendingOtp, ResetToken, Session, User } from './models/User.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const clientDistPath = path.resolve(__dirname, '..', 'client', 'dist');
const PORT = process.env.PORT || 3000;
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

const AUTH_COOKIE_NAME = 'cv_session';
const AUTH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

function parseCookies(req) {
  const out = {};
  const raw = req.headers?.cookie || '';
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx <= 0) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  });
  return out;
}

function isHttpsRequest(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  return Boolean(req.secure || proto === 'https' || process.env.NODE_ENV === 'production');
}

function setAuthCookie(res, req, token) {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${AUTH_COOKIE_MAX_AGE}`,
  ];
  if (isHttpsRequest(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAuthCookie(res, req) {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (isHttpsRequest(req)) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; frame-src 'self' blob:; object-src 'self' blob:; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
  );
  next();
});
app.use(express.json({ limit: '15mb' }));

const HANDLE_REGEX = /^[a-z0-9._]{3,24}$/;

function normalizeHandle(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24);
}

async function generateUniqueHandle(baseInput, excludeUserId = '') {
  const base = normalizeHandle(baseInput).replace(/^[._]+|[._]+$/g, '') || 'cryptouser';
  let candidate = base.length >= 3 ? base.slice(0, 24) : (base + 'user').slice(0, 24);
  let suffix = 1;
  while (true) {
    const existing = await User.findOne({ handle: candidate }).select('id').lean();
    if (!existing || (excludeUserId && existing.id === excludeUserId)) {
      return candidate;
    }
    suffix += 1;
    const tag = String(suffix);
    candidate = base.slice(0, 24 - tag.length) + tag;
  }
}

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'fakeinbox.com',
  'trashmail.com',
  'throwawaymail.com',
]);

async function isDeliverableEmail(email) {
  if (!EMAIL_REGEX.test(email)) return false;
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain || DISPOSABLE_DOMAINS.has(domain)) return false;
  try {
    const mx = await dns.resolveMx(domain);
    return Array.isArray(mx) && mx.length > 0;
  } catch {
    return false;
  }
}

const hasBrevoApiKey = () => Boolean(process.env.BREVO_API_KEY && process.env.BREVO_API_KEY.trim());

const mailTransporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

async function sendViaBrevo({ to, subject, text, html }) {
  const senderEmail = (process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim();
  const senderName = (process.env.EMAIL_FROM_NAME || 'CryptoVault Security').trim();
  if (!senderEmail) {
    throw new Error('EMAIL_FROM (or SMTP_USER) is missing in environment variables.');
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': process.env.BREVO_API_KEY.trim(),
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Brevo API error (${response.status}): ${errText || response.statusText}`);
  }
  console.log(`✅ Email sent via Brevo API to ${to}`);
}

async function sendEmail({ to, subject, text, html }) {
  if (hasBrevoApiKey()) {
    try {
      await sendViaBrevo({ to, subject, text, html });
      return;
    } catch (err) {
      console.error(`❌ Failed to send email via Brevo to ${to}:`, err.message);
      throw err;
    }
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error(
      'Email service is not configured (set BREVO_API_KEY + EMAIL_FROM, or SMTP_USER + SMTP_PASS).'
    );
  }
  try {
    await mailTransporter.sendMail({
      from: `"${process.env.EMAIL_FROM_NAME || 'CryptoVault Security'}" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
    console.log(`✅ Email sent via SMTP to ${to}`);
  } catch (err) {
    console.error(`❌ Failed to send email via SMTP to ${to}:`, err.message);
    throw err;
  }
}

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
  createdAt: u.createdAt,
});

const recordActivity = (userId, event, category, outcome, req) => {
  Activity.create({
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    event,
    category,
    outcome,
    ipAddress: req?.socket?.remoteAddress || '127.0.0.1',
    location: '?',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
  }).catch((err) => console.error('Activity log error:', err.message));
};

const issueSession = async (user, req) => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  await Session.create({
    id: `sess-${crypto.randomUUID().slice(0, 8)}`,
    tokenHash,
    userId: user.id,
    device: 'Browser Session',
    location: '?',
    ipAddress: req.socket.remoteAddress || '127.0.0.1',
    lastActive: 'Active now',
  });
  return rawToken;
};

const issueAndEmailOtp = async (email) => {
  const code = String(crypto.randomInt(100000, 1000000));
  await PendingOtp.findOneAndUpdate(
    { email },
    { email, codeHash: sha256Hex(code), expiresAt: Date.now() + 600000 },
    { upsert: true, new: true }
  );
  await sendEmail({
    to: email,
    subject: 'CryptoVault Verification Code',
    text: `Your CryptoVault verification code is: ${code}. It expires in 10 minutes.`,
    html: `<div style="font-family:sans-serif;padding:16px"><h2>CryptoVault Email Verification</h2><p>Your 6-digit verification code is:</p><h1 style="letter-spacing:4px">${code}</h1><p>This code expires in 10 minutes.</p></div>`,
  });
};

const requireAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const cookieToken = parseCookies(req)[AUTH_COOKIE_NAME] || '';
    const rawToken = cookieToken || bearerToken;
    const session = rawToken ? await Session.findOne({ tokenHash: sha256Hex(rawToken) }) : null;
    const user = session ? await User.findOne({ id: session.userId }) : null;
    if (!session || !user) return res.status(401).json({ error: 'Authentication required.' });
    req.authUser = user;
    req.authSession = session;
    next();
  } catch {
    res.status(500).json({ error: 'Authentication check failed.' });
  }
};

app.use('/api/files', requireAuth, fileRoutes);
registerShareRoutes(app, requireAuth, sendEmail, recordActivity);
registerPasskeyVaultRoutes(app, requireAuth, sendEmail, recordActivity);
registerDriveRoutes(app, requireAuth);

app.get('/api/auth/status', async (_req, res) => {
  const count = await User.countDocuments();
  res.json({ hasUsers: count > 0 });
});

app.post('/api/auth/register', async (req, res) => {
  const { fullName, email, password, username, handle } = req.body || {};
  const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (cleanName.length < 2) return res.status(400).json({ error: 'Full name is required.' });
  if (!(await isDeliverableEmail(cleanEmail))) {
    return res.status(400).json({ error: 'Please enter a real, valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const requestedHandle = normalizeHandle(username || handle || '');
  if (username || handle) {
    if (!HANDLE_REGEX.test(requestedHandle)) {
      return res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, dots, underscores).' });
    }
    const taken = await User.findOne({ handle: requestedHandle }).select('id').lean();
    if (taken) {
      return res.status(409).json({ error: 'That username is already taken. Try another one.' });
    }
  }
  const assignedHandle = requestedHandle || (await generateUniqueHandle(cleanName || cleanEmail.split('@')[0]));

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) return res.status(409).json({ error: 'Email already registered.' });

  const isFirstUser = (await User.countDocuments()) === 0;
  const { salt, hash } = hashPassword(password);

  const newUser = await User.create({
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    fullName: cleanName,
    handle: assignedHandle,
    email: cleanEmail,
    role: isFirstUser ? 'Admin' : 'User',
    department: 'Authentication & Platform',
    bio: 'CryptoVault workspace member.',
    passwordSalt: salt,
    passwordHash: hash,
    emailVerified: false,
    twoFactorEnabled: true,
    createdAt: new Date().toISOString().slice(0, 10),
    settings: {
      twoFactorEnabled: true,
      loginAlerts: true,
      weeklySecurityDigest: true,
      sessionTimeoutMinutes: '30',
    },
  });

  try {
    await issueAndEmailOtp(cleanEmail);
  } catch (err) {
    await User.deleteOne({ id: newUser.id });
    return res.status(500).json({ error: `Failed to send verification email: ${err.message}` });
  }

  recordActivity(newUser.id, 'Account registered with PBKDF2-SHA256', 'Authentication', 'Success', req);
  res.status(201).json({
    email: cleanEmail,
    message: 'Verification code sent to your email address.',
  });
});

app.post('/api/auth/verify-email', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const user = await User.findOne({ email: cleanEmail });
  const pending = await PendingOtp.findOne({ email: cleanEmail });

  if (!user || !pending || Date.now() > pending.expiresAt) {
    return res.status(400).json({ error: 'Verification code expired or invalid.' });
  }
  if (!/^\d{6}$/.test(code) || !safeEqualHex(sha256Hex(code), pending.codeHash)) {
    return res.status(400).json({ error: 'Invalid 6-digit verification code.' });
  }

  await PendingOtp.deleteOne({ email: cleanEmail });
  user.emailVerified = true;
  await user.save();

  const token = await issueSession(user, req);
  recordActivity(user.id, 'Email verified via OTP', 'Authentication', 'Success', req);
  setAuthCookie(res, req, token);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/resend-otp', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = await User.findOne({ email: cleanEmail });
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  try {
    await issueAndEmailOtp(cleanEmail);
    res.json({ message: 'A new verification code has been sent to your email.' });
  } catch (err) {
    res.status(500).json({ error: `Failed to send verification email: ${err.message}` });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const rawIdentifier = String(req.body?.identifier || req.body?.email || req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const isEmail = rawIdentifier.includes('@') && EMAIL_REGEX.test(rawIdentifier);
  const cleanHandle = normalizeHandle(rawIdentifier);
  if (!rawIdentifier || (!isEmail && !HANDLE_REGEX.test(cleanHandle))) {
    return res.status(400).json({ error: 'Please enter a valid email address or @username.' });
  }
  const user = isEmail
    ? await User.findOne({ email: rawIdentifier })
    : await User.findOne({ handle: { $regex: '^' + cleanHandle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', $options: 'i' } });
  const cleanEmail = user?.email || rawIdentifier;
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username/email or password.' });
  }
  if (!user.emailVerified) {
    try {
      await issueAndEmailOtp(cleanEmail);
    } catch (err) {
      return res.status(500).json({ error: `Failed to send verification email: ${err.message}` });
    }
    return res.status(403).json({
      error: 'Email verification required. Check your inbox for the 6-digit code.',
      requiresVerification: true,
      email: cleanEmail,
    });
  }
  const token = await issueSession(user, req);
  recordActivity(user.id, 'Signed in to CryptoVault', 'Authentication', 'Success', req);
  if (user.settings?.loginAlerts !== false) {
    const ip = String(req.headers['x-forwarded-for'] || req.ip || 'Unknown IP').split(',')[0].trim();
    const ua = String(req.headers['user-agent'] || 'Unknown browser').slice(0, 120);
    const when = new Date().toUTCString();
    sendEmail({
      to: cleanEmail,
      subject: 'New sign-in to your CryptoVault account',
      text: `Hi ${user.fullName},\n\nWe detected a new sign-in to your CryptoVault account.\n\nTime: ${when}\nIP Address: ${ip}\nDevice: ${ua}\n\nIf this was you, no action is needed. If not, please sign in immediately and change your password in Settings.`,
    }).catch((err) => {
      console.warn('Login alert email failed:', err?.message || err);
    });
  }
  setAuthCookie(res, req, token);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const user = await User.findOne({ email: cleanEmail });
  if (user) {
    const raw = crypto.randomBytes(24).toString('hex');
    await ResetToken.deleteMany({ email: cleanEmail });
    await ResetToken.create({
      tokenHash: sha256Hex(raw),
      email: cleanEmail,
      expiresAt: Date.now() + 900000,
    });

    const baseUrl = (process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const resetLink = `${baseUrl}/?resetToken=${encodeURIComponent(raw)}`;

    await sendEmail({
      to: cleanEmail,
      subject: 'Reset your CryptoVault password',
      text: `We received a request to reset your CryptoVault password.\n\nOpen this link to set a new password (expires in 15 minutes):\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; background: #0E1117; color: #F3F4F6; border-radius: 12px; border: 1px solid #1F2937;">
          <h2 style="margin: 0 0 12px; font-size: 20px; color: #FFFFFF;">Reset your password</h2>
          <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #9CA3AF;">
            We received a request to reset the password for your CryptoVault account (<strong style="color: #E5E7EB;">${cleanEmail}</strong>). Click the button below to choose a new password.
          </p>
          <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; background: #2563EB; color: #FFFFFF; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">
            Reset Password
          </a>
          <p style="margin: 20px 0 0; font-size: 12px; line-height: 1.5; color: #6B7280;">
            This link will expire in <strong>15 minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #1F2937; margin: 20px 0;" />
          <p style="margin: 0; font-size: 11px; color: #6B7280; word-break: break-all;">
            If the button doesn't work, copy and paste this link into your browser:<br />
            <a href="${resetLink}" style="color: #60A5FA;">${resetLink}</a>
          </p>
        </div>
      `,
    }).catch((err) => console.error('Reset email error:', err.message));
  }
  res.json({ message: 'If that email is registered, a password reset link has been sent.' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { token, newPassword } = req.body || {};
  const tokenHash = token ? sha256Hex(String(token).trim()) : '';
  const record = tokenHash ? await ResetToken.findOne({ tokenHash }) : null;
  if (!record || Date.now() > record.expiresAt) {
    return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
  }
  const user = await User.findOne({ email: record.email });
  if (!user || typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  await user.save();
  await Promise.all([
    ResetToken.deleteOne({ tokenHash }),
    Session.deleteMany({ userId: user.id }),
  ]);

  recordActivity(user.id, 'Completed password reset', 'Security', 'Success', req);
  res.json({ message: 'Password updated.' });
});

app.post('/api/auth/logout', requireAuth, async (req, res) => {
  clearAuthCookie(res, req);
  await Session.deleteOne({ tokenHash: req.authSession.tokenHash });
  res.json({ message: 'Signed out.' });
});

app.get('/api/dashboard', requireAuth, async (req, res) => {
  const user = req.authUser;
  const rawSessions = await Session.find({ userId: user.id }).lean();
  const sessions = rawSessions.map((s) => ({
    id: s.id,
    userId: s.userId,
    device: s.device,
    location: s.location,
    ipAddress: s.ipAddress,
    lastActive: s.lastActive,
    current: s.id === req.authSession.id,
  }));
  const activities = await Activity.find({ userId: user.id })
    .sort({ _id: -1 })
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
  if (typeof handle === 'string' && handle.trim()) {
    const nextHandle = normalizeHandle(handle);
    if (!HANDLE_REGEX.test(nextHandle)) {
      return res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, dots, underscores).' });
    }
    const taken = await User.findOne({ handle: nextHandle, id: { $ne: user.id } }).select('id').lean();
    if (taken) {
      return res.status(409).json({ error: 'That username is already taken.' });
    }
    user.handle = nextHandle;
  }
  if (typeof department === 'string') user.department = department.trim();
  if (typeof bio === 'string') user.bio = bio.trim();
  await user.save();

  recordActivity(user.id, 'Updated user profile', 'Profile', 'Success', req);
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

  recordActivity(user.id, 'Changed account password', 'Security', 'Success', req);
  res.json({ message: 'Password updated.' });
});

app.delete('/api/account', requireAuth, async (req, res) => {
  clearAuthCookie(res, req);
  const userId = req.authUser.id;
  await Promise.all([
    User.deleteOne({ id: userId }),
    Session.deleteMany({ userId }),
    Activity.deleteMany({ userId }),
  ]);
  res.json({ message: 'Account deleted.' });
});

registerMember4Routes(app, requireAuth, recordActivity);

// Serve built React frontend in production (Express 5-safe SPA fallback)
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    }
    next();
  });
}

const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is missing from .env');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected successfully!');

    if (hasBrevoApiKey()) {
      console.log('✅ Email transport: Brevo HTTPS API configured.');
    } else if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      mailTransporter.verify((err) => {
        if (err) {
          console.error('❌ Gmail SMTP Error:', err.message);
        } else {
          console.log('✅ Gmail SMTP Ready to send emails!');
        }
      });
    } else {
      console.warn('⚠️ No email transport configured (set BREVO_API_KEY + EMAIL_FROM or SMTP_USER + SMTP_PASS).');
    }

    app.listen(PORT, () => {
      console.log(`CryptoVault server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
};

startServer();