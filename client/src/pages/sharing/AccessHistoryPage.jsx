import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  History,
  KeyRound,
  Search,
  Send,
  ShieldAlert,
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

const OUTCOME_META = {
  success: {
    label: 'Success',
    colorClass: 'text-emerald-400',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
  },
  blocked: {
    label: 'Blocked',
    colorClass: 'text-[#F87171]',
    icon: <ShieldAlert className="w-3.5 h-3.5 text-[#F87171] shrink-0" />,
  },
  revoked: {
    label: 'Revoked',
    colorClass: 'text-amber-400',
    icon: <UserX className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
};

function renderEventIcon(category) {
  if (category === 'unwrap') return <KeyRound className="w-4 h-4 text-[#3B82F6] shrink-0" />;
  if (category === 'denied') return <ShieldAlert className="w-4 h-4 text-[#F87171] shrink-0" />;
  if (category === 'revoke') return <UserX className="w-4 h-4 text-amber-400 shrink-0" />;
  return <Send className="w-4 h-4 text-[#3B82F6] shrink-0" />;
}

export const AccessHistoryPage = ({ isRefreshing = false }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedEvent, setSelectedEvent] = useState(null);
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
    const unlocked = events.filter((e) => e.category === 'unwrap' || e.category === 'download').length;
    const blocked = events.filter((e) => (e.outcome || '').toLowerCase() === 'blocked').length;
    const revoked = events.filter((e) => (e.outcome || '').toLowerCase() === 'revoked').length;
    return { total, unlocked, blocked, revoked };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = events.filter((e) => {
      if (categoryFilter === 'access' && !['unwrap', 'download', 'reshare'].includes(e.category)) return false;
      if (categoryFilter === 'share' && !['grant', 'email', 'policy'].includes(e.category)) return false;
      if (categoryFilter === 'blocked' && !['denied', 'revoke'].includes(e.category)) return false;
      if (!q) return true;
      return (
        (e.fileName || '').toLowerCase().includes(q) ||
        (e.actorName || '').toLowerCase().includes(q) ||
        (e.actorEmail || '').toLowerCase().includes(q) ||
        (e.eventLabel || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return (a.timestamp || '').localeCompare(b.timestamp || '');
      if (sortBy === 'file') return (a.fileName || '').localeCompare(b.fileName || '');
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });
  }, [events, searchQuery, categoryFilter, sortBy]);

  const handleExportCsv = () => {
    const headers = ['Event ID', 'Timestamp', 'Activity', 'Outcome', 'File Name', 'User', 'Email'];
    const rows = filteredEvents.map((e) =>
      [
        e.id,
        e.timestamp,
        `"${e.eventLabel || ''}"`,
        e.outcome || '',
        `"${e.fileName || ''}"`,
        `"${e.actorName || ''}"`,
        e.actorEmail || '',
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
    setExportNotice(`Exported ${filteredEvents.length} record(s).`);
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const columns = [
    {
      key: 'eventLabel',
      header: 'Activity',
      render: (row) => (
        <div className="min-w-[200px]">
          <div className="flex items-center gap-2">
            {renderEventIcon(row.category)}
            <span className="font-medium text-[#F8FAFC]">{row.eventLabel}</span>
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8]">{row.timestamp}</p>
        </div>
      ),
    },
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <p className="text-sm font-medium text-[#F8FAFC] truncate max-w-[200px]">{row.fileName}</p>
      ),
    },
    {
      key: 'actorName',
      header: 'User',
      render: (row) => (
        <div className="min-w-[160px]">
          <p className="text-sm text-[#F8FAFC]">
            {row.actorName} <span className="text-xs text-[#94A3B8]">({row.actorRole})</span>
          </p>
          <p className="text-xs text-[#94A3B8]">{row.actorEmail}</p>
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (row) => {
        const meta = OUTCOME_META[(row.outcome || '').toLowerCase()] || OUTCOME_META.success;
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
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
            setSelectedEvent(row);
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
        title="Access History"
        description="Activity log of file shares, opens, downloads, reshares, and blocked attempts."
        actions={
          <Button
            variant="secondary"
            size="md"
            disabled={filteredEvents.length === 0}
            icon={<Download className="w-4 h-4 text-[#3B82F6]" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        }
      />

      {exportNotice && (
        <div className="p-3.5 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-sm text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Total Events</span>
            <History className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.total}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Opens &amp; Downloads</span>
            <KeyRound className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.unlocked}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Blocked Attempts</span>
            <ShieldAlert className="w-4 h-4 text-[#F87171]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.blocked}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Revoked</span>
            <UserX className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.revoked}</p>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="w-full xl:max-w-sm">
            <Input
              aria-label="Search access history"
              placeholder="Search file, user or activity..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[#0B0E14] border border-white/10">
              {[
                { id: 'all', label: 'All' },
                { id: 'share', label: 'Shares' },
                { id: 'access', label: 'Access' },
                { id: 'blocked', label: 'Blocked / Revoked' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[6px] transition-colors cursor-pointer ${
                    categoryFilter === tab.id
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
                  prev === 'newest' ? 'oldest' : prev === 'oldest' ? 'file' : 'newest'
                )
              }
            >
              Sort: {sortBy === 'newest' ? 'Newest' : sortBy === 'oldest' ? 'Oldest' : 'File'}
            </Button>
          </div>
        </div>
      </Card>

      <Table
        columns={columns}
        data={filteredEvents}
        rowKey={(row) => row.id}
        loading={isRefreshing || loading}
        onRowClick={(row) => setSelectedEvent(row)}
        emptyTitle="No activity recorded yet"
        emptyDescription="File shares, unlocks, downloads, and revocations will appear here."
      />

      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.eventLabel ?? 'Activity Details'}
        subtitle={selectedEvent ? selectedEvent.timestamp : undefined}
        footer={
          <Button variant="secondary" onClick={() => setSelectedEvent(null)}>
            Close
          </Button>
        }
      >
        {selectedEvent && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10">
                <p className="text-xs text-[#94A3B8]">User</p>
                <p className="mt-1 font-medium text-[#F8FAFC]">
                  {selectedEvent.actorName} ({selectedEvent.actorRole})
                </p>
                <p className="text-xs text-[#94A3B8]">{selectedEvent.actorEmail}</p>
              </div>
              <div className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10">
                <p className="text-xs text-[#94A3B8]">File &amp; Outcome</p>
                <p className="mt-1 font-medium text-[#F8FAFC] truncate">{selectedEvent.fileName}</p>
                <p className="text-xs text-[#60A5FA]">
                  {OUTCOME_META[(selectedEvent.outcome || '').toLowerCase()]?.label || selectedEvent.outcome}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};