import React, { useEffect, useMemo, useState } from 'react';
import {
  FileLock2,
  KeyRound,
  Search,
  Share2,
  ShieldCheck,
  UserCheck,
  Copy,
  Check,
  CalendarClock,
  Lock,
  AlertCircle,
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

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function truncateMiddle(value = '', start = 8, end = 6) {
  if (value.length <= start + end + 3) return value;
  return `${value.slice(0, start)}...${value.slice(-end)}`;
}

const PERMISSION_META = {
  download_decrypt: {
    label: 'Download & Decrypt',
    description: 'Recipient can unwrap AES key, verify SHA-256, and download.',
  },
  view_verify: {
    label: 'Verify & Read-Only',
    description: 'Recipient can verify integrity and preview inside vault.',
  },
  time_limited: {
    label: 'Time-Limited Access',
    description: 'Key grant automatically expires on the selected date.',
  },
};

export function ShareFilePage({ files: propFiles = [], onNavigate, isRefreshing = false }) {
  const [files, setFiles] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [fileQuery, setFileQuery] = useState('');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [selectedFileId, setSelectedFileId] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [permission, setPermission] = useState('download_decrypt');
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [shareNote, setShareNote] = useState('');
  const [isWrapping, setIsWrapping] = useState(false);
  const [confirmModalGrant, setConfirmModalGrant] = useState(null);
  const [copiedWrappedKey, setCopiedWrappedKey] = useState(false);

  const loadContext = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await shareApi.getContext();
      const loadedFiles = data.files || [];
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
      setErrorMsg(err.message || 'Failed to load vault files and recipients.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContext();
  }, [propFiles.length]);

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.extension.toLowerCase().includes(q) ||
        f.driveFileId.toLowerCase().includes(q)
    );
  }, [files, fileQuery]);

  const filteredRecipients = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return recipients;
    return recipients.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
    );
  }, [recipients, recipientQuery]);

  const selectedFile = files.find((f) => f.mongoId === selectedFileId) || files[0] || null;
  const selectedRecipient =
    recipients.find((r) => r.id === selectedRecipientId) || recipients[0] || null;

  const handleWrapAndShare = async (e) => {
    e.preventDefault();
    if (!selectedFile || !selectedRecipient) return;

    setIsWrapping(true);
    setErrorMsg('');
    try {
      const res = await shareApi.createShare({
        fileMongoId: selectedFile.mongoId,
        recipientId: selectedRecipient.id,
        permission,
        expiresAt: permission === 'time_limited' ? expiryDate : null,
        note: shareNote,
      });
      if (res?.grant) {
        setGrants((prev) => [res.grant, ...prev]);
        setConfirmModalGrant(res.grant);
        setShareNote('');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not share file.');
    } finally {
      setIsWrapping(false);
    }
  };

  const handleCopyWrappedKey = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWrappedKey(true);
      window.setTimeout(() => setCopiedWrappedKey(false), 1600);
    } catch {
      // Clipboard fallback
    }
  };

  const grantColumns = [
    {
      key: 'file',
      header: 'Shared File',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-medium text-[#F3F4F6] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">{row.sharedAt}</p>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Recipient',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="text-sm text-[#F3F4F6]">{row.recipientName}</p>
          <p className="text-xs text-[#A1A1B8]">{row.recipientEmail}</p>
        </div>
      ),
    },
    {
      key: 'wrappedKey',
      header: 'Wrapped AES Key',
      render: (row) => (
        <span className="text-xs font-mono-tabular text-[#06B6D4] whitespace-nowrap">
          {row.wrappedAesKeyPreview}
        </span>
      ),
    },
    {
      key: 'permission',
      header: 'Access Rule',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-medium text-[#F3F4F6]">
            {PERMISSION_META[row.permission]?.label || row.permission}
          </p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">
            {row.expiresAt ? `Expires ${row.expiresAt}` : 'No expiry'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'State',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4] whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{row.status === 'active' ? 'Active Grant' : row.status}</span>
        </span>
      ),
    },
  ];

  if (isRefreshing || loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Share File"
          description="Loading your uploaded vault files and registered recipients from MongoDB..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Share File"
        description="Wrap a file's AES-256-GCM encryption key using the recipient's RSA-OAEP Public Key. Your original file passkey is never shared."
      />

      {errorMsg && (
        <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(248,113,113,0.40)] flex items-center gap-2.5 text-sm text-[#F87171]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleWrapAndShare} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F3F4F6]">1. Select Encrypted Vault File</h2>
                <p className="text-xs text-[#A1A1B8]">
                  Real encrypted files uploaded to your CryptoVault storage.
                </p>
              </div>
              <div className="w-full sm:w-56">
                <Input
                  aria-label="Filter encrypted files"
                  placeholder="Search file..."
                  value={fileQuery}
                  onChange={(e) => setFileQuery(e.target.value)}
                  leftIcon={<Search className="w-4 h-4" />}
                />
              </div>
            </div>

            {filteredFiles.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[#1B1C2E]/60 border border-[rgba(168,85,247,0.16)] text-center space-y-3">
                <FileLock2 className="w-7 h-7 text-[#A855F7] mx-auto" />
                <p className="text-sm font-medium text-[#F3F4F6]">
                  {files.length === 0 ? 'No files uploaded to your vault yet' : 'No files match your search'}
                </p>
                <p className="text-xs text-[#A1A1B8]">
                  {files.length === 0
                    ? 'Upload a file in File Management first to share it securely.'
                    : 'Clear your search query to see your uploaded files.'}
                </p>
                {files.length === 0 && onNavigate && (
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('upload')}>
                    Go to File Upload
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-1">
                {filteredFiles.map((file) => {
                  const isSelected = file.mongoId === selectedFile?.mongoId;
                  return (
                    <button
                      key={file.mongoId}
                      type="button"
                      onClick={() => setSelectedFileId(file.mongoId)}
                      className={[
                        'w-full text-left p-3.5 rounded-[12px] border transition-all duration-150 flex items-center justify-between gap-4',
                        isSelected
                          ? 'bg-[#1B1C2E] border-[#A855F7]/70 shadow-[0_0_20px_rgba(168,85,247,0.18)]'
                          : 'bg-[#1B1C2E]/55 border-[rgba(168,85,247,0.16)] hover:border-[rgba(168,85,247,0.40)]',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-[10px] bg-[#24243B] border border-[rgba(168,85,247,0.22)] flex items-center justify-center shrink-0">
                          <FileLock2 className={isSelected ? 'w-4 h-4 text-[#06B6D4]' : 'w-4 h-4 text-[#A855F7]'} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F3F4F6] truncate">{file.name}</p>
                          <p className="text-xs text-[#A1A1B8] tabular-nums truncate">
                            {file.extension} · {formatBytes(file.size)} · Drive {truncateMiddle(file.driveFileId, 6, 4)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono-tabular text-[#A1A1B8] hidden sm:inline shrink-0">
                        {truncateMiddle(file.integrityRoot, 6, 6)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F3F4F6]">2. Select Recipient & Public Key</h2>
                <p className="text-xs text-[#A1A1B8]">
                  Only the selected recipient&apos;s Private Key can unwrap the shared key.
                </p>
              </div>
              <div className="w-full sm:w-56">
                <Input
                  aria-label="Search registered recipients"
                  placeholder="Search name or email..."
                  value={recipientQuery}
                  onChange={(e) => setRecipientQuery(e.target.value)}
                  leftIcon={<Search className="w-4 h-4" />}
                />
              </div>
            </div>

            {filteredRecipients.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[#1B1C2E]/60 border border-[rgba(168,85,247,0.16)] text-center space-y-3">
                <UserCheck className="w-7 h-7 text-[#06B6D4] mx-auto" />
                <p className="text-sm font-medium text-[#F3F4F6]">
                  {recipients.length === 0
                    ? 'No other registered users in database yet'
                    : 'No matching recipients'}
                </p>
                <p className="text-xs text-[#A1A1B8]">
                  {recipients.length === 0
                    ? 'You can register another account or invite an external recipient via Share with Email.'
                    : 'Try another name or email.'}
                </p>
                {recipients.length === 0 && onNavigate && (
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('share-with-email')}>
                    Use Share with Email
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredRecipients.map((recipient) => {
                  const isSelected = recipient.id === selectedRecipient?.id;
                  return (
                    <button
                      key={recipient.id}
                      type="button"
                      onClick={() => setSelectedRecipientId(recipient.id)}
                      className={[
                        'text-left p-3.5 rounded-[12px] border transition-all duration-150 space-y-2',
                        isSelected
                          ? 'bg-[#1B1C2E] border-[#06B6D4]/75 shadow-[0_0_18px_rgba(6,182,212,0.16)]'
                          : 'bg-[#1B1C2E]/55 border-[rgba(168,85,247,0.16)] hover:border-[rgba(168,85,247,0.40)]',
                      ].join(' ')}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F3F4F6] truncate">{recipient.name}</p>
                          <p className="text-xs text-[#A1A1B8] truncate">{recipient.email}</p>
                        </div>
                        <UserCheck
                          className={isSelected ? 'w-4 h-4 text-[#06B6D4] shrink-0' : 'w-4 h-4 text-[#A1A1B8]/60 shrink-0'}
                        />
                      </div>
                      <p className="text-[11px] font-mono-tabular text-[#A1A1B8] truncate">
                        {recipient.publicKeyAlgorithm} · {recipient.publicKeyFingerprint}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card selected className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">3. Permissions & Key Wrapping</h2>
              <p className="text-xs text-[#A1A1B8]">Configure access rules before wrapping the AES-256-GCM key.</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#A1A1B8]">Access Permission Level</label>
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
                          ? 'bg-[#1B1C2E] border-[#A855F7]/70'
                          : 'bg-[#1B1C2E]/45 border-[rgba(168,85,247,0.16)] hover:border-[rgba(168,85,247,0.38)]',
                      ].join(' ')}
                    >
                      <p className="text-sm font-medium text-[#F3F4F6]">{meta.label}</p>
                      <p className="mt-0.5 text-xs text-[#A1A1B8]">{meta.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {permission === 'time_limited' && (
              <Input
                type="date"
                label="Access Expiry Date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                leftIcon={<CalendarClock className="w-4 h-4" />}
              />
            )}

            <Input
              label="Optional Audit Note"
              placeholder="e.g., For Q4 smart contract compliance check"
              value={shareNote}
              onChange={(e) => setShareNote(e.target.value)}
              helperText="Stored in sharing activity logs (never exposed in cloud Drive)."
            />

            <div className="pt-4 border-t border-[rgba(168,85,247,0.18)] space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Selected File</span>
                <span className="font-medium text-[#F3F4F6] truncate max-w-[200px]">
                  {selectedFile ? selectedFile.name : 'None selected'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Recipient</span>
                <span className="font-medium text-[#F3F4F6] truncate max-w-[200px]">
                  {selectedRecipient ? selectedRecipient.name : 'None selected'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Public Key</span>
                <span className="font-mono-tabular text-[#06B6D4]">
                  {selectedRecipient ? truncateMiddle(selectedRecipient.publicKeyFingerprint, 14, 6) : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Key Protection</span>
                <span className="text-[#F3F4F6] flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-[#A855F7]" />
                  RSA-OAEP Key Wrap
                </span>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isWrapping}
              disabled={!selectedFile || !selectedRecipient}
              leftIcon={<Share2 className="w-4 h-4" />}
              className="w-full"
            >
              Wrap AES Key & Share File
            </Button>
          </Card>
        </div>
      </form>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F3F4F6]">Recent Key-Wrapped Grants</h2>
            <p className="text-xs text-[#A1A1B8]">
              Each recipient receives an isolated RSA-OAEP wrapped copy of the AES file key.
            </p>
          </div>
          <span className="text-xs text-[#A1A1B8] tabular-nums">{grants.length} grant(s)</span>
        </div>

        <Table
          columns={grantColumns}
          data={grants}
          rowKey={(row) => row.id}
          onRowClick={(row) => setConfirmModalGrant(row)}
          emptyState={
            <Card className="text-center py-10 space-y-2">
              <Share2 className="w-7 h-7 text-[#A855F7] mx-auto" />
              <p className="text-sm font-medium text-[#F3F4F6]">No files shared yet</p>
              <p className="text-xs text-[#A1A1B8]">
                Select a file and recipient above to create your first encrypted share grant.
              </p>
            </Card>
          }
        />
      </section>

      <Modal
        isOpen={Boolean(confirmModalGrant)}
        onClose={() => setConfirmModalGrant(null)}
        title="Encrypted File Shared"
        subtitle={confirmModalGrant ? `Grant ${confirmModalGrant.id} · ${confirmModalGrant.sharedAt}` : undefined}
        footer={<Button variant="primary" onClick={() => setConfirmModalGrant(null)}>Done</Button>}
      >
        {confirmModalGrant && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.35)]">
              <KeyRound className="w-5 h-5 text-[#06B6D4] shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-[#F3F4F6]">AES-256-GCM key wrapped with recipient Public Key</p>
                <p className="mt-0.5 text-xs text-[#A1A1B8]">
                  Only {confirmModalGrant.recipientName} can unwrap this key using their encrypted Private Key.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] flex items-center justify-between gap-3">
                <span className="text-xs text-[#A1A1B8]">File Name</span>
                <span className="font-medium text-[#F3F4F6] truncate">{confirmModalGrant.fileName}</span>
              </div>

              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] flex items-center justify-between gap-3">
                <span className="text-xs text-[#A1A1B8]">Recipient Email</span>
                <span className="text-xs text-[#F3F4F6]">{confirmModalGrant.recipientEmail}</span>
              </div>

              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#A1A1B8]">Wrapped AES Key Payload</span>
                  <button
                    type="button"
                    onClick={() => handleCopyWrappedKey(confirmModalGrant.wrappedAesKeyPreview)}
                    className="inline-flex items-center gap-1 text-xs text-[#06B6D4] hover:text-[#F3F4F6]"
                  >
                    {copiedWrappedKey ? (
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
                <p className="text-xs font-mono-tabular text-[#06B6D4] break-all">
                  {confirmModalGrant.wrappedAesKeyPreview}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}