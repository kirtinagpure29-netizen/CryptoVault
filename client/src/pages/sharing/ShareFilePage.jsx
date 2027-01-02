import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  Send,
} from 'lucide-react';
import { Button, Card, Modal, PageHeader, Table } from '../../components/ui';
import { shareApi } from '../../services/api.js';

const DURATION_PRESETS = [
  { id: '2h', label: '2 Hours', hours: 2 },
  { id: '1d', label: '1 Day', hours: 24 },
  { id: '2d', label: '2 Days', hours: 48 },
  { id: 'custom', label: 'Custom', hours: 'custom' },
  { id: 'never', label: 'Until Revoked', hours: null },
];

function formatShortExpiry(value) {
  if (!value) return 'Until revoked';
  const d = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function ShareFilePage({ files: propFiles = [], onNavigate, isRefreshing = false }) {
  const [files, setFiles] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedFileId, setSelectedFileId] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [usernameQuery, setUsernameQuery] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState('');

  const handleLookupUsername = async () => {
    const clean = usernameQuery.trim().replace(/^@+/, '').toLowerCase();
    if (clean.length < 3) {
      setLookupError('Enter a valid @username (min 3 characters).');
      setLookupResult(null);
      return;
    }
    setLookingUp(true);
    setLookupError('');
    try {
      const res = await shareApi.lookupHandle(clean);
      if (res?.recipient) {
        setLookupResult(res.recipient);
        setSelectedRecipientId(res.recipient.id);
        setRecipients((prev) =>
          prev.some((r) => r.id === res.recipient.id) ? prev : [res.recipient, ...prev]
        );
      }
    } catch (err) {
      setLookupResult(null);
      setLookupError(err.message || 'User not found.');
    } finally {
      setLookingUp(false);
    }
  };
  const [allowDownload, setAllowDownload] = useState(true);
  const [allowReshare, setAllowReshare] = useState(false);
  const [durationPreset, setDurationPreset] = useState('1d');
  const [customExpiry, setCustomExpiry] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [requirePasskey, setRequirePasskey] = useState(false);

  const [isSharing, setIsSharing] = useState(false);
  const [confirmModalGrant, setConfirmModalGrant] = useState(null);
  const [lastTempPassword, setLastTempPassword] = useState('');
  const [copiedPasskey, setCopiedPasskey] = useState(false);

  const loadContext = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await shareApi.getContext();
      const loadedFiles = data.files?.length ? data.files : propFiles;
      setFiles(loadedFiles);
      setGrants(data.grants || []);
      setSelectedFileId((prev) =>
        loadedFiles.some((f) => f.mongoId === prev) ? prev : loadedFiles[0]?.mongoId || ''
      );
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load files.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContext();
  }, [propFiles.length]);

  const selectedFile = files.find((f) => f.mongoId === selectedFileId) || files[0] || null;
  const selectedRecipient =
    lookupResult && lookupResult.id === selectedRecipientId
      ? lookupResult
      : recipients.find((r) => r.id === selectedRecipientId) || null;
  const isViewOnly = !allowDownload && !allowReshare;

  const handleCopyPasskey = async (value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPasskey(true);
      setTimeout(() => setCopiedPasskey(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleShare = async (e) => {
    e.preventDefault();
    if (!selectedFile || !selectedRecipient) return;

    const chosenPreset = DURATION_PRESETS.find((d) => d.id === durationPreset);
    let durationHours = null;
    let expiresAt = null;

    if (chosenPreset?.hours === 'custom') {
      if (!customExpiry) {
        setErrorMsg('Please select a custom expiry date and time.');
        return;
      }
      expiresAt = new Date(customExpiry).toISOString();
    } else if (chosenPreset?.hours) {
      durationHours = chosenPreset.hours;
    }

    setIsSharing(true);
    setErrorMsg('');
    try {
      const res = await shareApi.createShare({
        fileMongoId: selectedFile.mongoId,
        recipientId: selectedRecipient.id,
        permissions: {
          viewOnly: isViewOnly,
          edit: false,
          download: allowDownload,
          reshare: allowReshare,
        },
        durationHours,
        expiresAt,
        requirePasskey,
        note: shareNote,
      });
      if (res?.grant) {
        setGrants((prev) => [res.grant, ...prev]);
        setLastTempPassword(res.temporaryPassword || '');
        setConfirmModalGrant(res.grant);
        setShareNote('');
        setRequirePasskey(false);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not share file.');
    } finally {
      setIsSharing(false);
    }
  };

  const columns = [
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F8FAFC] truncate max-w-[200px]">{row.fileName}</p>
          <p className="text-xs text-[#94A3B8]">{row.sizeLabel}</p>
        </div>
      ),
    },
    {
      key: 'recipientName',
      header: 'Recipient',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F8FAFC] truncate max-w-[180px]">{row.recipientName}</p>
          <p className="text-xs text-[#94A3B8] truncate max-w-[180px]">{row.recipientHandle ? `@${row.recipientHandle}` : row.recipientEmail || 'In-app account'}</p>
        </div>
      ),
    },
    {
      key: 'permissionLabel',
      header: 'Permissions',
      render: (row) => (
        <span className="text-xs font-medium text-[#60A5FA] whitespace-nowrap">
          {row.permissionLabel || 'View Only'}
        </span>
      ),
    },
    {
      key: 'expiresAt',
      header: 'Expires',
      render: (row) => (
        <span className="text-xs text-[#94A3B8] whitespace-nowrap">
          {formatShortExpiry(row.expiresAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (row) => (
        <span
          className={`text-xs font-medium capitalize ${
            row.status === 'active'
              ? 'text-emerald-400'
              : row.status === 'revoked'
              ? 'text-[#F87171]'
              : 'text-amber-400'
          }`}
        >
          {row.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Secure File Sharing"
        title="Share File"
        description="Share a file directly with a registered member and set permissions and expiry."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin' : ''}`} />}
              onClick={loadContext}
            >
              Refresh
            </Button>
            {onNavigate && (
              <Button variant="secondary" size="sm" onClick={() => onNavigate('revoke-access')}>
                Revoke Access
              </Button>
            )}
          </div>
        }
      />

      {errorMsg && (
        <div className="p-3.5 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#F87171]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 2xl:grid-cols-12 gap-6 items-start">
        <Card className="2xl:col-span-5">
          <form onSubmit={handleShare} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">1. Select File</label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6]"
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

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">2. Find Recipient by @username</label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={usernameQuery}
                  onChange={(e) => {
                    const next = e.target.value.replace(/[^a-zA-Z0-9._@]/g, '').toLowerCase();
                    setUsernameQuery(next);
                    setLookupError('');
                    if (lookupResult && next.replace(/^@+/, '') !== String(lookupResult.handle || '').toLowerCase()) {
                      setLookupResult(null);
                      setSelectedRecipientId('');
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLookupUsername();
                    }
                  }}
                  placeholder="@username"
                  className="flex-1 h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                />
                <button
                  type="button"
                  onClick={handleLookupUsername}
                  disabled={lookingUp}
                  className="px-4 h-10 rounded-[8px] bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-sm font-medium text-white shrink-0 cursor-pointer"
                >
                  {lookingUp ? 'Finding...' : 'Find'}
                </button>
              </div>
              {lookupError && <p className="text-xs text-red-400 mb-2">{lookupError}</p>}
              {lookupResult && (
                <div className="mb-2 px-3 py-2 rounded-[8px] bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300">
                  Selected: <strong>@{lookupResult.handle}</strong> ({lookupResult.name})
                </div>
              )}
              {!lookupResult && (
                <p className="text-xs text-[#64748B]">
                  Enter an exact @username and click Find to select a recipient.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">3. Permissions</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAllowDownload(false);
                    setAllowReshare(false);
                  }}
                  className={`px-3 py-2 rounded-[8px] border text-xs font-medium transition-colors cursor-pointer ${
                    isViewOnly
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#0B0E14] border-white/10 text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  View Only
                </button>
                <button
                  type="button"
                  onClick={() => setAllowDownload((v) => !v)}
                  className={`px-3 py-2 rounded-[8px] border text-xs font-medium transition-colors cursor-pointer ${
                    allowDownload
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#0B0E14] border-white/10 text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setAllowReshare((v) => !v)}
                  className={`px-3 py-2 rounded-[8px] border text-xs font-medium transition-colors cursor-pointer ${
                    allowReshare
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#0B0E14] border-white/10 text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Reshare
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>4. Expiry Duration</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDurationPreset(preset.id)}
                    className={`px-2.5 py-2 rounded-[8px] border text-xs font-medium transition-colors cursor-pointer ${
                      durationPreset === preset.id
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'bg-[#0B0E14] border-white/10 text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {durationPreset === 'custom' && (
                <input
                  type="datetime-local"
                  value={customExpiry}
                  onChange={(e) => setCustomExpiry(e.target.value)}
                  className="mt-2.5 w-full h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Note (Optional)</label>
              <input
                type="text"
                value={shareNote}
                onChange={(e) => setShareNote(e.target.value)}
                placeholder="Optional message..."
                className="w-full h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-[8px] bg-[#0B0E14] border border-white/10 cursor-pointer hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={requirePasskey}
                onChange={(e) => setRequirePasskey(e.target.checked)}
                className="mt-0.5 accent-[#2563EB] w-4 h-4 cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <p className="font-medium text-[#F8FAFC]">Require extra temporary password (optional)</p>
                <p className="text-[#94A3B8]">
                  Off by default — recipients open directly inside their CryptoVault account. Turn on to require a separate passkey.
                </p>
              </div>
            </label>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={isSharing}
              disabled={!selectedFile || !selectedRecipient}
              icon={<Send className="w-4 h-4" />}
            >
              Share File
            </Button>
          </form>
        </Card>

        <Card
          className="2xl:col-span-7"
          title="Recent Shares"
          headerAction={
            onNavigate && (
              <Button variant="ghost" size="sm" onClick={() => onNavigate('shared-by-me')}>
                View All
              </Button>
            )
          }
        >
          <Table
            columns={columns}
            data={grants}
            rowKey={(row) => row.id}
            loading={loading}
            emptyTitle="No shares yet"
            emptyDescription="Select a file and recipient on the left to share."
          />
        </Card>
      </div>

      <Modal
        isOpen={Boolean(confirmModalGrant)}
        onClose={() => setConfirmModalGrant(null)}
        title="File Shared"
        subtitle={
          lastTempPassword
            ? 'Access granted with a unique temporary password.'
            : 'Recipient can open this file directly in Shared with Me.'
        }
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
                Manage Shares
              </Button>
            )}
          </div>
        }
      >
        {confirmModalGrant && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-[#CBD5E1] space-y-1">
                <p>
                  <strong className="text-[#F8FAFC]">{confirmModalGrant.fileName}</strong> shared with{' '}
                  <strong className="text-[#F8FAFC]">{confirmModalGrant.recipientHandle ? `@${confirmModalGrant.recipientHandle}` : confirmModalGrant.recipientEmail || confirmModalGrant.recipientName}</strong>
                </p>
                <p>
                  Permissions: {confirmModalGrant.permissionLabel} ·{' '}
                  {confirmModalGrant.expiresAt ? `Expires ${confirmModalGrant.expiresAt}` : 'Until revoked'}
                </p>
              </div>
            </div>

            {lastTempPassword && (
              <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-[#3B82F6]/40 space-y-2">
                <p className="text-xs font-medium text-[#60A5FA]">
                  Temporary Access Password (share with recipient)
                </p>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-sm font-mono text-[#F8FAFC]">{lastTempPassword}</code>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Copy className="w-3.5 h-3.5" />}
                    onClick={() => handleCopyPasskey(lastTempPassword)}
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