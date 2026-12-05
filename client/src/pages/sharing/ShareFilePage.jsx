import React, { useMemo, useState } from 'react';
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

const VAULT_FILES = [
  {
    id: 'file-101',
    fileName: 'Q4_Financial_Audit_Report.pdf',
    extension: 'PDF',
    sizeBytes: 4820412,
    uploadedAt: '2026-12-03 18:42',
    driveFileId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs',
    sha256Hash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
  },
  {
    id: 'file-102',
    fileName: 'SmartContract_Deployment_Keys.docx',
    extension: 'DOCX',
    sizeBytes: 1245890,
    uploadedAt: '2026-12-03 15:18',
    driveFileId: '1H9kLmP4ZrT8wQxNvYcE2sUj6AoD5fGhJ',
    sha256Hash: '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
  },
  {
    id: 'file-103',
    fileName: 'Patient_Consent_Scan_04.png',
    extension: 'PNG',
    sizeBytes: 3190540,
    uploadedAt: '2026-12-02 21:30',
    driveFileId: '1MnO8pQrS5tUvWxY2zAbCdE6fGhIjK9Lm',
    sha256Hash: '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
  },
  {
    id: 'file-104',
    fileName: 'Architecture_Diagrams_Bundle.zip',
    extension: 'ZIP',
    sizeBytes: 18640100,
    uploadedAt: '2026-12-01 11:05',
    driveFileId: '1QpR7xYzA3mN9vKpW4tGhL8sJ2dC6fB0K',
    sha256Hash: '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce',
  },
];

const REGISTERED_RECIPIENTS = [
  {
    id: 'user-01',
    name: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@cryptovault.io',
    department: 'Security Audit',
    publicKeyAlgorithm: 'RSA-OAEP-2048',
    publicKeyFingerprint: 'SHA256:9B:4F:11:A2:88:C0:4E:D7',
  },
  {
    id: 'user-02',
    name: 'Sneha Deshmukh',
    email: 'sneha.deshmukh@cryptovault.io',
    department: 'Smart Contract Ops',
    publicKeyAlgorithm: 'RSA-OAEP-2048',
    publicKeyFingerprint: 'SHA256:3E:8D:72:F1:09:B4:6A:1C',
  },
  {
    id: 'user-03',
    name: 'Rohan Patil',
    email: 'rohan.patil@cryptovault.io',
    department: 'Compliance',
    publicKeyAlgorithm: 'RSA-OAEP-2048',
    publicKeyFingerprint: 'SHA256:C4:19:50:D8:22:7F:9A:03',
  },
  {
    id: 'user-04',
    name: 'Meera Joshi',
    email: 'meera.joshi@cryptovault.io',
    department: 'Cloud Engineering',
    publicKeyAlgorithm: 'RSA-OAEP-2048',
    publicKeyFingerprint: 'SHA256:7A:02:E6:44:15:8B:3D:F9',
  },
];

