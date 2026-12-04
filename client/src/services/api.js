let authToken = null;

export function setAuthToken(token) {
  authToken = token;
}

export function clearAuthToken() {
  authToken = null;
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = response.status;
    err.payload = data;
    throw err;
  }

  return data;
}

export const member1Api = {
  getBootstrapStatus: () => request('/api/auth/status'),
  register: (body) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  verifyEmail: (body) =>
    request('/api/auth/verify-email', { method: 'POST', body: JSON.stringify(body) }),
  resendOtp: (body) =>
    request('/api/auth/resend-otp', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  forgotPassword: (body) =>
    request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  resetPassword: (body) =>
    request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  getDashboard: () => request('/api/dashboard'),
  updateProfile: (body) =>
    request('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),
  revokeSession: (sessionId) =>
    request(`/api/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  updateSettings: (body) =>
    request('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  changePassword: (body) =>
    request('/api/settings/password', { method: 'PUT', body: JSON.stringify(body) }),
  deleteAccount: () => request('/api/account', { method: 'DELETE' }),
};
export const member4Api = {
  getEncryptionStatus: () => request('/api/member4/encryption-status'),
  encryptFile: (body) =>
    request('/api/member4/encrypt', { method: 'POST', body: JSON.stringify(body) }),
  verifyPasskey: (body) =>
    request('/api/member4/verify-passkey', { method: 'POST', body: JSON.stringify(body) }),
  decryptFile: (body) =>
    request('/api/member4/decrypt', { method: 'POST', body: JSON.stringify(body) }),
  verifyIntegrity: (body) =>
    request('/api/member4/verify-integrity', { method: 'POST', body: JSON.stringify(body) }),
  getBlockchainHistory: () => request('/api/member4/blockchain-history'),
  getSecurityLogs: () => request('/api/member4/logs'),
  getVersions: () => request('/api/member4/versions'),
  restoreVersion: (versionId) =>
    request(`/api/member4/versions/restore/${encodeURIComponent(versionId)}`, { method: 'POST' }),
};
