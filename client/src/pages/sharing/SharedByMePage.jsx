import React, { useEffect, useMemo, useState } from 'react';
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
import { shareApi } from '../../services/api.js';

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
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedShare, setSelectedShare] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadShares = async () => {
    setLoading(true);
    try {
      const data = await shareApi.listSharedByMe();
      setShares(data.shares || []);
    } catch {
      setShares([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShares();
  }, []);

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

  const handleQuickRevoke = async (id) => {
    const res = await shareApi.revokeShare(id, 'Revoked from Shared by Me');
    if (res?.share) {
      setShares((prev) => prev.map((item) => (item.id === id ? res.share : item)));
      setSelectedShare(res.share);
    }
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
          <p className="text-xs font-medium text-[#F3F4F6]">
            {PERMISSION_LABELS[row.permission] || row.permission}
          </p>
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
        const meta = STATUS_META[row.status] || STATUS_META.active;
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

  if (isRefreshing || loading) {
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
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.uniqueRecipients} Users</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Verified via RSA-OAEP Public Keys</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Expired / Revoked</span>
            <UserX className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.revokedOrExpired} Closed</p>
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
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {shares.length === 0 ? 'You have not shared any files yet' : 'No outgoing shares found'}
            </h2>
            <p className="text-sm text-[#A1A1B8]">
              {shares.length === 0
                ? 'Go to Share File or Share with Email to share an encrypted file.'
                : 'Adjust your search or status filter to see all shared files.'}
            </p>
            {shares.length > 0 && (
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
            )}
          </Card>
        }
      />

      <Modal
        isOpen={Boolean(selectedShare)}
        onClose={() => setSelectedShare(null)}
        title={selectedShare?.fileName ?? 'Share Details'}
        subtitle={
          selectedShare ? `Shared with ${selectedShare.recipientName} · ${selectedShare.sharedAt}` : undefined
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
                <p className="text-xs text-[#A1A1B8]">Permission &amp; Status</p>
                <p className="mt-1 font-medium text-[#F3F4F6]">
                  {PERMISSION_LABELS[selectedShare.permission] || selectedShare.permission}
                </p>
                <p className="text-xs text-[#06B6D4]">
                  {STATUS_META[selectedShare.status]?.label} · {selectedShare.downloadsCount} retrieval(s)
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