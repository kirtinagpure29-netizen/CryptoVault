import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button, Card, PageHeader, Table } from '../../components/ui';
import { shareApi } from '../../services/api.js';

const PERMISSION_LABELS = {
  download_decrypt: 'View & Download',
  view_verify: 'View Only (Read-Only)',
  time_limited: 'Time-Limited Access',
};

const DURATION_PRESETS = [
  { id: '1h', label: '1 Hour', hours: 1 },
  { id: '24h', label: '24 Hours', hours: 24 },
  { id: '7d', label: '7 Days', hours: 168 },
  { id: 'never', label: 'Until Revoked', hours: null },
  { id: 'custom', label: 'Custom', hours: 'custom' },
];

const generatePasskey = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => chars[Math.floor(Math.random() * chars.length)];
  return `CV-${pick()}${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}${pick()}`;
};

export function ShareWithEmailPage({ files: propFiles = [], onNavigate, isRefreshing = false }) {
  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [emailError, setEmailError] = useState('');

  const [permission, setPermission] = useState('download_decrypt');
  const [durationPreset, setDurationPreset] = useState('24h');
  const [customExpiry, setCustomExpiry] = useState('');
  const [sharePasskey, setSharePasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [message, setMessage] = useState('');
  const [includeBlockchainReceipt, setIncludeBlockchainReceipt] = useState(true);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState('');
  const [emailWarning, setEmailWarning] = useState('');
  const [copiedPasskey, setCopiedPasskey] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ctx, emailHistory] = await Promise.all([
        shareApi.getContext(),
        shareApi.listSharedByMe('email'),
      ]);
      const loadedFiles = ctx.files?.length ? ctx.files : propFiles;
      setFiles(loadedFiles);
      setSelectedFileId((prev) =>
        loadedFiles.some((f) => f.mongoId === prev) ? prev : loadedFiles[0]?.mongoId || ''
      );
      setHistory(emailHistory.shares || []);
    } catch {
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedFile = files.find((f) => f.mongoId === selectedFileId) || files[0] || null;

  const handleAddEmail = async () => {
    const normalized = emailInput.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (recipients.some((r) => r.email === normalized)) {
      setEmailError('Recipient already added.');
      return;
    }

    setEmailError('');
    try {
      const lookup = await shareApi.lookupEmail(normalized);
      setRecipients((prev) => [
        ...prev,
        {
          id: `rec-${Date.now()}`,
          email: lookup.email,
          registered: Boolean(lookup.registered),
          recipientName: lookup.recipientName,
        },
      ]);
      setEmailInput('');
    } catch (err) {
      setEmailError(err.message || 'Lookup failed.');
    }
  };

  const handleCopyPasskey = async () => {
    if (!sharePasskey) return;
    try {
      await navigator.clipboard.writeText(sharePasskey);
      setCopiedPasskey(true);
      setTimeout(() => setCopiedPasskey(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (!selectedFile || recipients.length === 0) return;

    const chosenPreset = DURATION_PRESETS.find((d) => d.id === durationPreset);
    let durationHours = null;
    let expiresAt = null;

    if (chosenPreset?.hours === 'custom') {
      if (!customExpiry) {
        setEmailError('Select a custom expiration date and time.');
        return;
      }
      expiresAt = new Date(customExpiry).toISOString();
    } else if (chosenPreset?.hours) {
      durationHours = chosenPreset.hours;
    }

    if (permission === 'time_limited' && !durationHours && !expiresAt) {
      setEmailError('Time-Limited Access requires an access duration.');
      return;
    }

    const cleanPasskey = sharePasskey.trim();
    if (cleanPasskey && cleanPasskey.length < 4) {
      setEmailError('Share Passkey must be at least 4 characters.');
      return;
    }

    setSending(true);
    setSendSuccess('');
    setEmailWarning('');
    setEmailError('');

    try {
      const res = await shareApi.sendEmailShares({
        fileMongoId: selectedFile.mongoId,
        emails: recipients.map((r) => r.email),
        permission,
        durationHours,
        expiresAt,
        sharePasskey: cleanPasskey,
        message,
        includeBlockchainReceipt,
      });

      if (res?.shares?.length) {
        setHistory((prev) => [...res.shares, ...prev]);
      }
      if (res?.emailWarning) setEmailWarning(res.emailWarning);
      setSendSuccess(
        `Shared with ${recipients.length} recipient(s).${
          cleanPasskey ? ' Share Passkey was NOT included in the email — send it privately.' : ''
        }`
      );
      setRecipients([]);
      setMessage('');
    } catch (err) {
      setEmailError(err.message || 'Failed to dispatch share.');
    } finally {
      setSending(false);
    }
  };

  const columns = [
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-[#F3F4F6] truncate max-w-[180px]">{row.fileName}</p>
          <p className="text-xs text-[#9CA3AF] font-mono-tabular">{row.sentAt}</p>
        </div>
      ),
    },
    {
      key: 'recipientEmail',
      header: 'Recipient',
      render: (row) => (
        <div>
          <p className="text-sm text-[#F3F4F6]">{row.recipientEmail}</p>
          <p className="text-xs text-[#9CA3AF]">{row.passkeyProtected ? 'Passkey Locked' : 'Account Auth'}</p>
        </div>
      ),
    },
    {
      key: 'permission',
      header: 'Permission',
      render: (row) => (
        <span className="text-xs font-medium text-[#3B82F6]">
          {PERMISSION_LABELS[row.permission] || row.permission}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (row) => (
        <span className="text-xs font-medium text-[#9CA3AF] capitalize">{row.status}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Out-of-Band Email Invitation"
        title="Share via Email"
        description="Send encrypted access notifications by email while keeping the Share Passkey out-of-band for enterprise-grade security."
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin' : ''}`} />}
            onClick={loadData}
          >
            Refresh
          </Button>
        }
      />

      {sendSuccess && (
        <div className="p-3.5 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-sm text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{sendSuccess}</span>
        </div>
      )}

      {emailWarning && (
        <div className="p-3.5 rounded-[10px] bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-sm text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{emailWarning}</span>
        </div>
      )}

      {emailError && (
        <div className="p-3.5 rounded-[10px] bg-red-500/10 border border-red-500/30 text-sm text-red-400">
          {emailError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <Card className="xl:col-span-5">
          <form onSubmit={handleDispatch} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">1. File to Share</label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#2563EB]"
              >
                {files.length === 0 ? (
                  <option value="">No uploaded files</option>
                ) : (
                  files.map((f) => (
                    <option key={f.mongoId} value={f.mongoId}>
                      {f.fileName} ({f.sizeLabel})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">2. Recipient Email(s)</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddEmail();
                    }
                  }}
                  placeholder="teammate@gmail.com"
                  className="flex-1 h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                />
                <Button type="button" variant="secondary" leftIcon={<Plus className="w-4 h-4" />} onClick={handleAddEmail}>
                  Add
                </Button>
              </div>
              {recipients.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {recipients.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between px-3 py-2 rounded-[8px] bg-[#0E1117] border border-white/[0.08]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F3F4F6] truncate">{rec.email}</p>
                        <p className="text-[11px] text-[#9CA3AF]">
                          {rec.registered ? 'Verified CryptoVault user' : 'Pending registration'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecipients((prev) => prev.filter((item) => item.id !== rec.id))}
                        className="p-1 text-[#9CA3AF] hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">3. Permission</label>
              <div className="grid grid-cols-1 gap-2">
                {Object.keys(PERMISSION_LABELS).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPermission(key)}
                    className={[
                      'w-full text-left px-3 py-2.5 rounded-[8px] border text-xs font-medium transition-colors',
                      permission === key
                        ? 'bg-[#0E1117] border-[#2563EB] text-[#F3F4F6]'
                        : 'bg-[#0E1117]/60 border-white/[0.08] text-[#9CA3AF]',
                    ].join(' ')}
                  >
                    {PERMISSION_LABELS[key]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>4. Access Duration</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDurationPreset(preset.id)}
                    className={[
                      'px-2.5 py-1.5 rounded-[8px] border text-xs font-medium transition-colors',
                      durationPreset === preset.id
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'bg-[#0E1117] border-white/[0.08] text-[#9CA3AF]',
                    ].join(' ')}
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
                  className="mt-2 w-full h-10 px-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6]"
                />
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#9CA3AF] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>5. Separate Share Passkey (Out-of-Band)</span>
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
                  placeholder="Optional passkey required to open file"
                  autoComplete="new-password"
                  className="w-full h-10 pl-3 pr-20 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {sharePasskey && (
                    <button type="button" onClick={handleCopyPasskey} className="p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6]">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button type="button" onClick={() => setShowPasskey((v) => !v)} className="p-1.5 text-[#9CA3AF] hover:text-[#F3F4F6]">
                    {showPasskey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              {copiedPasskey && <p className="text-[11px] text-emerald-400 mt-1">Passkey copied to clipboard.</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">Email Message (Optional)</label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Add instructions (never put the passkey in the email message)..."
                className="w-full p-3 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer">
              <input
                type="checkbox"
                checked={includeBlockchainReceipt}
                onChange={(e) => setIncludeBlockchainReceipt(e.target.checked)}
                className="rounded border-white/20"
              />
              <span>Include SHA-256 integrity anchor in notification email</span>
            </label>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={sending}
              disabled={!selectedFile || recipients.length === 0}
              leftIcon={<Send className="w-4 h-4" />}
            >
              Send Encrypted Invite
            </Button>
          </form>
        </Card>

        <Card className="xl:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">Email Dispatches</h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">Recent shares sent via email invitation.</p>
            </div>
            {onNavigate && (
              <Button variant="ghost" size="sm" onClick={() => onNavigate('shared-by-me')}>
                Manage All
              </Button>
            )}
          </div>

          <Table
            columns={columns}
            data={history}
            emptyState={
              <div className="text-center py-10 space-y-2">
                <Mail className="w-7 h-7 text-[#3B82F6] mx-auto" />
                <p className="text-sm font-medium text-[#F3F4F6]">No email shares dispatched yet</p>
                <p className="text-xs text-[#9CA3AF]">Add recipient emails on the left to send an encrypted invitation.</p>
              </div>
            }
          />
        </Card>
      </div>
    </div>
  );
}

export default ShareWithEmailPage;