import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileKey2,
  Lock,
  Search,
  ShieldCheck,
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

export const RevokeAccessPage = ({ isRefreshing = false }) => {
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmTargets, setConfirmTargets] = useState([]);
  const [inspectGrant, setInspectGrant] = useState(null);
  const [reason, setReason] = useState('');
  const [ackChecked, setAckChecked] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [bannerMessage, setBannerMessage] = useState(null);

  const loadGrants = async () => {
    setLoading(true);
    try {
      const data = await shareApi.listSharedByMe();
      setGrants(data.shares || []);
    } catch {
      setGrants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGrants();
  }, []);

  const metrics = useMemo(() => {
    const active = grants.filter((g) => g.status === 'active').length;
    const revoked = grants.filter((g) => g.status === 'revoked').length;
    const uniqueFiles = new Set(grants.map((g) => g.fileName)).size;
    return { active, revoked, uniqueFiles, selected: selectedIds.length };
  }, [grants, selectedIds]);

  const filteredGrants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grants.filter((g) => {
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (g.fileName || '').toLowerCase().includes(q) ||
        (g.recipientName || '').toLowerCase().includes(q) ||
        (g.recipientEmail || '').toLowerCase().includes(q)
      );
    });
  }, [grants, searchQuery, statusFilter]);

  const toggleSelection = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openConfirmModal = (items) => {
    setConfirmTargets(items);
    setReason('');
    setAckChecked(false);
  };

  const handleConfirmRevoke = async () => {
    if (confirmTargets.length === 0 || !ackChecked) return;
    setIsRevoking(true);
    try {
      const cleanReason = reason.trim() || 'Revoked manually by owner';
      const ids = confirmTargets.map((item) => item.id);
      if (ids.length === 1) {
        await shareApi.revokeShare(ids[0], cleanReason);
      } else {
        await shareApi.bulkRevoke(ids, cleanReason);
      }

      await loadGrants();
      const targetIdSet = new Set(ids);
      setSelectedIds((prev) => prev.filter((id) => !targetIdSet.has(id)));
      setBannerMessage(`Revoked access for ${confirmTargets.length} share(s).`);
      setConfirmTargets([]);
      setReason('');
      setAckChecked(false);
    } finally {
      setIsRevoking(false);
    }
  };

  const columns = [
    {
      key: 'select',
      header: 'Select',
      render: (row) => {
        const disabled = row.status !== 'active';
        const checked = selectedIds.includes(row.id);
        return (
          <input
            type="checkbox"
            aria-label={`Select ${row.fileName}`}
            disabled={disabled}
            checked={checked}
            onClick={(e) => e.stopPropagation()}
            onChange={() => toggleSelection(row.id)}
            className="w-4 h-4 rounded accent-[#3B82F6] cursor-pointer disabled:opacity-35"
          />
        );
      },
    },
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-medium text-[#F8FAFC] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#94A3B8]">{row.sizeLabel}</p>
        </div>
      ),
    },
    {
      key: 'recipientEmail',
      header: 'Recipient',
      render: (row) => (
        <div className="min-w-[175px]">
          <p className="text-sm text-[#F8FAFC]">{row.recipientName}</p>
          <p className="text-xs text-[#94A3B8]">{row.recipientEmail}</p>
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
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.status === 'active' ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Active</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F87171] whitespace-nowrap">
            <UserX className="w-3.5 h-3.5 shrink-0" />
            <span>{row.status === 'expired' ? 'Expired' : 'Revoked'}</span>
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (row) =>
        row.status === 'active' ? (
          <Button
            variant="danger"
            size="sm"
            icon={<UserX className="w-3.5 h-3.5" />}
            onClick={(e) => {
              e.stopPropagation();
              openConfirmModal([row]);
            }}
          >
            Revoke
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5 text-[#94A3B8]" />}
            onClick={(e) => {
              e.stopPropagation();
              setInspectGrant(row);
            }}
          >
            Details
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Secure File Sharing"
        title="Revoke Access"
        description="Immediately block recipient access to any shared file."
        actions={
          selectedIds.length > 0 ? (
            <Button
              variant="danger"
              size="md"
              icon={<UserX className="w-4 h-4" />}
              onClick={() => {
                const targets = grants.filter(
                  (g) => selectedIds.includes(g.id) && g.status === 'active'
                );
                if (targets.length > 0) openConfirmModal(targets);
              }}
            >
              Revoke Selected ({selectedIds.length})
            </Button>
          ) : undefined
        }
      />

      {bannerMessage && (
        <div className="p-3.5 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-sm text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerMessage}</span>
        </div>
      )}

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Active Shares</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.active}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Revoked</span>
            <UserX className="w-4 h-4 text-[#F87171]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.revoked}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Files Shared</span>
            <FileKey2 className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.uniqueFiles}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Selected</span>
            <Lock className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.selected}</p>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="w-full md:max-w-sm">
            <Input
              aria-label="Search shares to revoke"
              placeholder="Search filename or recipient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[#0B0E14] border border-white/10 self-start md:self-auto">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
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
        </div>
      </Card>

      <Table
        columns={columns}
        data={filteredGrants}
        rowKey={(row) => row.id}
        loading={isRefreshing || loading}
        onRowClick={(row) => {
          if (row.status === 'active') {
            openConfirmModal([row]);
          } else {
            setInspectGrant(row);
          }
        }}
        emptyTitle="No shares found"
        emptyDescription="Shared files will appear here so you can revoke access anytime."
      />

      <Modal
        isOpen={confirmTargets.length > 0}
        onClose={() => setConfirmTargets([])}
        title={
          confirmTargets.length === 1
            ? 'Confirm Revoke Access'
            : `Revoke ${confirmTargets.length} Shares`
        }
        subtitle="Recipient will immediately lose access to this file."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmTargets([])}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={isRevoking}
              disabled={!ackChecked}
              icon={<UserX className="w-4 h-4" />}
              onClick={handleConfirmRevoke}
            >
              Confirm Revoke
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="p-3.5 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              The temporary access password will be invalidated and the recipient will no longer be able to view or download the file.
            </p>
          </div>

          <div className="space-y-2 max-h-[160px] overflow-y-auto">
            {confirmTargets.map((target) => (
              <div
                key={target.id}
                className="p-3 rounded-[8px] bg-[#0B0E14] border border-white/10"
              >
                <p className="text-xs font-semibold text-[#F8FAFC] truncate">{target.fileName}</p>
                <p className="text-xs text-[#94A3B8] truncate">{target.recipientEmail}</p>
              </div>
            ))}
          </div>

          <Input
            label="Reason (Optional)"
            placeholder="e.g., Access no longer needed"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <label className="flex items-start gap-2.5 p-3 rounded-[8px] bg-[#0B0E14] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={ackChecked}
              onChange={(e) => setAckChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-[#3B82F6] shrink-0"
            />
            <span className="text-xs text-[#F8FAFC]">
              I confirm revoking access immediately.
            </span>
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(inspectGrant)}
        onClose={() => setInspectGrant(null)}
        title={inspectGrant?.fileName ?? 'Revoked Share'}
        subtitle={inspectGrant ? `Revoked on ${inspectGrant.revokedAt ?? 'N/A'}` : undefined}
        footer={
          <Button variant="secondary" onClick={() => setInspectGrant(null)}>
            Close
          </Button>
        }
      >
        {inspectGrant && (
          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10">
              <p className="text-xs text-[#94A3B8]">Recipient</p>
              <p className="mt-1 font-medium text-[#F8FAFC]">{inspectGrant.recipientName}</p>
              <p className="text-xs text-[#94A3B8]">{inspectGrant.recipientEmail}</p>
            </div>
            <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-[#EF4444]/30">
              <p className="text-xs text-[#94A3B8]">Reason</p>
              <p className="mt-1 text-xs text-[#F8FAFC]">
                {inspectGrant.revocationReason || 'Revoked by owner'}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};