import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileKey2,
  KeyRound,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { Button, Card, Modal, PageHeader, Table } from '../../components/ui';
import { shareApi } from '../../services/api.js';

const PERMISSION_META = {
  download_decrypt: {
    label: 'View & Download',
    description: 'Recipient can preview in vault, verify integrity, and download decrypted file.',
  },
  view_verify: {
    label: 'View Only (Read-Only)',
    description: 'Recipient can preview and verify SHA-256 inside vault. Downloading is blocked.',
  },
  time_limited: {
    label: 'Time-Limited Access',
    description: 'Full access while active; automatically locks when the duration timer expires.',
  },
};

const DURATION_PRESETS = [
  { id: '1h', label: '1 Hour', hours: 1 },
  { id: '24h', label: '24 Hours', hours: 24 },
  { id: '7d', label: '7 Days', hours: 168 },
  { id: '30d', label: '30 Days', hours: 720 },
  { id: 'never', label: 'Until Revoked', hours: null },
  { id: 'custom', label: 'Custom Date', hours: 'custom' },
];

const generatePasskey = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => chars[Math.floor(Math.random() * chars.length)];
  return `CV-${pick()}${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}${pick()}`;
};

export function ShareFilePage({ files: propFiles = [], onNavigate, isRefreshing = false }) {
  const [files, setFiles] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedFileId, setSelectedFileId] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [permission, setPermission] = useState('download_decrypt');
  const [durationPreset, setDurationPreset] = useState('24h');
  const [customExpiry, setCustomExpiry] = useState('');
  const [sharePasskey, setSharePasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [shareNote, setShareNote] = useState('');

  const [isWrapping, setIsWrapping] = useState(false);
  const [confirmModalGrant, setConfirmModalGrant] = useState(null);
  const [lastIssuedPasskey, setLastIssuedPasskey] = useState('');
  const [copiedPasskey, setCopiedPasskey] = useState(false);

  const loadContext = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await shareApi.getContext();
      const loadedFiles = data.files?.length ? data.files : propFiles;
      const loadedRecipients = data.recipients || [];
      setFiles(loadedFiles);
      setRecipients(loadedRecipients);
      setGrants(data.grants || []);
      setSelectedFileId((prev) =>
        loadedFiles.some((f) => f.mongoId === prev) ? prev : loadedFiles[0]?.mongoId || ''
      );
      setSelectedRecipientId((prev) =>
        loadedRecipients.some((r) => r.id === prev) ? prev : loadedRecipients[0]?.id || ''
      );
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load sharing context.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContext();
  }, []);

  const selectedFile = files.find((f) => f.mongoId === selectedFileId) || files[0] || null;
  const selectedRecipient =
    recipients.find((r) => r.id === selectedRecipientId) || recipients[0] || null;

  const handleCopyPasskey = async (value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPasskey(true);
      setTimeout(() => setCopiedPasskey(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleWrapAndShare = async (e) => {
    e.preventDefault();
    if (!selectedFile || !selectedRecipient) return;

    const chosenPreset = DURATION_PRESETS.find((d) => d.id === durationPreset);
    let durationHours = null;
    let expiresAt = null;

    if (chosenPreset?.hours === 'custom') {
      if (!customExpiry) {
        setErrorMsg('Please select a custom expiration date and time.');
        return;
      }
      expiresAt = new Date(customExpiry).toISOString();
    } else if (chosenPreset?.hours) {
      durationHours = chosenPreset.hours;
    }

    if (permission === 'time_limited' && !durationHours && !expiresAt) {
      setErrorMsg('Time-Limited Access requires an access duration.');
      return;
    }

    const cleanPasskey = sharePasskey.trim();
    if (cleanPasskey && cleanPasskey.length < 4) {
      setErrorMsg('Separate Share Passkey must be at least 4 characters.');
      return;
    }

    setIsWrapping(true);
    setErrorMsg('');
    try {
      const res = await shareApi.createShare({
        fileMongoId: selectedFile.mongoId,
        recipientId: selectedRecipient.id,
        permission,
        durationHours,
        expiresAt,
        sharePasskey: cleanPasskey,
        note: shareNote,
      });
      if (res?.grant) {
        setGrants((prev) => [res.grant, ...prev]);
        setLastIssuedPasskey(cleanPasskey);
        setConfirmModalGrant(res.grant);
        setSharePasskey('');
        setShareNote('');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not share file.');
    } finally {
      setIsWrapping(false);
    }
  };

  const columns = [
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F3F4F6] truncate max-w-[200px]">{row.fileName}</p>
          <p className="text-xs text-[#9CA3AF] font-mono-tabular">
            {row.vaultFileId} · {row.sizeLabel}
          </p>
        </div>
      ),
    },
    {
      key: 'recipientName',
      header: 'Recipient',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F3F4F6] truncate max-w-[180px]">{row.recipientName}</p>
          <p className="text-xs text-[#9CA3AF] truncate max-w-[180px]">{row.recipientEmail}</p>
        </div>
      ),
    },
    {
      key: 'permission',
      header: 'Policy & Duration',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-[#F3F4F6]">
            {PERMISSION_META[row.permission]?.label || row.permission}
          </p>
          <p className="text-xs text-[#9CA3AF] tabular-nums">
            {row.expiresAt ? `Expires ${row.expiresAt} UTC` : 'Until revoked'}
          </p>
        </div>
      ),
    },
    {
      key: 'security',
      header: 'Protection',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF]">
          <Lock className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span>{row.passkeyProtected ? 'Share Passkey' : 'Account Auth'}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'State',
      align: 'right',
      render: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
            row.status === 'active' ? 'text-[#3B82F6]' : 'text-[#9CA3AF]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{row.status === 'active' ? 'Active Grant' : row.status}</span>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Controlled File Sharing"
        title="Share Vault File"
        description="Assign permissions, set an access duration, and protect the share with a separate Share Passkey. You can revoke access at any moment."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin' : ''}`} />}
              onClick={loadContext}
            >
              Refresh
            </Button>
            {onNavigate && (
              <Button variant="secondary" size="sm" onClick={() => onNavigate('revoke-access')}>
                Manage Revocations
              </Button>
            )}
          </div>
        }
      />

      {errorMsg && (
        <div className="p-3.5 rounded-[10px] bg-red-500/10 border border-red-500/30 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <Card className="xl:col-span-5">
          <form onSubmit={handleWrapAndShare} className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">Configure Share Policy</h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Recipient needs both their CryptoVault login and your separate Share Passkey to open this file.
              </p>
            </div>

            {/* 1. File */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">1. Select File</label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              >
                {files.length === 0 ? (
                  <option value="">No uploaded files available</option>
                ) : (
                  files.map((file) => (
                    <option key={file.mongoId} value={file.mongoId}>
                      {file.fileName} ({file.sizeLabel})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* 2. Recipient */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">2. Select Recipient</label>
              <select
                value={selectedRecipientId}
                onChange={(e) => setSelectedRecipientId(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              >
                {recipients.length === 0 ? (
                  <option value="">No other verified users registered yet</option>
                ) : (
                  recipients.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.name} ({rec.email})
                    </option>
                  ))
                )}
              </select>
              {selectedRecipient && (
                <p className="mt-1.5 text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#3B82F6]" />
                  Fingerprint: <span className="font-mono-tabular">{selectedRecipient.publicKeyFingerprint}</span>
                </p>
              )}
            </div>

            {/* 3. Permission */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">3. Access Permission</label>
              <div className="space-y-2">
                {Object.keys(PERMISSION_META).map((permKey) => {
                  const active = permission === permKey;
                  const meta = PERMISSION_META[permKey];
                  return (
                    <button
                      key={permKey}
                      type="button"
                      onClick={() => setPermission(permKey)}
                      className={[
                        'w-full text-left p-3 rounded-[10px] border transition-colors',
                        active
                          ? 'bg-[#0E1117] border-[#2563EB]'
                          : 'bg-[#0E1117]/60 border-white/[0.08] hover:border-white/[0.16]',
                      ].join(' ')}
                    >
                      <p className="text-sm font-medium text-[#F3F4F6]">{meta.label}</p>
                      <p className="mt-0.5 text-xs text-[#9CA3AF]">{meta.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Duration */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>4. Access Duration (Unlimited opens while active)</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const active = durationPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDurationPreset(preset.id)}
                      className={[
                        'px-2.5 py-2 rounded-[8px] border text-xs font-medium transition-colors',
                        active
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-[#0E1117] border-white/[0.08] text-[#9CA3AF] hover:text-[#F3F4F6]',
                      ].join(' ')}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              {durationPreset === 'custom' && (
                <input
                  type="datetime-local"
                  value={customExpiry}
                  onChange={(e) => setCustomExpiry(e.target.value)}
                  className="mt-2.5 w-full h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
                />
              )}
            </div>

            {/* 5. Separate Share Passkey */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#9CA3AF] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>5. Separate Share Passkey</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setSharePasskey(generatePasskey());
                    setShowPasskey(true);
                  }}
                  className="text-xs font-medium text-[#3B82F6] hover:underline inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  Generate
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPasskey ? 'text' : 'password'}
                  value={sharePasskey}
                  onChange={(e) => setSharePasskey(e.target.value)}
                  placeholder="Enter a separate passkey for recipient (min 4 chars)"
                  autoComplete="new-password"
                  className="w-full h-10 pl-3 pr-20 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {sharePasskey && (
                    <button
                      type="button"
                      onClick={() => handleCopyPasskey(sharePasskey)}
                      title="Copy Passkey"
                      className="p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPasskey((v) => !v)}
                    title={showPasskey ? 'Hide' : 'Show'}
                    className="p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    {showPasskey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-[#9CA3AF]">
                Never reuse your personal master password here. Share this passkey privately with the recipient.
              </p>
            </div>

            {/* 6. Note */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">Note (Optional)</label>
              <input
                type="text"
                value={shareNote}
                onChange={(e) => setShareNote(e.target.value)}
                placeholder="Context for recipient..."
                className="w-full h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={isWrapping}
              disabled={!selectedFile || !selectedRecipient}
              leftIcon={<Send className="w-4 h-4" />}
            >
              Grant Encrypted Access
            </Button>
          </form>
        </Card>

        <div className="xl:col-span-7 space-y-4">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#F3F4F6]">Recent Share Grants</h2>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Active and historical share policies issued from your vault.
                </p>
              </div>
              {onNavigate && (
                <Button variant="ghost" size="sm" onClick={() => onNavigate('shared-by-me')}>
                  View All
                </Button>
              )}
            </div>

            <Table
              columns={columns}
              data={grants}
              emptyState={
                <div className="text-center py-10 space-y-2">
                  <FileKey2 className="w-7 h-7 text-[#3B82F6] mx-auto" />
                  <p className="text-sm font-medium text-[#F3F4F6]">No share grants yet</p>
                  <p className="text-xs text-[#9CA3AF]">
                    Select a file, recipient, duration, and passkey on the left to issue your first grant.
                  </p>
                </div>
              }
            />
          </Card>
        </div>
      </div>

      <Modal
        isOpen={Boolean(confirmModalGrant)}
        onClose={() => setConfirmModalGrant(null)}
        title="Share Grant Issued"
        subtitle="Recipient can now see this file in Shared with Me."
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmModalGrant(null)}>
              Done
            </Button>
            {onNavigate && (
              <Button
                variant="primary"
                onClick={() => {
                  setConfirmModalGrant(null);
                  onNavigate('shared-by-me');
                }}
              >
                Manage Grants
              </Button>
            )}
          </div>
        }
      >
        {confirmModalGrant && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-[#D1D5DB] space-y-1">
                <p>
                  <strong className="text-[#F3F4F6]">{confirmModalGrant.fileName}</strong> shared with{' '}
                  <strong className="text-[#F3F4F6]">{confirmModalGrant.recipientEmail}</strong>
                </p>
                <p>
                  Permission: {PERMISSION_META[confirmModalGrant.permission]?.label || confirmModalGrant.permission} ·{' '}
                  {confirmModalGrant.expiresAt ? `Expires ${confirmModalGrant.expiresAt} UTC` : 'Active until revoked'}
                </p>
              </div>
            </div>

            {lastIssuedPasskey && (
              <div className="p-3.5 rounded-[10px] bg-[#0E1117] border border-[#2563EB]/40 space-y-2">
                <p className="text-xs font-medium text-[#93C5FD]">
                  Separate Share Passkey (Send privately to recipient)
                </p>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-sm font-mono-tabular text-[#F3F4F6]">{lastIssuedPasskey}</code>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Copy className="w-3.5 h-3.5" />}
                    onClick={() => handleCopyPasskey(lastIssuedPasskey)}
                  >
                    {copiedPasskey ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default ShareFilePage;