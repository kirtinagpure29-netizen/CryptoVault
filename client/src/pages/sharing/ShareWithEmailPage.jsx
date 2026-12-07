import React, { useEffect, useState } from 'react';
import {
  MailPlus,
  SearchCheck,
  ShieldCheck,
  AlertCircle,
  Trash2,
  Send,
  FileLock2,
  KeyRound,
  Copy,
  Check,
  Lock,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Table,
} from '../../components/ui';
import { shareApi } from '../../services/api.js';

const PERMISSION_LABELS = {
  download_decrypt: 'Download & Decrypt',
  view_verify: 'Verify & Read-Only',
  time_limited: 'Time-Limited Access',
};

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function ShareWithEmailPage({ files: propFiles = [], onNavigate, isRefreshing = false }) {
  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [recipients, setRecipients] = useState([]);
  const [permission, setPermission] = useState('download_decrypt');
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [message, setMessage] = useState('');
  const [includeBlockchainReceipt, setIncludeBlockchainReceipt] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [receiptModalRecords, setReceiptModalRecords] = useState(null);
  const [emailWarning, setEmailWarning] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ctx, emailHistory] = await Promise.all([
        shareApi.getContext(),
        shareApi.listSharedByMe('email'),
      ]);
      const loadedFiles = ctx.files || [];
      setFiles(loadedFiles);
      setSelectedFileId((prev) =>
        loadedFiles.some((f) => f.mongoId === prev) ? prev : loadedFiles[0]?.mongoId || ''
      );
      setHistory(emailHistory.shares || []);
    } catch (err) {
      setEmailError(err.message || 'Could not load vault files.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [propFiles.length]);

  const selectedFile = files.find((f) => f.mongoId === selectedFileId) || files[0] || null;

  const handleAddEmail = async () => {
    const normalized = emailInput.trim().toLowerCase();
    if (!normalized) {
      setEmailError('Please enter a recipient email address.');
      return;
    }
    if (!isValidEmail(normalized)) {
      setEmailError('Enter a valid email format (e.g., name@domain.com).');
      return;
    }
    if (recipients.some((r) => r.email === normalized)) {
      setEmailError('This email is already added to the recipient list.');
      return;
    }

    setIsLookingUp(true);
    setEmailError('');
    try {
      const lookup = await shareApi.lookupEmail(normalized);
      setRecipients((prev) => [
        ...prev,
        {
          id: `rec-${Date.now()}`,
          email: lookup.email,
          registered: Boolean(lookup.registered),
          publicKeyFingerprint: lookup.publicKeyFingerprint || null,
        },
      ]);
      setEmailInput('');
    } catch (err) {
      setEmailError(err.message || 'Could not verify recipient email.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleRemoveRecipient = (id) => {
    setRecipients((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSendInvites = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setEmailError('Upload a file first before sharing.');
      return;
    }
    if (recipients.length === 0) {
      setEmailError('Add at least one recipient email before sending.');
      return;
    }

    setIsSending(true);
    setEmailError('');
    setEmailWarning('');
    try {
      const res = await shareApi.sendEmailShares({
        fileMongoId: selectedFile.mongoId,
        emails: recipients.map((r) => r.email),
        permission,
        expiresAt: permission === 'time_limited' ? expiryDate : null,
        message,
        includeBlockchainReceipt,
      });

      const created = res.records || [];
      setHistory((prev) => [...created, ...prev]);
      setReceiptModalRecords(created);
      if (res.emailWarning) setEmailWarning(res.emailWarning);
      setRecipients([]);
      setMessage('');
    } catch (err) {
      setEmailError(err.message || 'Failed to dispatch encrypted share.');
    } finally {
      setIsSending(false);
    }
  };

  const handleCopyReceipt = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard fallback
    }
  };

  const columns = [
    {
      key: 'file',
      header: 'Encrypted File',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-medium text-[#F3F4F6] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">{row.sentAt}</p>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Recipient Email',
      render: (row) => <span className="text-sm text-[#F3F4F6]">{row.recipientEmail}</span>,
    },
    {
      key: 'keyStatus',
      header: 'Key Protection',
      render: (row) => (
        <span
          className={[
            'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
            row.keyStatus.startsWith('Key Wrapped') ? 'text-[#06B6D4]' : 'text-[#A855F7]',
          ].join(' ')}
        >
          {row.keyStatus.startsWith('Key Wrapped') ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{row.keyStatus}</span>
        </span>
      ),
    },
    {
      key: 'permission',
      header: 'Permission',
      render: (row) => (
        <span className="text-xs text-[#F3F4F6] whitespace-nowrap">
          {PERMISSION_LABELS[row.permission] || row.permission}
        </span>
      ),
    },
    {
      key: 'receipt',
      header: 'Receipt Digest',
      align: 'right',
      render: (row) => (
        <span className="text-xs font-mono-tabular text-[#A1A1B8] whitespace-nowrap">
          {row.receiptHash}
        </span>
      ),
    },
  ];

  if (isRefreshing || loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Share with Email"
          description="Loading your vault files and email share records..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Share with Email"
        description="Look up recipient Public Keys by email address and dispatch encrypted access invitations without ever sending plaintext files or passkeys."
      />

      <form onSubmit={handleSendInvites} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">1. Choose Encrypted File to Send</h2>
              <p className="text-xs text-[#A1A1B8]">
                The email contains a secure vault pointer and wrapped AES key—never the raw file.
              </p>
            </div>

            {files.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[#1B1C2E]/60 border border-[rgba(168,85,247,0.16)] text-center space-y-3">
                <FileLock2 className="w-7 h-7 text-[#A855F7] mx-auto" />
                <p className="text-sm font-medium text-[#F3F4F6]">No encrypted files available</p>
                <p className="text-xs text-[#A1A1B8]">Upload a file in Member 2 before sharing via email.</p>
                {onNavigate && (
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('upload')}>
                    Go to File Upload
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                {files.map((file) => {
                  const active = file.mongoId === selectedFile?.mongoId;
                  return (
                    <button
                      key={file.mongoId}
                      type="button"
                      onClick={() => setSelectedFileId(file.mongoId)}
                      className={[
                        'w-full text-left p-3.5 rounded-[12px] border transition-all duration-150 flex items-center justify-between gap-3',
                        active
                          ? 'bg-[#1B1C2E] border-[#A855F7]/70 shadow-[0_0_20px_rgba(168,85,247,0.18)]'
                          : 'bg-[#1B1C2E]/55 border-[rgba(168,85,247,0.16)] hover:border-[rgba(168,85,247,0.40)]',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-[10px] bg-[#24243B] border border-[rgba(168,85,247,0.22)] flex items-center justify-center shrink-0">
                          <FileLock2 className={active ? 'w-4 h-4 text-[#06B6D4]' : 'w-4 h-4 text-[#A855F7]'} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F3F4F6] truncate">{file.name}</p>
                          <p className="text-xs text-[#A1A1B8] tabular-nums">
                            {file.extension} · {formatBytes(file.size)} · SHA-256 {file.integrityRoot}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">
                2. Add Recipient Emails & Verify Public Keys
              </h2>
              <p className="text-xs text-[#A1A1B8]">
                Registered emails auto-wrap the AES key immediately; external emails receive a key-registration invite.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <div className="flex-1 w-full">
                <Input
                  type="email"
                  aria-label="Recipient email address"
                  placeholder="Enter registered or external email..."
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddEmail();
                    }
                  }}
                  error={emailError}
                  leftIcon={<MailPlus className="w-4 h-4" />}
                />
              </div>
              <Button
                variant="cyan"
                size="md"
                loading={isLookingUp}
                onClick={handleAddEmail}
                leftIcon={<SearchCheck className="w-4 h-4" />}
              >
                Lookup & Add
              </Button>
            </div>

            <div className="space-y-2.5 pt-1">
              {recipients.length === 0 ? (
                <div className="p-4 rounded-[12px] bg-[#1B1C2E]/60 border border-[rgba(168,85,247,0.14)] text-xs text-[#A1A1B8] text-center">
                  No recipient emails added yet. Enter an email above to verify its Public Key in MongoDB.
                </div>
              ) : (
                recipients.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-[#F3F4F6] truncate">{rec.email}</p>
                      <p className="text-xs font-mono-tabular flex items-center gap-1.5">
                        {rec.registered ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
                            <span className="text-[#06B6D4] truncate">
                              Public Key Found · {rec.publicKeyFingerprint}
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />
                            <span className="text-[#A855F7]">
                              Unregistered Email · Will activate when user registers
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveRecipient(rec.id)}
                      aria-label={`Remove ${rec.email}`}
                      className="p-2 rounded-[8px] text-[#A1A1B8] hover:text-[#F87171] hover:bg-[#24243B] transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card selected className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">3. Email Invitation & Security Rules</h2>
              <p className="text-xs text-[#A1A1B8]">
                Configure how recipients receive and verify this encrypted file.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#A1A1B8]">Permission Granted via Email</label>
              <div className="grid grid-cols-1 gap-2">
                {Object.keys(PERMISSION_LABELS).map((key) => {
                  const active = permission === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPermission(key)}
                      className={[
                        'w-full text-left px-3.5 py-2.5 rounded-[10px] border text-sm font-medium transition-colors',
                        active
                          ? 'bg-[#1B1C2E] border-[#A855F7]/70 text-[#F3F4F6]'
                          : 'bg-[#1B1C2E]/45 border-[rgba(168,85,247,0.16)] text-[#A1A1B8] hover:text-[#F3F4F6]',
                      ].join(' ')}
                    >
                      {PERMISSION_LABELS[key]}
                    </button>
                  );
                })}
              </div>
            </div>

            {permission === 'time_limited' && (
              <Input
                type="date"
                label="Expiration Date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
            )}

            <Input
              label="Optional Message to Recipients"
              placeholder="e.g., Please verify SHA-256 hash before downloading."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            <button
              type="button"
              onClick={() => setIncludeBlockchainReceipt((prev) => !prev)}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] flex items-center justify-between gap-3 text-left"
            >
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">Include Blockchain Verification Proof</p>
                <p className="text-xs text-[#A1A1B8]">
                  Attaches SHA-256 digest &amp; smart contract reference to email.
                </p>
              </div>
              <span
                className={[
                  'w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center',
                  includeBlockchainReceipt
                    ? 'bg-[#A855F7] justify-end'
                    : 'bg-[#24243B] justify-start border border-[rgba(168,85,247,0.3)]',
                ].join(' ')}
              >
                <span className="w-5 h-5 rounded-full bg-[#F3F4F6]" />
              </span>
            </button>

            <div className="pt-4 border-t border-[rgba(168,85,247,0.18)] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Selected File</span>
                <span className="font-medium text-[#F3F4F6] truncate max-w-[200px]">
                  {selectedFile ? selectedFile.name : 'None'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Recipients Queued</span>
                <span className="font-medium text-[#06B6D4] tabular-nums">{recipients.length} email(s)</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Plaintext Passkey Exposure</span>
                <span className="text-[#F3F4F6] flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-[#A855F7]" />
                  Never Shared
                </span>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSending}
              disabled={!selectedFile || recipients.length === 0}
              leftIcon={<Send className="w-4 h-4" />}
              className="w-full"
            >
              Send Encrypted Email Share
            </Button>
          </Card>
        </div>
      </form>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F3F4F6]">Sent Email Invitations</h2>
            <p className="text-xs text-[#A1A1B8]">
              Track RSA-OAEP key-wrapped deliveries and pending external invitations.
            </p>
          </div>
          <span className="text-xs text-[#A1A1B8] tabular-nums">{history.length} dispatch(es)</span>
        </div>

        <Table
          columns={columns}
          data={history}
          rowKey={(row) => row.id}
          emptyState={
            <Card className="text-center py-10 space-y-2">
              <MailPlus className="w-7 h-7 text-[#A855F7] mx-auto" />
              <p className="text-sm font-medium text-[#F3F4F6]">No email shares sent yet</p>
              <p className="text-xs text-[#A1A1B8]">
                Add a recipient email above and send your first encrypted invitation.
              </p>
            </Card>
          }
        />
      </section>

      <Modal
        isOpen={Boolean(receiptModalRecords)}
        onClose={() => setReceiptModalRecords(null)}
        title="Encrypted Email Invitations Sent"
        subtitle={
          receiptModalRecords && selectedFile
            ? `${receiptModalRecords.length} recipient(s) processed for ${selectedFile.name}`
            : undefined
        }
        footer={<Button variant="primary" onClick={() => setReceiptModalRecords(null)}>Done</Button>}
      >
        {receiptModalRecords && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.35)]">
              <KeyRound className="w-5 h-5 text-[#06B6D4] shrink-0 mt-0.5" />
              <p className="text-xs text-[#A1A1B8] leading-relaxed">
                Share permissions are saved in MongoDB. Registered recipients can view the file immediately in Shared with Me.
              </p>
            </div>

            {emailWarning && (
              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.35)] text-xs text-[#A1A1B8]">
                Note: Share grant saved in database, but SMTP email delivery reported: {emailWarning}
              </div>
            )}

            <div className="space-y-2.5">
              {receiptModalRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">{rec.recipientEmail}</p>
                    <p className="text-xs text-[#06B6D4]">{rec.keyStatus}</p>
                    <p className="text-[11px] font-mono-tabular text-[#A1A1B8]">Receipt: {rec.receiptHash}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyReceipt(rec.id, rec.receiptHash)}
                    className="inline-flex items-center gap-1 text-xs text-[#06B6D4] hover:text-[#F3F4F6] shrink-0"
                  >
                    {copiedId === rec.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}