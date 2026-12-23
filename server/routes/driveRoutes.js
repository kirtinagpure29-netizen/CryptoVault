import { User } from '../models/User.js';
import {
  exchangeCodeForTokens,
  getDriveAuthUrl,
  isDriveConfigured,
  verifyDriveState,
} from '../utils/driveService.js';

const resolveClientUrl = (req) => {
  const configured = (process.env.CLIENT_URL || '').trim().replace(/\/$/, '');
  if (configured) return configured;
  const origin = String(req?.headers?.origin || '').trim().replace(/\/$/, '');
  if (origin && /^https?:\/\//i.test(origin)) return origin;
  return 'http://localhost:5173';
};

export const registerDriveRoutes = (app, requireAuth) => {
  // Check if user's Google Drive is connected
  app.get('/api/drive/status', requireAuth, async (req, res) => {
    try {
      const user = await User.findOne({ id: req.authUser.id }).lean();
      res.json({
        configured: isDriveConfigured(),
        connected: Boolean(user?.googleDriveConnected && user?.googleDriveTokens?.refresh_token),
        email: user?.googleDriveEmail || '',
      });
    } catch {
      res.status(500).json({ error: 'Could not check Google Drive status.' });
    }
  });

  // Get Google OAuth consent URL
  app.get('/api/drive/auth-url', requireAuth, async (req, res) => {
    try {
      if (!isDriveConfigured()) {
        return res.status(400).json({
          error: 'Google Drive OAuth is not configured on the server (.env missing credentials).',
        });
      }
      const url = getDriveAuthUrl(req.authUser.id);
      res.json({ url });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Could not generate Google auth URL.' });
    }
  });

  // Google OAuth callback (browser redirect from Google — uses signed HMAC state)
  app.get('/api/drive/callback', async (req, res) => {
    const clientUrl = resolveClientUrl(req);
    try {
      const { code, state, error } = req.query;
      if (error || !code || !state) {
        return res.redirect(`${clientUrl}/?drive=error`);
      }

      const userId = verifyDriveState(state);
      if (!userId) {
        return res.redirect(`${clientUrl}/?drive=invalid_state`);
      }

      const { tokens, googleEmail } = await exchangeCodeForTokens(String(code));
      const user = await User.findOne({ id: userId });
      if (!user) {
        return res.redirect(`${clientUrl}/?drive=user_not_found`);
      }

      user.googleDriveConnected = true;
      user.googleDriveEmail = googleEmail || user.googleDriveEmail || '';
      user.googleDriveTokens = {
        ...(user.googleDriveTokens || {}),
        ...tokens,
      };
      await user.save();

      res.redirect(`${clientUrl}/?drive=connected`);
    } catch {
      res.redirect(`${clientUrl}/?drive=error`);
    }
  });

  // Disconnect Google Drive
  app.post('/api/drive/disconnect', requireAuth, async (req, res) => {
    try {
      await User.updateOne(
        { id: req.authUser.id },
        {
          $set: {
            googleDriveConnected: false,
            googleDriveEmail: '',
            googleDriveTokens: null,
          },
        }
      );
      res.json({ connected: false });
    } catch {
      res.status(500).json({ error: 'Could not disconnect Google Drive.' });
    }
  });
};