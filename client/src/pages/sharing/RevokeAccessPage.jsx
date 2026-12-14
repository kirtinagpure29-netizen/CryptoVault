import React, { useEffect, useMemo, useState } from 'react';
import {
  UserX,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Search,
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileKey2,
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
        g.fileName.toLowerCase().includes(q) ||
        g.recipientName.toLowerCase().includes(q) ||
        g.recipientEmail.toLowerCase().includes(q)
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
      const cleanReason = reason.trim() || 'Revoked manually from Member 3 ACL console';
      const ids = confirmTargets.map((item) => item.id);
      if (ids.length === 1) {
        await shareApi.revokeShare(ids[0], cleanReason);
      } else {
        await shareApi.bulkRevoke(ids, cleanReason);
      }

      await loadGrants();
      const targetIdSet = new Set(ids);
      setSelectedIds((prev) => prev.filter((id) => !targetIdSet.has(id)));
      setBannerMessage(
        `Revoked ${confirmTargets.length} key-wrapped grant(s). Wrapped AES keys invalidated and future retrieval blocked.`
      );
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
            aria-label={`Select ${row.fileName} for ${row.recipientName}`}
            disabled={disabled}
            checked={checked}
            onClick={(e) => e.stopPropagation()}
            onChange={() => toggleSelection(row.id)}
            className="w-4 h-4 rounded accent-[#A855F7] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          />
        );
      },
    },
    {
      key: 'file',
      header: 'Encrypted File',
      render: (row) => (
        <div className="min-w-[185px]">
          <p className="font-medium text-[#F3F4F6] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] font-mono-tabular">
            {row.extension} · Drive {row.driveFileId}
          </p>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Recipient',
      render: (row) => (
        <div className="min-w-[175px]">
          <p className="text-sm text-[#F3F4F6]">{row.recipientName}</p>
          <p className="text-xs text-[#A1A1B8]">{row.recipientEmail}</p>
        </div>
      ),
    },
    {
      key: 'policy',
      header: 'Policy & Retrievals',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-medium text-[#F3F4F6]">
            {PERMISSION_LABELS[row.permission] || row.permission}
          </p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">
            {row.downloadsCount} retrieval(s) · Shared {row.sharedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'ACL Status',
      render: (row) =>
        row.status === 'active' ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4] whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
            <span>Active Grant</span>
          </span>
        ) : (
          <div className="space-y-0.5 whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F87171]">
              <UserX className="w-3.5 h-3.5 text-[#F87171] shrink-0" />
              <span>{row.status === 'expired' ? 'Expired' : 'Revoked'}</span>
            </span>
            {row.revokedAt && <p className="text-xs text-[#A1A1B8] tabular-nums">{row.revokedAt}</p>}
          </div>
        ),
    },
    {
      key: 'actions',
      header: 'Revocation',
      align: 'right',
      render: (row) =>
        row.status === 'active' ? (
          <Button
            variant="danger"
            size="sm"
            leftIcon={<UserX className="w-3.5 h-3.5" />}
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
            leftIcon={<Eye className="w-3.5 h-3.5 text-[#A1A1B8]" />}
            onClick={(e) => {
              e.stopPropagation();
              setInspectGrant(row);
            }}
          >
            Audit
          </Button>
        ),
    },
  ];

  if (isRefreshing || loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Revoke Access"
          description="Loading active AES key-wrapped shares and revocation controls..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Revoke Access"
        description="Invalidate wrapped AES-256-GCM key grants and block future Google Drive ciphertext retrieval for selected recipients with explicit confirmation."
        actions={
          selectedIds.length > 0 ? (
            <Button
              variant="danger"
              size="md"
              leftIcon={<UserX className="w-4 h-4" />}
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
        <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.40)] flex items-center gap-2.5 text-sm text-[#F3F4F6]">
          <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0" />
          <span>{bannerMessage}</span>
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Active Grants</span>
            <ShieldCheck className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.active} Active</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Eligible for immediate revocation</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Revoked Grants</span>
            <UserX className="w-4 h-4 text-[#F87171]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.revoked} Revoked</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Wrapped keys invalidated</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Protected Files</span>
            <FileKey2 className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.uniqueFiles} Files</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Under Member 3 ACL control</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Selected for Bulk Revoke</span>
            <Lock className="w-4 h-4 text-[#D946EF]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.selected} Selected</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Use checkboxes for multi-revoke</p>
          </div>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="w-full md:max-w-sm">
            <Input
              aria-label="Search grants to revoke"
              placeholder="Search filename, recipient or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter grants by revocation state"
            className="flex items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)] self-start md:self-auto"
          >
            {[
              { id: 'all', label: 'All Grants' },
              { id: 'active', label: 'Active Only' },
              { id: 'revoked', label: 'Revoked Only' },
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
        </div>
      </Card>

      <Table
        columns={columns}
        data={filteredGrants}
        rowKey={(row) => row.id}
        onRowClick={(row) => {
          if (row.status === 'active') {
            openConfirmModal([row]);
          } else {
            setInspectGrant(row);
          }
        }}
        emptyState={
          <Card className="text-center py-12 space-y-3">
            <ShieldAlert className="w-8 h-8 text-[#A855F7] mx-auto" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {grants.length === 0 ? 'No shared grants to manage yet' : 'No matching grants found'}
            </h2>
            <p className="text-sm text-[#A1A1B8]">
              {grants.length === 0
                ? 'Once you share a file, active recipient grants will appear here for revocation.'
                : 'Clear your search filter or switch back to All Grants.'}
            </p>
            {grants.length > 0 && (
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
        isOpen={confirmTargets.length > 0}
        onClose={() => setConfirmTargets([])}
        title={
          confirmTargets.length === 1
            ? 'Confirm Revoke Access'
            : `Confirm Bulk Revocation (${confirmTargets.length} Grants)`
        }
        subtitle="Immediate wrapped AES key invalidation & Google Drive access block"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmTargets([])}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={isRevoking}
              disabled={!ackChecked}
              leftIcon={<UserX className="w-4 h-4" />}
              onClick={handleConfirmRevoke}
            >
              Confirm Revoke Access
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(248,113,113,0.35)] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#F3F4F6]">Cryptographic Revocation Scope</p>
              <p className="text-xs text-[#A1A1B8] leading-relaxed">
                This action invalidates the recipient&apos;s RSA-OAEP wrapped AES-256-GCM key and blocks all future retrieval. Files already decrypted and saved locally prior to revocation cannot be remotely erased.
              </p>
            </div>
          </div>

          <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
            {confirmTargets.map((target) => (
              <div
                key={target.id}
                className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F3F4F6] truncate">{target.fileName}</p>
                  <p className="text-xs text-[#A1A1B8] truncate">
                    {target.recipientName} · {target.recipientEmail}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-[#06B6D4] shrink-0">
                  {target.wrappedAesKeyPreview}
                </span>
              </div>
            ))}
          </div>

          <Input
            label="Revocation Reason (Optional for Audit Log)"
            placeholder="e.g., Audit period ended, key rotation, policy update..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <label className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)] cursor-pointer">
            <input
              type="checkbox"
              checked={ackChecked}
              onChange={(e) => setAckChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-[#A855F7] shrink-0"
            />
            <span className="text-xs text-[#F3F4F6] leading-relaxed">
              I confirm that these wrapped AES key grants should be invalidated immediately and logged in Access History.
            </span>
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(inspectGrant)}
        onClose={() => setInspectGrant(null)}
        title={inspectGrant?.fileName ?? 'Revoked Grant Audit'}
        subtitle={inspectGrant ? `Revoked on ${inspectGrant.revokedAt ?? 'N/A'}` : undefined}
        footer={
          <Button variant="secondary" onClick={() => setInspectGrant(null)}>
            Close
          </Button>
        }
      >
        {inspectGrant && (
          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
              <p className="text-xs text-[#A1A1B8]">Recipient</p>
              <p className="mt-1 font-medium text-[#F3F4F6]">{inspectGrant.recipientName}</p>
              <p className="text-xs text-[#A1A1B8]">{inspectGrant.recipientEmail}</p>
            </div>
            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(248,113,113,0.30)]">
              <p className="text-xs text-[#A1A1B8]">Revocation Audit Reason</p>
              <p className="mt-1 text-xs text-[#F3F4F6]">
                {inspectGrant.revocationReason ?? 'Revoked by file owner via ACL'}
              </p>
            </div>
            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
              <p className="text-xs text-[#A1A1B8]">Invalidated Wrapped Key Reference</p>
              <p className="mt-1 text-xs font-mono-tabular text-[#06B6D4]">
                {inspectGrant.wrappedAesKeyPreview}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};