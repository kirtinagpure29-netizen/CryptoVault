import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  Eye,
  Search,
  Send,
  ShieldCheck,
  Users,
  UserX,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Table,
} from '../../components/ui';
import { shareApi } from '../../services/api.js';

const STATUS_META = {
  active: {
    label: 'Active',
    colorClass: 'text-emerald-400',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
  },
  expired: {
    label: 'Expired',
    colorClass: 'text-amber-400',
    icon: <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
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
    const uniqueRecipients = new Set(shares.map((s) => s.recipientId || s.recipientHandle || s.recipientEmail || s.recipientName)).size;
    const closed = shares.filter((s) => s.status !== 'active').length;
    return { total, active, uniqueRecipients, closed };
  }, [shares]);

  const filteredShares = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = shares.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (s.fileName || '').toLowerCase().includes(q) ||
        (s.recipientName || '').toLowerCase().includes(q) ||
        (s.recipientHandle || '').toLowerCase().includes(q) ||
        (s.recipientEmail || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return (a.fileName || '').localeCompare(b.fileName || '');
      if (sortBy === 'downloads') return (b.downloadsCount || 0) - (a.downloadsCount || 0);
      return (b.sharedAt || '').localeCompare(a.sharedAt || '');
    });
  }, [shares, searchQuery, statusFilter, sortBy]);

  const handleQuickRevoke = async (id) => {
    const res = await shareApi.revokeShare(id, 'Revoked by owner');
    if (res?.share) {
      setShares((prev) => prev.map((item) => (item.id === id ? res.share : item)));
      setSelectedShare(res.share);
    }
  };

  const columns = [
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-medium text-[#F8FAFC] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#94A3B8]">
            {row.sizeLabel} · {row.sharedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'recipientEmail',
      header: 'Recipient',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="text-sm text-[#F8FAFC]">{row.recipientName}</p>
          <p className="text-xs text-[#94A3B8]">{row.recipientHandle ? `@${row.recipientHandle}` : row.recipientEmail || 'In-app account'}</p>
        </div>
      ),
    },
    {
      key: 'permissionLabel',
      header: 'Permissions',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-medium text-[#60A5FA]">{row.permissionLabel || 'View Only'}</p>
          <p className="text-xs text-[#94A3B8]">
            {row.expiresAt ? `Expires ${row.expiresAt}` : 'Until revoked'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = STATUS_META[row.status] || STATUS_META.active;
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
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
          icon={<Eye className="w-3.5 h-3.5 text-[#3B82F6]" />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedShare(row);
          }}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Secure File Sharing"
        title="Shared by Me"
        description="Track files you have shared, check expiry status, or revoke access."
      />

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Total Shared</span>
            <Send className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.total}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Active</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.active}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Recipients</span>
            <Users className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.uniqueRecipients}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Expired / Revoked</span>
            <UserX className="w-4 h-4 text-[#F87171]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.closed}</p>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              aria-label="Search shared files"
              placeholder="Search filename or recipient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[#0B0E14] border border-white/10">
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'expired', label: 'Expired' },
                { id: 'revoked', label: 'Revoked' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[6px] transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowUpDown className="w-3.5 h-3.5 text-[#3B82F6]" />}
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
        loading={isRefreshing || loading}
        onRowClick={(row) => setSelectedShare(row)}
        emptyTitle={shares.length === 0 ? 'No files shared yet' : 'No matching shares'}
        emptyDescription={
          shares.length === 0
            ? 'Use Share File or Share with Email to share a file.'
            : 'Try clearing your search or status filter.'
        }
      />

      <Modal
        isOpen={Boolean(selectedShare)}
        onClose={() => setSelectedShare(null)}
        title={selectedShare?.fileName ?? 'Share Details'}
        subtitle={
          selectedShare ? `Shared with ${selectedShare.recipientHandle ? '@' + selectedShare.recipientHandle : selectedShare.recipientEmail || selectedShare.recipientName} · ${selectedShare.sharedAt}` : undefined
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
                  icon={<UserX className="w-4 h-4" />}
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
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10">
                <p className="text-xs text-[#94A3B8]">Recipient</p>
                <p className="mt-1 font-medium text-[#F8FAFC]">{selectedShare.recipientName}</p>
                <p className="text-xs text-[#94A3B8]">{selectedShare.recipientHandle ? `@${selectedShare.recipientHandle}` : selectedShare.recipientEmail || 'In-app account'}</p>
              </div>
              <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10">
                <p className="text-xs text-[#94A3B8]">Permissions &amp; Status</p>
                <p className="mt-1 font-medium text-[#60A5FA]">
                  {selectedShare.permissionLabel || 'View Only'}
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {STATUS_META[selectedShare.status]?.label} · {selectedShare.downloadsCount || 0} download(s)
                </p>
              </div>
            </div>
            <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10">
              <p className="text-xs text-[#94A3B8]">Expiry</p>
              <p className="mt-1 text-xs text-[#F8FAFC]">
                {selectedShare.expiresAt || 'Active until revoked'}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}