const INITIAL_GRANTS = [
  {
    id: 'grant-901',
    fileId: 'file-101',
    fileName: 'Q4_Financial_Audit_Report.pdf',
    recipientName: 'Aarav Kulkarni',
    recipientEmail: 'aarav.kulkarni@cryptovault.io',
    recipientKeyFingerprint: 'SHA256:9B:4F:11:A2:88:C0:4E:D7',
    wrappedAesKeyPreview: '0x7c9e41b0a8...d32f9a10e4',
    permission: 'download_decrypt',
    expiresAt: null,
    sharedAt: '2026-12-03 19:05',
    status: 'active',
  },
  {
    id: 'grant-902',
    fileId: 'file-102',
    fileName: 'SmartContract_Deployment_Keys.docx',
    recipientName: 'Sneha Deshmukh',
    recipientEmail: 'sneha.deshmukh@cryptovault.io',
    recipientKeyFingerprint: 'SHA256:3E:8D:72:F1:09:B4:6A:1C',
    wrappedAesKeyPreview: '0x41a0d882f9...91c34b77a2',
    permission: 'time_limited',
    expiresAt: '2026-12-10',
    sharedAt: '2026-12-03 16:12',
    status: 'active',
  },
];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function truncateMiddle(value, start = 8, end = 6) {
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

export function ShareFilePage({ isRefreshing = false }) {
  const [fileQuery, setFileQuery] = useState('');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [selectedFileId, setSelectedFileId] = useState(VAULT_FILES[0].id);
  const [selectedRecipientId, setSelectedRecipientId] = useState(REGISTERED_RECIPIENTS[0].id);
  const [permission, setPermission] = useState('download_decrypt');
  const [expiryDate, setExpiryDate] = useState('2026-12-15');
  const [shareNote, setShareNote] = useState('');
  const [isWrapping, setIsWrapping] = useState(false);
  const [grants, setGrants] = useState(INITIAL_GRANTS);
  const [confirmModalGrant, setConfirmModalGrant] = useState(null);
  const [copiedWrappedKey, setCopiedWrappedKey] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    if (!q) return VAULT_FILES;
    return VAULT_FILES.filter(
      (f) =>
        f.fileName.toLowerCase().includes(q) ||
        f.extension.toLowerCase().includes(q) ||
        f.driveFileId.toLowerCase().includes(q)
    );
  }, [fileQuery]);

  const filteredRecipients = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return REGISTERED_RECIPIENTS;
    return REGISTERED_RECIPIENTS.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
    );
  }, [recipientQuery]);

  const selectedFile = VAULT_FILES.find((f) => f.id === selectedFileId) ?? VAULT_FILES[0];
  const selectedRecipient =
    REGISTERED_RECIPIENTS.find((r) => r.id === selectedRecipientId) ?? REGISTERED_RECIPIENTS[0];

  const handleWrapAndShare = async (e) => {
    e.preventDefault();
    if (!selectedFile || !selectedRecipient) return;

    setIsWrapping(true);
    try {
      const encoder = new TextEncoder();
      const rawInput = encoder.encode(
        `${selectedFile.id}:${selectedRecipient.publicKeyFingerprint}:${Date.now()}`
      );
      const digestBuffer = await window.crypto.subtle.digest('SHA-256', rawInput);
      const hex = Array.from(new Uint8Array(digestBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      const now = new Date();
      const formattedTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      const newGrant = {
        id: `grant-${Math.floor(1000 + Math.random() * 9000)}`,
        fileId: selectedFile.id,
        fileName: selectedFile.fileName,
        recipientName: selectedRecipient.name,
        recipientEmail: selectedRecipient.email,
        recipientKeyFingerprint: selectedRecipient.publicKeyFingerprint,
        wrappedAesKeyPreview: `0x${hex.slice(0, 12)}...${hex.slice(-10)}`,
        permission,
        expiresAt: permission === 'time_limited' ? expiryDate : null,
        sharedAt: formattedTime,
        status: 'active',
      };

      setGrants((prev) => [newGrant, ...prev]);
      setConfirmModalGrant(newGrant);
      setShareNote('');
    } finally {
      window.setTimeout(() => setIsWrapping(false), 250);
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
            {PERMISSION_META[row.permission].label}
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

  if (isRefreshing) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Share File"
          description="Loading encrypted vault files and registered recipient public keys..."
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

      <form onSubmit={handleWrapAndShare} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F3F4F6]">1. Select Encrypted Vault File</h2>
                <p className="text-xs text-[#A1A1B8]">
                  Encrypted files stored in Google Drive with blockchain SHA-256 hashes.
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

            <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-1">
              {filteredFiles.map((file) => {
                const isSelected = file.id === selectedFile.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedFileId(file.id)}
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
                        <p className="text-sm font-medium text-[#F3F4F6] truncate">{file.fileName}</p>
                        <p className="text-xs text-[#A1A1B8] tabular-nums truncate">
                          {file.extension} · {formatBytes(file.sizeBytes)} · Drive {truncateMiddle(file.driveFileId, 6, 4)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#A1A1B8] hidden sm:inline shrink-0">
                      {truncateMiddle(file.sha256Hash, 6, 6)}
                    </span>
                  </button>
                );
              })}
            </div>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredRecipients.map((recipient) => {
                const isSelected = recipient.id === selectedRecipient.id;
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
                      <UserCheck className={isSelected ? 'w-4 h-4 text-[#06B6D4] shrink-0' : 'w-4 h-4 text-[#A1A1B8]/60 shrink-0'} />
                    </div>
                    <p className="text-[11px] font-mono-tabular text-[#A1A1B8] truncate">
                      {recipient.publicKeyAlgorithm} · {recipient.publicKeyFingerprint}
                    </p>
                  </button>
                );
              })}
            </div>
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
                <span className="font-medium text-[#F3F4F6] truncate max-w-[200px]">{selectedFile.fileName}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Recipient</span>
                <span className="font-medium text-[#F3F4F6] truncate max-w-[200px]">{selectedRecipient.name}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1B8]">Public Key</span>
                <span className="font-mono-tabular text-[#06B6D4]">
                  {truncateMiddle(selectedRecipient.publicKeyFingerprint, 14, 6)}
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

            <Button type="submit" variant="primary" size="lg" loading={isWrapping} leftIcon={<Share2 className="w-4 h-4" />} className="w-full">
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
          <span className="text-xs text-[#A1A1B8] tabular-nums">{grants.length} active grants</span>
        </div>

        <Table columns={grantColumns} data={grants} rowKey={(row) => row.id} onRowClick={(row) => setConfirmModalGrant(row)} />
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