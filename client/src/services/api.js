const AUTH_TOKEN_KEY = 'cryptovault_auth_token';

function readStoredToken() {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

let authToken = readStoredToken();

export function getAuthToken() {
  return authToken;
}

export function setAuthToken(token) {
  authToken = token || null;
  try {
    if (typeof window !== 'undefined') {
      if (authToken) {
        window.localStorage.setItem(AUTH_TOKEN_KEY, authToken);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAuthToken() {
  setAuthToken(null);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 35000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      credentials: 'include',
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. The server may still be waking up or an external service did not respond.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const timeoutMs = options.timeoutMs || (isFormData ? 90000 : 35000);
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (authToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const { timeoutMs: _ignored, ...fetchOptions } = options;
  const response = await fetchWithTimeout(
    path,
    {
      ...fetchOptions,
      headers,
    },
    timeoutMs
  );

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
  getEncryptionStatus: () => request('/api/security/encryption-status'),
  encryptFile: (body) =>
    request('/api/security/encrypt', { method: 'POST', body: JSON.stringify(body) }),
  verifyPasskey: (body) =>
    request('/api/security/verify-passkey', { method: 'POST', body: JSON.stringify(body) }),
  decryptFile: (body) =>
    request('/api/security/decrypt', { method: 'POST', body: JSON.stringify(body) }),
  verifyIntegrity: (body) =>
    request('/api/security/verify-integrity', { method: 'POST', body: JSON.stringify(body) }),
  getBlockchainHistory: () => request('/api/security/blockchain-history'),
  getSecurityLogs: () => request('/api/security/logs'),
  getVersions: () => request('/api/security/versions'),
  restoreVersion: (versionId) =>
    request(`/api/security/versions/restore/${encodeURIComponent(versionId)}`, { method: 'POST' }),
  deleteFile: (fileId) =>
    request(`/api/security/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }),
  bulkDeleteFiles: (fileIds) =>
    request('/api/security/files/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ fileIds }),
    }),
  deleteVersion: (versionId) =>
    request(`/api/security/versions/${encodeURIComponent(versionId)}`, { method: 'DELETE' }),
};

export const fileApi = {
  listFiles: () => request('/api/files'),
  updateBulkRecovery: (updates) =>
    request('/api/files/bulk-recovery', {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    }),

  uploadFile: (file, { recoveryEnabled = false, fragments = 1, passkey = '', saveToVault = true } = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('recoveryEnabled', String(recoveryEnabled));
    formData.append('fragments', String(fragments));
    if (passkey) formData.append('passkey', passkey);
    formData.append('saveToVault', String(saveToVault));
    return request('/api/files/upload', { method: 'POST', body: formData });
  },
  verifyAirp: (mongoId) =>
    request(`/api/files/${encodeURIComponent(mongoId)}/airp`, { method: 'PATCH' }),

  deleteFile: (mongoId) =>
    request(`/api/files/${encodeURIComponent(mongoId)}`, { method: 'DELETE' }),

  downloadFile: async (mongoId, fileName, passkey = '') => {
    const headers = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    if (passkey) {
      headers['x-file-passkey'] = passkey;
    }
    const res = await fetchWithTimeout(
      `/api/files/${encodeURIComponent(mongoId)}/download`,
      { headers },
      90000
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Download failed');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'cryptovault-file';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  getEncryptedPreview: (mongoId) =>
    request(`/api/files/${encodeURIComponent(mongoId)}/encrypted-preview`),

  decryptPreviewBlob: async (mongoId, passkey) => {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetchWithTimeout(
      `/api/files/${encodeURIComponent(mongoId)}/decrypt-preview`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ passkey }),
      },
      90000
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Could not decrypt and load file preview');
    }

    const previewType = res.headers.get('x-cryptovault-preview-type') || 'binary';
    const contentType = res.headers.get('content-type') || '';

    if (previewType === 'office-html') {
      const officeHtml = await res.text();
      return { blob: null, officeHtml, contentType: 'text/html', previewType };
    }

    const blob = await res.blob();
    return {
      blob,
      officeHtml: '',
      contentType: contentType || blob.type || '',
      previewType,
    };
  },

 uploadToDrive: (mongoId) =>
    request(`/api/files/${encodeURIComponent(mongoId)}/upload-to-drive`, {
      method: 'POST',
      timeoutMs: 180000,
    }),
  checkDriveStatus: (mongoId) =>
    request(`/api/files/${encodeURIComponent(mongoId)}/drive-status`),  
};

export const shareApi = {
  getContext: () => request('/api/shares/context'),
  lookupHandle: (handle) =>
    request(`/api/shares/lookup-handle?handle=${encodeURIComponent(String(handle || '').replace(/^@+/, '').trim())}`),
  lookupEmail: (email) =>
    request(`/api/shares/lookup-email?email=${encodeURIComponent(email)}`),
  createShare: (body) =>
    request('/api/shares', { method: 'POST', body: JSON.stringify(body) }),
  sendEmailShares: (body) =>
    request('/api/shares/email', { method: 'POST', body: JSON.stringify(body) }),
  listSharedByMe: (channel) =>
    request(channel ? `/api/shares/by-me?channel=${encodeURIComponent(channel)}` : '/api/shares/by-me'),
  listSharedWithMe: () => request('/api/shares/with-me'),
  updatePermissions: (id, body) =>
    request(`/api/shares/${encodeURIComponent(id)}/permissions`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  revokeShare: (id, reason = '') =>
    request(`/api/shares/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  bulkRevoke: (ids, reason = '') =>
    request('/api/shares/bulk-revoke', {
      method: 'POST',
      body: JSON.stringify({ ids, reason }),
    }),
  verifySharedFile: (id) =>
    request(`/api/shares/${encodeURIComponent(id)}/verify`, { method: 'POST' }),
  unwrapSharedFile: (id, sharePasskey = '') =>
    request(`/api/shares/${encodeURIComponent(id)}/unwrap`, {
      method: 'POST',
      body: JSON.stringify({ sharePasskey }),
    }),
  editSharedFileText: (id, content, { sharePasskey = '', unlockToken = '' } = {}) => {
    const headers = {};
    if (sharePasskey) headers['x-share-passkey'] = sharePasskey;
    if (unlockToken) headers['x-share-unlock'] = unlockToken;
    return request(`/api/shares/${encodeURIComponent(id)}/edit`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ content }),
    });
  },
  editSharedFileUpload: (id, file, { sharePasskey = '', unlockToken = '' } = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (sharePasskey) headers['x-share-passkey'] = sharePasskey;
    if (unlockToken) headers['x-share-unlock'] = unlockToken;
    return request(`/api/shares/${encodeURIComponent(id)}/edit-file`, {
      method: 'POST',
      headers,
      body: formData,
    });
  },
  reshareFile: (id, body, { sharePasskey = '', unlockToken = '' } = {}) => {
    const headers = {};
    if (sharePasskey) headers['x-share-passkey'] = sharePasskey;
    if (unlockToken) headers['x-share-unlock'] = unlockToken;
    return request(`/api/shares/${encodeURIComponent(id)}/reshare`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  },
  getHistory: () => request('/api/shares/history'),
  getOfficePreview: (id, { sharePasskey = '', unlockToken = '' } = {}) => {
    const headers = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (sharePasskey) headers['x-share-passkey'] = sharePasskey;
    if (unlockToken) headers['x-share-unlock'] = unlockToken;
    return request(`/api/shares/${encodeURIComponent(id)}/office-preview`, { headers });
  },
  previewSharedFileBlob: async (id, { sharePasskey = '', unlockToken = '' } = {}) => {
    const headers = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (sharePasskey) headers['x-share-passkey'] = sharePasskey;
    if (unlockToken) headers['x-share-unlock'] = unlockToken;

    const res = await fetchWithTimeout(
      `/api/shares/${encodeURIComponent(id)}/preview`,
      { headers, credentials: 'include' },
      90000
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Preview failed');
    }
    const blob = await res.blob();
    return {
      blob,
      mimeType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
    };
  },
  downloadSharedFile: async (id, fileName, { sharePasskey = '', unlockToken = '' } = {}) => {
    const headers = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (sharePasskey) headers['x-share-passkey'] = sharePasskey;
    if (unlockToken) headers['x-share-unlock'] = unlockToken;

    const res = await fetchWithTimeout(
      `/api/shares/${encodeURIComponent(id)}/download`,
      { headers, credentials: 'include' },
      90000
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Shared download failed');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'cryptovault-shared-file';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const passkeyVaultApi = {
  getStatus: (unlockToken = '') =>
    request('/api/passkey-vault/status', {
      headers: unlockToken ? { 'x-vault-unlock-token': unlockToken } : {},
    }),
  sendOtp: () => request('/api/passkey-vault/send-otp', { method: 'POST' }),
  verifyOtp: (otp) =>
    request('/api/passkey-vault/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    }),
  lock: () => request('/api/passkey-vault/lock', { method: 'POST' }),
  listEntries: (unlockToken) =>
    request('/api/passkey-vault/entries', {
      headers: { 'x-vault-unlock-token': unlockToken },
    }),
  createEntry: (unlockToken, payload) =>
    request('/api/passkey-vault/entries', {
      method: 'POST',
      headers: { 'x-vault-unlock-token': unlockToken },
      body: JSON.stringify(payload),
    }),
  updateEntry: (unlockToken, id, payload) =>
    request(`/api/passkey-vault/entries/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'x-vault-unlock-token': unlockToken },
      body: JSON.stringify(payload),
    }),
  deleteEntry: (unlockToken, id) =>
    request(`/api/passkey-vault/entries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-vault-unlock-token': unlockToken },
    }),
};

export const driveApi = {
  getStatus: () => request('/api/drive/status'),
  getAuthUrl: () => request('/api/drive/auth-url'),
  disconnect: () => request('/api/drive/disconnect', { method: 'POST' }),
};
