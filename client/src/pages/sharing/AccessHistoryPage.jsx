import React, { useEffect, useMemo, useState } from 'react';
import {
  History,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  UserX,
  Search,
  ArrowUpDown,
  Download,
  Eye,
  Copy,
  Check,
  Send,
  CheckCircle2,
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

const OUTCOME_META = {
  success: {
    label: 'Verified',
    colorClass: 'text-[#06B6D4]',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />,
  },
  blocked: {
    label: 'Blocked',
    colorClass: 'text-[#F87171]',
    icon: <ShieldAlert className="w-3.5 h-3.5 text-[#F87171] shrink-0" />,
  },
  revoked: {
    label: 'Revoked',
    colorClass: 'text-[#A855F7]',
    icon: <UserX className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />,
  },
};

function renderEventIcon(category) {
  if (category === 'unwrap') return <KeyRound className="w-4 h-4 text-[#06B6D4] shrink-0" />;
  if (category === 'verify') return <ShieldCheck className="w-4 h-4 text-[#D946EF] shrink-0" />;
  if (category === 'blocked') return <ShieldAlert className="w-4 h-4 text-[#F87171] shrink-0" />;
  return <Send className="w-4 h-4 text-[#A855F7] shrink-0" />;
}

export const AccessHistoryPage = ({ isRefreshing = false }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [exportNotice, setExportNotice] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    shareApi
      .getHistory()
      .then((data) => {
        if (active) setEvents(data.events || []);
      })
      .catch(() => {
        if (active) setEvents([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const metrics = useMemo(() => {
    const total = events.length;
    const decrypted = events.filter((e) => e.category === 'unwrap' || e.category === 'verify').length;
    const blocked = events.filter((e) => e.outcome === 'blocked').length;
    const revoked = events.filter((e) => e.outcome === 'revoked').length;
    return { total, decrypted, blocked, revoked };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = events.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.fileName.toLowerCase().includes(q) ||
        e.actorName.toLowerCase().includes(q) ||
        e.actorEmail.toLowerCase().includes(q) ||
        e.eventLabel.toLowerCase().includes(q) ||
        e.blockchainTxId.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return a.timestamp.localeCompare(b.timestamp);
      if (sortBy === 'file') return a.fileName.localeCompare(b.fileName);
      return b.timestamp.localeCompare(a.timestamp);
    });
  }, [events, searchQuery, categoryFilter, sortBy]);

  const handleExportCsv = () => {
    const headers = [
      'Event ID',
      'Timestamp',
      'Event',
      'Outcome',
      'File Name',
      'Actor Name',
      'Actor Email',
      'Blockchain Tx',
      'SHA-256 Hash',
    ];
    const rows = filteredEvents.map((e) =>
      [
        e.id,
        e.timestamp,
        `"${e.eventLabel}"`,
        e.outcome,
        `"${e.fileName}"`,
        `"${e.actorName}"`,
        e.actorEmail,
        e.blockchainTxId,
        e.sha256Hash,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cryptovault_access_history.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${filteredEvents.length} audit log record(s) to CSV.`);
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const handleCopy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1600);
    } catch {
      // Clipboard fallback
    }
  };

  const columns = [
    {
      key: 'event',
      header: 'Timestamp & Activity',
      render: (row) => (
        <div className="min-w-[215px]">
          <div className="flex items-center gap-2">
            {renderEventIcon(row.category)}
            <span className="font-medium text-[#F3F4F6]">{row.eventLabel}</span>
          </div>
          <p className="mt-0.5 text-xs text-[#A1A1B8] font-mono-tabular">
            {row.timestamp} · {row.id.toUpperCase()}
          </p>
        </div>
      ),
    },
    {
      key: 'file',
      header: 'Encrypted File',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="text-sm font-medium text-[#F3F4F6] truncate max-w-[220px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] font-mono-tabular">Drive {row.driveFileId}</p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div className="min-w-[175px]">
          <p className="text-sm text-[#F3F4F6]">
            {row.actorName} <span className="text-xs text-[#A1A1B8]">({row.actorRole})</span>
          </p>
          <p className="text-xs text-[#A1A1B8]">{row.actorEmail}</p>
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Chain Anchor & Outcome',
      render: (row) => {
        const meta = OUTCOME_META[row.outcome] || OUTCOME_META.success;
        return (
          <div className="space-y-0.5 whitespace-nowrap">
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
              {meta.icon}
              <span>{meta.label}</span>
            </span>
            <p className="text-xs text-[#A1A1B8] font-mono-tabular">Tx {row.blockchainTxId}</p>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Audit',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Eye className="w-3.5 h-3.5 text-[#06B6D4]" />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedEvent(row);
            setCopiedHash(false);
          }}
        >
          Details
        </Button>
      ),
    },
  ];

  if (isRefreshing || loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Access History"
          description="Loading cryptographic sharing events, unwrap logs, and blockchain audit proofs..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Access History"
        description="Review an immutable audit trail of wrapped AES key grants, RSA-OAEP unwraps, Solidity SHA-256 verifications, and blocked or revoked access attempts."
        actions={
          <Button
            variant="secondary"
            size="md"
            disabled={filteredEvents.length === 0}
            leftIcon={<Download className="w-4 h-4 text-[#06B6D4]" />}
            onClick={handleExportCsv}
          >
            Export Audit CSV
          </Button>
        }
      />

      {exportNotice && (
        <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.40)] flex items-center gap-2.5 text-sm text-[#F3F4F6]">
          <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Total Audit Events</span>
            <History className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.total} Events</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Logged across shares &amp; keys</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Unwraps &amp; Verifications</span>
            <KeyRound className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.decrypted} Verified</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">SHA-256 &amp; private key checks</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Blocked Attempts</span>
            <ShieldAlert className="w-4 h-4 text-[#F87171]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.blocked} Blocked</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Stopped by ACL or expiry rule</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Revocations Logged</span>
            <UserX className="w-4 h-4 text-[#D946EF]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.revoked} Revoked</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Owner-terminated key access</p>
          </div>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="w-full xl:max-w-sm">
            <Input
              aria-label="Search access history"
              placeholder="Search file, actor, email or Tx hash..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Filter audit events"
              className="flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)]"
            >
              {[
                { id: 'all', label: 'All' },
                { id: 'unwrap', label: 'Key Unwrap' },
                { id: 'verify', label: 'SHA-256' },
                { id: 'share_revoke', label: 'Share & Revoke' },
                { id: 'blocked', label: 'Blocked' },
              ].map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategoryFilter(tab.id)}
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
                  prev === 'newest' ? 'oldest' : prev === 'oldest' ? 'file' : 'newest'
                )
              }
            >
              Sort: {sortBy === 'newest' ? 'Newest' : sortBy === 'oldest' ? 'Oldest' : 'File Name'}
            </Button>
          </div>
        </div>
      </Card>

      <Table
        columns={columns}
        data={filteredEvents}
        rowKey={(row) => row.id}
        onRowClick={(row) => {
          setSelectedEvent(row);
          setCopiedHash(false);
        }}
        selectedRowId={selectedEvent?.id ?? null}
        emptyState={
          <Card className="text-center py-12 space-y-3">
            <History className="w-8 h-8 text-[#A855F7] mx-auto" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {events.length === 0 ? 'No sharing events recorded yet' : 'No matching audit events'}
            </h2>
            <p className="text-sm text-[#A1A1B8]">
              {events.length === 0
                ? 'Sharing events, key unwraps, verifications, and revocations will appear here automatically.'
                : 'Clear your search filter or switch categories to view all recorded activity.'}
            </p>
            {events.length > 0 && (
              <div className="pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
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
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.eventLabel ?? 'Audit Event Details'}
        subtitle={
          selectedEvent ? `${selectedEvent.id.toUpperCase()} · ${selectedEvent.timestamp}` : undefined
        }
        footer={
          <Button variant="secondary" onClick={() => setSelectedEvent(null)}>
            Close
          </Button>
        }
      >
        {selectedEvent && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
                <p className="text-xs text-[#A1A1B8]">Actor</p>
                <p className="mt-1 font-medium text-[#F3F4F6]">
                  {selectedEvent.actorName} ({selectedEvent.actorRole})
                </p>
                <p className="text-xs text-[#A1A1B8]">{selectedEvent.actorEmail}</p>
              </div>
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
                <p className="text-xs text-[#A1A1B8]">Encrypted File &amp; Tx</p>
                <p className="mt-1 font-medium text-[#F3F4F6] truncate">{selectedEvent.fileName}</p>
                <p className="text-xs font-mono-tabular text-[#06B6D4]">
                  Tx {selectedEvent.blockchainTxId} · {OUTCOME_META[selectedEvent.outcome]?.label}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] space-y-1">
              <p className="text-xs text-[#A1A1B8]">Execution Context &amp; Key Fingerprint</p>
              <p className="text-xs text-[#F3F4F6]">{selectedEvent.clientContext}</p>
              <p className="text-xs font-mono-tabular text-[#06B6D4]">{selectedEvent.keyFingerprint}</p>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A1A1B8]">Blockchain File SHA-256 Digest</span>
                <button
                  type="button"
                  onClick={() => handleCopy(selectedEvent.sha256Hash)}
                  className="inline-flex items-center gap-1 text-xs text-[#06B6D4] hover:text-[#F3F4F6]"
                >
                  {copiedHash ? (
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
              <p className="text-xs font-mono-tabular text-[#F3F4F6] break-all">
                {selectedEvent.sha256Hash}
              </p>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
              <p className="text-xs text-[#A1A1B8]">Audit Trail Notes</p>
              <p className="mt-1 text-xs text-[#F3F4F6] leading-relaxed">{selectedEvent.notes}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};