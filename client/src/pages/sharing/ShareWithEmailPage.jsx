import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { Button, Card, PageHeader, Table } from '../../components/ui';
import { shareApi } from '../../services/api.js';

const DURATION_PRESETS = [
  { id: '2h', label: '2 Hours', hours: 2 },
  { id: '1d', label: '1 Day', hours: 24 },
  { id: '2d', label: '2 Days', hours: 48 },
  { id: 'custom', label: 'Custom', hours: 'custom' },
];

export function ShareWithEmailPage({ files: propFiles = [], onNavigate, isRefreshing = false }) {
  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [emailError, setEmailError] = useState('');

  const [allowDownload, setAllowDownload] = useState(true);
  const [allowReshare, setAllowReshare] = useState(false);
  const [durationPreset, setDurationPreset] = useState('1d');
  const [customExpiry, setCustomExpiry] = useState('');
  const [message, setMessage] = useState('');

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [issuedList, setIssuedList] = useState([]);
  const [emailWarning, setEmailWarning] = useState('');
  const [copiedId, setCopiedId] = useState(null);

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
  }, [propFiles.length]);

  const selectedFile = files.find((f) => f.mongoId === selectedFileId) || files[0] || null;
  const isViewOnly = !allowDownload && !allowReshare;

  const handleSelectViewOnly = () => {
    setAllowDownload(false);
    setAllowReshare(false);
  };

  const handleAddEmail = async () => {
    const normalized = emailInput.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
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
        },
      ]);
      setEmailInput('');
    } catch (err) {
      setEmailError(err.message || 'Could not verify email.');
    }
  };

  const handleCopy = async (id, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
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
        setEmailError('Select a custom expiry date and time.');
        return;
      }
      expiresAt = new Date(customExpiry).toISOString();
    } else if (chosenPreset?.hours) {
      durationHours = chosenPreset.hours;
    }

    setSending(true);
    setIssuedList([]);
    setEmailWarning('');
    setEmailError('');

    try {
      const res = await shareApi.sendEmailShares({
        fileMongoId: selectedFile.mongoId,
        emails: recipients.map((r) => r.email),
        permissions: {
          viewOnly: isViewOnly,
          edit: false,
          download: allowDownload,
          reshare: allowReshare,
        },
        durationHours,
        expiresAt,
        message,
        includeBlockchainReceipt: false,
      });

      if (res?.shares?.length) {
        setHistory((prev) => [...res.shares, ...prev]);
      }
      if (res?.issuedCredentials?.length) {
        setIssuedList(res.issuedCredentials);
      }
      if (res?.emailWarning) setEmailWarning(res.emailWarning);
      setRecipients([]);
      setMessage('');
    } catch (err) {
      setEmailError(err.message || 'Failed to share file via email.');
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
          <p className="text-sm font-medium text-[#F8FAFC] truncate max-w-[180px]">{row.fileName}</p>
          <p className="text-xs text-[#94A3B8]">{row.sentAt}</p>
        </div>
      ),
    },
    {
      key: 'recipientEmail',
      header: 'Recipient',
      render: (row) => <span className="text-sm text-[#F8FAFC]">{row.recipientEmail}</span>,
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
          {row.expiresAt || 'Until revoked'}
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
        title="Share with Email"
        description="Send time-limited file access with an auto-generated temporary password."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin' : ''}`} />}
            onClick={loadData}
          >
            Refresh
          </Button>
        }
      />

      {issuedList.length > 0 && (
        <div className="p-4 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Email sent with unique temporary password(s)</span>
          </div>
          <div className="space-y-1.5">
            {issuedList.map((item) => (
              <div
                key={item.shareId}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-[8px] bg-[#0B0E14] border border-white/10 text-xs"
              >
                <span className="text-[#CBD5E1] truncate">{item.recipientEmail}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <code className="font-mono text-[#60A5FA]">{item.temporaryPassword}</code>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.shareId, item.temporaryPassword)}
                    className="text-[#94A3B8] hover:text-[#F8FAFC]"
                    aria-label="Copy temporary password"
                  >
                    {copiedId === item.shareId ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {emailWarning && (
        <div className="p-3.5 rounded-[10px] bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-sm text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{emailWarning}</span>
        </div>
      )}

      {emailError && (
        <div className="p-3.5 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#F87171]">
          {emailError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <Card className="xl:col-span-5">
          <form onSubmit={handleDispatch} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">1. Select File</label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#3B82F6]"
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
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">2. Recipient Email(s)</label>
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
                  placeholder="receiver@gmail.com"
                  className="flex-1 h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                />
                <Button type="button" variant="secondary" icon={<Plus className="w-4 h-4" />} onClick={handleAddEmail}>
                  Add
                </Button>
              </div>
              {recipients.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {recipients.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between px-3 py-2 rounded-[8px] bg-[#0B0E14] border border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F8FAFC] truncate">{rec.email}</p>
                        <p className="text-[11px] text-[#94A3B8]">
                          {rec.registered ? 'Registered user' : 'Email invite'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecipients((prev) => prev.filter((item) => item.id !== rec.id))}
                        className="p-1 text-[#94A3B8] hover:text-[#F87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">3. Permissions</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleSelectViewOnly}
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
              <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                {isViewOnly
                  ? 'Receiver can only view the file inside CryptoVault.'
                  : `Receiver can View${allowDownload ? ', Download' : ''}${allowReshare ? ', Reshare' : ''}.`}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>4. Expiry Duration</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                  className="mt-2 w-full h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Note (Optional)</label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Optional note for recipient..."
                className="w-full p-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <p className="text-[11px] text-[#94A3B8]">
              A unique temporary access password will be generated and emailed automatically to each recipient.
            </p>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={sending}
              disabled={!selectedFile || recipients.length === 0}
              icon={<Send className="w-4 h-4" />}
            >
              Send File via Email
            </Button>
          </form>
        </Card>

        <Card
          className="xl:col-span-7"
          title="Sent Email Shares"
          headerAction={
            onNavigate && (
              <Button variant="ghost" size="sm" onClick={() => onNavigate('shared-by-me')}>
                Manage All
              </Button>
            )
          }
        >
          <Table
            columns={columns}
            data={history}
            rowKey={(row) => row.id}
            loading={loading}
            emptyTitle="No email shares sent yet"
            emptyDescription="Add a recipient email on the left to share a file."
          />
        </Card>
      </div>
    </div>
  );
}

export default ShareWithEmailPage;