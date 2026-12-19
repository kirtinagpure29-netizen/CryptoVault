import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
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

const DURATION_PRESETS = [
  { id: '2h', label: '2 Hours', hours: 2 },
  { id: '1d', label: '1 Day', hours: 24 },
  { id: '2d', label: '2 Days', hours: 48 },
  { id: 'custom', label: 'Custom', hours: 'custom' },
  { id: 'keep', label: 'Keep Current', hours: null },
];

export function AccessPermissionsPage({ isRefreshing = false }) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');

  const [editingRule, setEditingRule] = useState(null);
  const [draftDownload, setDraftDownload] = useState(false);
  const [draftReshare, setDraftReshare] = useState(false);
  const [draftDuration, setDraftDuration] = useState('keep');
  const [draftCustomExpiry, setDraftCustomExpiry] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState(null);

  const loadRules = async () => {
    setLoading(true);
    try {
      const data = await shareApi.listSharedByMe();
      setRules((data.shares || []).filter((s) => s.status !== 'revoked'));
    } catch {
      setRules([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  const stats = useMemo(() => {
    const total = rules.length;
    const viewOnly = rules.filter((r) => !r.permissions?.download && !r.permissions?.reshare).length;
    const downloadAllowed = rules.filter((r) => r.permissions?.download).length;
    const reshareAllowed = rules.filter((r) => r.permissions?.reshare).length;
    return { total, viewOnly, downloadAllowed, reshareAllowed };
  }, [rules]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rules.filter((r) => {
      if (filterType === 'view_only' && (r.permissions?.download || r.permissions?.reshare)) return false;
      if (filterType === 'download' && !r.permissions?.download) return false;
      if (filterType === 'reshare' && !r.permissions?.reshare) return false;
      if (!q) return true;
      return (
        r.fileName.toLowerCase().includes(q) ||
        r.recipientName.toLowerCase().includes(q) ||
        r.recipientEmail.toLowerCase().includes(q)
      );
    });
  }, [rules, searchQuery, filterType]);

  const openEditModal = (rule) => {
    setEditingRule(rule);
    setDraftDownload(Boolean(rule.permissions?.download));
    setDraftReshare(Boolean(rule.permissions?.reshare));
    setDraftDuration('keep');
    setDraftCustomExpiry('');
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (!editingRule) return;

    const chosen = DURATION_PRESETS.find((d) => d.id === draftDuration);
    const body = {
      permissions: {
        viewOnly: !draftDownload && !draftReshare,
        edit: false,
        download: draftDownload,
        reshare: draftReshare,
      },
    };
    if (chosen?.hours === 'custom' && draftCustomExpiry) {
      body.expiresAt = new Date(draftCustomExpiry).toISOString();
    } else if (chosen?.hours) {
      body.durationHours = chosen.hours;
    }

    setIsSaving(true);
    try {
      const res = await shareApi.updatePermissions(editingRule.id, body);
      if (res?.share) {
        setRules((prev) => prev.map((r) => (r.id === res.share.id ? res.share : r)));
        setSavedMessage(`Updated permissions for ${editingRule.recipientEmail}`);
        window.setTimeout(() => setSavedMessage(null), 2600);
      }
      setEditingRule(null);
    } finally {
      setIsSaving(false);
    }
  };

  const columns = [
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
        <div className="min-w-[180px]">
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
      key: 'expiresAt',
      header: 'Expiry',
      render: (row) => (
        <span className="text-xs text-[#94A3B8] whitespace-nowrap">
          {row.expiresAt || 'Until revoked'}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal className="w-3.5 h-3.5 text-[#3B82F6]" />}
          onClick={(e) => {
            e.stopPropagation();
            openEditModal(row);
          }}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Secure File Sharing"
        title="Access Permissions"
        description="Manage View Only, Download, Reshare permissions and expiry timers."
        actions={
          savedMessage ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedMessage}</span>
            </span>
          ) : undefined
        }
      />

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Total Rules</span>
            <ShieldCheck className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{stats.total}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">View Only</span>
            <Clock className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{stats.viewOnly}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Download Allowed</span>
            <Download className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{stats.downloadAllowed}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Reshare Allowed</span>
            <Share2 className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{stats.reshareAllowed}</p>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              aria-label="Search permissions"
              placeholder="Search file or recipient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[#0B0E14] border border-white/10">
            {[
              { id: 'all', label: 'All' },
              { id: 'view_only', label: 'View Only' },
              { id: 'download', label: 'Download' },
              { id: 'reshare', label: 'Reshare' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[6px] transition-colors cursor-pointer ${
                  filterType === tab.id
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
        data={filteredRules}
        rowKey={(row) => row.id}
        loading={isRefreshing || loading}
        onRowClick={openEditModal}
        emptyTitle="No active share rules"
        emptyDescription="Share a file first to configure permissions."
      />

      <Modal
        isOpen={Boolean(editingRule)}
        onClose={() => setEditingRule(null)}
        title="Edit Permissions"
        subtitle={editingRule ? `${editingRule.fileName} · ${editingRule.recipientEmail}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingRule(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-permission-form" variant="primary" loading={isSaving}>
              Save Changes
            </Button>
          </>
        }
      >
        {editingRule && (
          <form id="edit-permission-form" onSubmit={handleSaveRule} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-2">Permissions</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftDownload(false);
                    setDraftReshare(false);
                  }}
                  className={`px-3 py-2 rounded-[8px] border text-xs font-medium cursor-pointer ${
                    !draftDownload && !draftReshare
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#0B0E14] border-white/10 text-[#94A3B8]'
                  }`}
                >
                  View Only
                </button>
                <button
                  type="button"
                  onClick={() => setDraftDownload((v) => !v)}
                  className={`px-3 py-2 rounded-[8px] border text-xs font-medium cursor-pointer ${
                    draftDownload
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#0B0E14] border-white/10 text-[#94A3B8]'
                  }`}
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setDraftReshare((v) => !v)}
                  className={`px-3 py-2 rounded-[8px] border text-xs font-medium cursor-pointer ${
                    draftReshare
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-[#0B0E14] border-white/10 text-[#94A3B8]'
                  }`}
                >
                  Reshare
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-2">Update Expiry</label>
              <div className="flex flex-wrap gap-2">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraftDuration(preset.id)}
                    className={`px-3 py-1.5 rounded-[8px] border text-xs font-medium cursor-pointer ${
                      draftDuration === preset.id
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'bg-[#0B0E14] border-white/10 text-[#94A3B8]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {draftDuration === 'custom' && (
                <input
                  type="datetime-local"
                  value={draftCustomExpiry}
                  onChange={(e) => setDraftCustomExpiry(e.target.value)}
                  className="mt-2 w-full h-10 px-3 rounded-[8px] bg-[#0B0E14] border border-white/12 text-sm text-[#F8FAFC]"
                />
              )}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}