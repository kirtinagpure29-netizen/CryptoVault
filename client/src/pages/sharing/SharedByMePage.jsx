import React, { useMemo, useState } from 'react';
import {
  Send,
  Users,
  ShieldCheck,
  UserX,
  Search,
  Eye,
  Copy,
  Check,
  Clock,
  ArrowUpDown,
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

const INITIAL_OUTGOING_SHARES = [
  {
    id: 'out-701',
    fileName: 'Q4_Financial_Audit_Report.pdf',
    extension: 'PDF',
    sizeLabel: '4.60 MB',
    driveFileId: '1BxiMVs0...qptlbs',
    sha256Hash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    recipientName: 'Aarav Kulkarni',
    recipientEmail: 'aarav.kulkarni@cryptovault.io',
    recipientKeyFingerprint: 'SHA256:9B:4F:11:A2:88:C0:4E:D7',
    wrappedAesKeyPreview: '0x7c9e41b0a8...d32f9a10e4',
    permission: 'download_decrypt',
    sharedAt: '2026-12-03 19:05',
    expiresAt: null,
    downloadsCount: 2,
    status: 'active',
  },
  {
    id: 'out-702',
    fileName: 'SmartContract_Deployment_Keys.docx',
    extension: 'DOCX',
    sizeLabel: '1.19 MB',
    driveFileId: '1H9kLmP4...D5fGhJ',
    sha256Hash: '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
    recipientName: 'Sneha Deshmukh',
    recipientEmail: 'sneha.deshmukh@cryptovault.io',
    recipientKeyFingerprint: 'SHA256:3E:8D:72:F1:09:B4:6A:1C',
    wrappedAesKeyPreview: '0x41a0d882f9...91c34b77a2',
    permission: 'time_limited',
    sharedAt: '2026-12-03 16:12',
    expiresAt: '2026-12-10',
    downloadsCount: 1,
    status: 'active',
  },
  {
    id: 'out-703',
    fileName: 'Patient_Consent_Scan_04.png',
    extension: 'PNG',
    sizeLabel: '3.04 MB',
    driveFileId: '1MnO8pQr...IjK9Lm',
    sha256Hash: '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
    recipientName: 'Rohan Patil',
    recipientEmail: 'rohan.patil@cryptovault.io',
    recipientKeyFingerprint: 'SHA256:C4:19:50:D8:22:7F:9A:03',
    wrappedAesKeyPreview: '0x99f20c14b2...31a8d770c1',
    permission: 'view_verify',
    sharedAt: '2026-12-02 22:10',
    expiresAt: null,
    downloadsCount: 0,
    status: 'active',
  },
  {
    id: 'out-704',
    fileName: 'Board_Presentation_V2.pptx',
    extension: 'PPTX',
    sizeLabel: '8.98 MB',
    driveFileId: '1XyZ2aBc...RsT3uVw',
    sha256Hash: 'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d',
    recipientName: 'Meera Joshi',
    recipientEmail: 'meera.joshi@cryptovault.io',
    recipientKeyFingerprint: 'SHA256:7A:02:E6:44:15:8B:3D:F9',
    wrappedAesKeyPreview: '0x22c81f90e3...88b4a102f7',
    permission: 'time_limited',
    sharedAt: '2026-11-28 11:45',
    expiresAt: '2026-12-01',
    downloadsCount: 3,
    status: 'expired',
  },
  {
    id: 'out-705',
    fileName: 'Legacy_Keystore_Backup.zip',
    extension: 'ZIP',
    sizeLabel: '12.40 MB',
    driveFileId: '1AbC9dEf...UvW8xYz',
    sha256Hash: 'e7f6c011776e8db7cd330b54174fd76f7d0216b612387a5ffcfb81e6f0919683',
    recipientName: 'External Reviewer',
    recipientEmail: 'reviewer@partneraudit.org',
    recipientKeyFingerprint: 'SHA256:55:A1:70:C3:11:9E:2B:84',
    wrappedAesKeyPreview: '0x60e4a912d8...44c1b390e2',
    permission: 'download_decrypt',
    sharedAt: '2026-11-25 17:30',
    expiresAt: null,
    downloadsCount: 1,
    status: 'revoked',
  },
];

const PERMISSION_LABELS = {
  download_decrypt: 'Download & Decrypt',
  view_verify: 'Verify & Read-Only',
  time_limited: 'Time-Limited Access',
};

const STATUS_META = {
  active: {
    label: 'Active Grant',
    colorClass: 'text-[#06B6D4]',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />,
  },
  expired: {
    label: 'Expired',
    colorClass: 'text-[#A855F7]',
    icon: <Clock className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />,
  },
  revoked: {
    label: 'Revoked',
    colorClass: 'text-[#F87171]',
    icon: <UserX className="w-3.5 h-3.5 text-[#F87171] shrink-0" />,
  },
};

export function SharedByMePage({ isRefreshing = false }) {
  const [shares, setShares] = useState(INITIAL_OUTGOING_SHARES);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedShare, setSelectedShare] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const metrics = useMemo(() => {
    const total = shares.length;
    const active = shares.filter((s) => s.status === 'active').length;
    const uniqueRecipients = new Set(shares.map((s) => s.recipientEmail)).size;
    const revokedOrExpired = shares.filter((s) => s.status !== 'active').length;
    return { total, active, uniqueRecipients, revokedOrExpired };
  }, [shares]);

  const filteredShares = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = shares.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fileName.toLowerCase().includes(q) ||
        s.recipientName.toLowerCase().includes(q) ||
        s.recipientEmail.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.fileName.localeCompare(b.fileName);
      if (sortBy === 'downloads') return b.downloadsCount - a.downloadsCount;
      return b.sharedAt.localeCompare(a.sharedAt);
    });
  }, [shares, searchQuery, statusFilter, sortBy]);

  const handleQuickRevoke = (id) => {
    setShares((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'revoked' } : item))
    );
    setSelectedShare((prev) =>
      prev && prev.id === id ? { ...prev, status: 'revoked' } : prev
    );
  };

  const handleCopy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1600);
    } catch {
      // Clipboard fallback
    }
  };

  const columns = [
    {
      key: 'file',
      header: 'Shared File',
      render: (row) => (
        <div className="min-w-[190px]">
          <p className="font-medium text-[#F3F4F6] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">
            {row.extension} · {row.sizeLabel} · {row.sharedAt}
          </p>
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
      key: 'permission',
      header: 'Permission & Downloads',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-medium text-[#F3F4F6]">{PERMISSION_LABELS[row.permission]}</p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">
            {row.downloadsCount} retrieval(s)
            {row.expiresAt ? ` · Exp ${row.expiresAt}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Grant Status',
      render: (row) => {
        const meta = STATUS_META[row.status];
        return (
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}
          >
            {meta.icon}
            <span>{meta.label}</span>
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Eye className="w-3.5 h-3.5 text-[#06B6D4]" />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedShare(row);
          }}
        >
          Inspect
        </Button>
      ),
    },
  ];

  if (isRefreshing) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Shared by Me"
          description="Loading outgoing encrypted file grants and wrapped key records..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Shared by Me"
        description="Track all encrypted files you have shared, monitor recipient download counts, inspect wrapped AES key payloads, or revoke future access."
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Total Outgoing Shares</span>
            <Send className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.total} Shares</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Encrypted key-wrapped grants</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Active Grants</span>
            <ShieldCheck className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.active} Active</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Currently decryptable by recipients</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Unique Recipients</span>
            <Users className="w-4 h-4 text-[#D946EF]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">
              {metrics.uniqueRecipients} Users
            </p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Verified via RSA-OAEP Public Keys</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Expired / Revoked</span>
            <UserX className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">
              {metrics.revokedOrExpired} Closed
            </p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Blocked from future retrieval</p>
          </div>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              aria-label="Search shared files"
              placeholder="Search filename, recipient or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Filter outgoing shares"
              className="flex items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)]"
            >
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'expired', label: 'Expired' },
                { id: 'revoked', label: 'Revoked' },
              ].map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={[
                      'px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0',
                      active ? 'cv-primary-gradient text-[#F3F4F6]' : 'text-[#A1A1B8] hover:text-[#F3F4F6]',
                    ].join(' ')}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowUpDown className="w-3.5 h-3.5 text-[#06B6D4]" />}
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'newest' ? 'name' : prev === 'name' ? 'downloads' : 'newest'
                )
              }
            >
              Sort: {sortBy === 'newest' ? 'Newest' : sortBy === 'name' ? 'Name' : 'Downloads'}
            </Button>
          </div>
        </div>
      </Card>

      <Table
        columns={columns}
        data={filteredShares}
        rowKey={(row) => row.id}
        onRowClick={(row) => setSelectedShare(row)}
        selectedRowId={selectedShare?.id ?? null}
        emptyState={
          <Card className="text-center py-12 space-y-3">
            <Send className="w-8 h-8 text-[#A855F7] mx-auto" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">No outgoing shares found</h2>
            <p className="text-sm text-[#A1A1B8]">
              Adjust your search or status filter to see all shared files.
            </p>
            <div className="pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                Reset Filters
              </Button>
            </div>
          </Card>
        }
      />

      <Modal
        isOpen={Boolean(selectedShare)}
        onClose={() => setSelectedShare(null)}
        title={selectedShare?.fileName ?? 'Share Details'}
        subtitle={
          selectedShare
            ? `Shared with ${selectedShare.recipientName} · ${selectedShare.sharedAt}`
            : undefined
        }
        footer={
          selectedShare && (
            <>
              <Button variant="secondary" onClick={() => setSelectedShare(null)}>
                Close
              </Button>
              {selectedShare.status === 'active' && (
                <Button
                  variant="danger"
                  leftIcon={<UserX className="w-4 h-4" />}
                  onClick={() => handleQuickRevoke(selectedShare.id)}
                >
                  Revoke Access
                </Button>
              )}
            </>
          )
        }
      >
        {selectedShare && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
                <p className="text-xs text-[#A1A1B8]">Recipient</p>
                <p className="mt-1 font-medium text-[#F3F4F6]">{selectedShare.recipientName}</p>
                <p className="text-xs text-[#A1A1B8]">{selectedShare.recipientEmail}</p>
              </div>
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
                <p className="text-xs text-[#A1A1B8]">Permission & Status</p>
                <p className="mt-1 font-medium text-[#F3F4F6]">
                  {PERMISSION_LABELS[selectedShare.permission]}
                </p>
                <p className="text-xs text-[#06B6D4]">
                  {STATUS_META[selectedShare.status].label} · {selectedShare.downloadsCount} retrieval(s)
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A1A1B8]">Wrapped AES Key Reference</span>
                <button
                  type="button"
                  onClick={() => handleCopy(selectedShare.wrappedAesKeyPreview)}
                  className="inline-flex items-center gap-1 text-xs text-[#06B6D4] hover:text-[#F3F4F6]"
                >
                  {copiedKey ? (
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
                {selectedShare.wrappedAesKeyPreview}
              </p>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] space-y-1">
              <p className="text-xs text-[#A1A1B8]">Blockchain File Hash (SHA-256)</p>
              <p className="text-xs font-mono-tabular text-[#F3F4F6] break-all">
                {selectedShare.sha256Hash}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}