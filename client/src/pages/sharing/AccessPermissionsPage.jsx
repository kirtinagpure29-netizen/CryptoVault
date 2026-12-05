import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  SlidersHorizontal,
  Clock,
  Lock,
  Search,
  CheckCircle2,
  Download,
  Eye,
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

const INITIAL_RULES = [
  {
    id: 'perm-501',
    fileName: 'Q4_Financial_Audit_Report.pdf',
    driveFileId: '1BxiMVs0...qptlbs',
    recipientName: 'Aarav Kulkarni',
    recipientEmail: 'aarav.kulkarni@cryptovault.io',
    permission: 'download_decrypt',
    expiresAt: null,
    downloadsUsed: 1,
    maxDownloads: 5,
    requireChainVerification: true,
    updatedAt: '2026-12-03 19:05',
  },
  {
    id: 'perm-502',
    fileName: 'SmartContract_Deployment_Keys.docx',
    driveFileId: '1H9kLmP4...D5fGhJ',
    recipientName: 'Sneha Deshmukh',
    recipientEmail: 'sneha.deshmukh@cryptovault.io',
    permission: 'time_limited',
    expiresAt: '2026-12-10',
    downloadsUsed: 0,
    maxDownloads: 2,
    requireChainVerification: true,
    updatedAt: '2026-12-03 16:12',
  },
  {
    id: 'perm-503',
    fileName: 'Patient_Consent_Scan_04.png',
    driveFileId: '1MnO8pQr...IjK9Lm',
    recipientName: 'Rohan Patil',
    recipientEmail: 'rohan.patil@cryptovault.io',
    permission: 'view_verify',
    expiresAt: null,
    downloadsUsed: 0,
    maxDownloads: 1,
    requireChainVerification: true,
    updatedAt: '2026-12-02 22:10',
  },
  {
    id: 'perm-504',
    fileName: 'Architecture_Diagrams_Bundle.zip',
    driveFileId: '1QpR7xYz...C6fB0K',
    recipientName: 'Meera Joshi',
    recipientEmail: 'meera.joshi@cryptovault.io',
    permission: 'download_decrypt',
    expiresAt: null,
    downloadsUsed: 2,
    maxDownloads: null,
    requireChainVerification: false,
    updatedAt: '2026-12-01 14:40',
  },
];

const PERMISSION_META = {
  download_decrypt: {
    label: 'Download & Decrypt',
    description: 'Recipient can unwrap AES key, verify SHA-256, and download.',
    colorClass: 'text-[#06B6D4]',
  },
  view_verify: {
    label: 'Verify & Read-Only',
    description: 'Recipient can verify hash and preview inside vault without download.',
    colorClass: 'text-[#A855F7]',
  },
  time_limited: {
    label: 'Time-Limited Access',
    description: 'Access automatically locks after the configured expiry date.',
    colorClass: 'text-[#D946EF]',
  },
};

export function AccessPermissionsPage({ isRefreshing = false }) {
  const [rules, setRules] = useState(INITIAL_RULES);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');

  const [editingRule, setEditingRule] = useState(null);
  const [draftPermission, setDraftPermission] = useState('download_decrypt');
  const [draftExpiry, setDraftExpiry] = useState('2026-12-20');
  const [draftMaxDownloads, setDraftMaxDownloads] = useState('5');
  const [draftRequireChain, setDraftRequireChain] = useState(true);
  const [savedMessage, setSavedMessage] = useState(null);

  const stats = useMemo(() => {
    const total = rules.length;
    const downloadAllowed = rules.filter((r) => r.permission === 'download_decrypt').length;
    const timeLimited = rules.filter((r) => r.permission === 'time_limited').length;
    const chainEnforced = rules.filter((r) => r.requireChainVerification).length;
    return { total, downloadAllowed, timeLimited, chainEnforced };
  }, [rules]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rules.filter((r) => {
      if (filterType !== 'all' && r.permission !== filterType) return false;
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
    setDraftPermission(rule.permission);
    setDraftExpiry(rule.expiresAt ?? '2026-12-20');
    setDraftMaxDownloads(rule.maxDownloads === null ? 'unlimited' : String(rule.maxDownloads));
    setDraftRequireChain(rule.requireChainVerification);
  };

  const handleSaveRule = (e) => {
    e.preventDefault();
    if (!editingRule) return;

    const now = new Date();
    const formattedTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;

    const parsedMax = draftMaxDownloads === 'unlimited' ? null : Number(draftMaxDownloads);

    setRules((prev) =>
      prev.map((r) =>
        r.id === editingRule.id
          ? {
              ...r,
              permission: draftPermission,
              expiresAt: draftPermission === 'time_limited' ? draftExpiry : null,
              maxDownloads: parsedMax,
              requireChainVerification: draftRequireChain,
              updatedAt: formattedTime,
            }
          : r
      )
    );

    setSavedMessage(`Updated policy for ${editingRule.recipientName}`);
    setEditingRule(null);
    window.setTimeout(() => setSavedMessage(null), 2600);
  };

  const columns = [
    {
      key: 'file',
      header: 'Encrypted File',
      render: (row) => (
        <div className="min-w-[190px]">
          <p className="font-medium text-[#F3F4F6] truncate max-w-[230px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] font-mono-tabular">Drive {row.driveFileId}</p>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Authorized Recipient',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="text-sm text-[#F3F4F6]">{row.recipientName}</p>
          <p className="text-xs text-[#A1A1B8]">{row.recipientEmail}</p>
        </div>
      ),
    },
    {
      key: 'permission',
      header: 'Access Level',
      render: (row) => {
        const meta = PERMISSION_META[row.permission];
        return (
          <div className="whitespace-nowrap">
            <span className={`text-xs font-medium ${meta.colorClass}`}>{meta.label}</span>
            <p className="text-xs text-[#A1A1B8] tabular-nums">
              {row.expiresAt ? `Expires ${row.expiresAt}` : 'No expiry'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'limits',
      header: 'Quota & Chain Rule',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs text-[#F3F4F6] tabular-nums">
            {row.maxDownloads === null
              ? `${row.downloadsUsed} / Unlimited`
              : `${row.downloadsUsed} / ${row.maxDownloads} downloads`}
          </p>
          <p className="text-xs text-[#A1A1B8]">
            {row.requireChainVerification ? 'SHA-256 Chain Check Required' : 'Standard Decrypt'}
          </p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Policy',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-[#06B6D4]" />}
          onClick={(e) => {
            e.stopPropagation();
            openEditModal(row);
          }}
        >
          Edit Rule
        </Button>
      ),
    },
  ];

  if (isRefreshing) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Access Permissions"
          description="Loading recipient key-wrap policies and download quotas..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Access Permissions"
        description="Manage decryption rights, download limits, expiration schedules, and mandatory blockchain SHA-256 verification for every shared file."
        actions={
          savedMessage ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedMessage}</span>
            </span>
          ) : undefined
        }
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Active Share Rules</span>
            <ShieldCheck className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{stats.total} Rules</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Per-recipient wrapped AES keys</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Download & Decrypt</span>
            <Download className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">
              {stats.downloadAllowed} Grants
            </p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Full local decryption permitted</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Time-Limited Policies</span>
            <Clock className="w-4 h-4 text-[#D946EF]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">
              {stats.timeLimited} Grants
            </p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Auto-expiring access windows</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Chain Verification Enforced</span>
            <Lock className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">
              {stats.chainEnforced} / {stats.total}
            </p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Requires Solidity SHA-256 match</p>
          </div>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              aria-label="Search permissions"
              placeholder="Search file, recipient name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter permission levels"
            className="flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)]"
          >
            {[
              { id: 'all', label: 'All Rules' },
              { id: 'download_decrypt', label: 'Download & Decrypt' },
              { id: 'view_verify', label: 'Verify Only' },
              { id: 'time_limited', label: 'Time-Limited' },
            ].map((tab) => {
              const active = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterType(tab.id)}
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
        data={filteredRules}
        rowKey={(row) => row.id}
        onRowClick={openEditModal}
        selectedRowId={editingRule?.id ?? null}
        emptyState={
          <Card className="text-center py-12 space-y-3">
            <Eye className="w-8 h-8 text-[#A855F7] mx-auto" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">No matching permission rules</h2>
            <p className="text-sm text-[#A1A1B8]">
              Clear your search or switch filter tabs to view all active access policies.
            </p>
            <div className="pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setFilterType('all');
                }}
              >
                Reset Filters
              </Button>
            </div>
          </Card>
        }
      />

      <Modal
        isOpen={Boolean(editingRule)}
        onClose={() => setEditingRule(null)}
        title="Edit Access Permissions"
        subtitle={editingRule ? `${editingRule.fileName} · ${editingRule.recipientName}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingRule(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-permission-form" variant="primary">
              Save Policy
            </Button>
          </>
        }
      >
        {editingRule && (
          <form id="edit-permission-form" onSubmit={handleSaveRule} className="space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#A1A1B8]">Permission Level</label>
              <div className="space-y-2">
                {Object.keys(PERMISSION_META).map((key) => {
                  const active = draftPermission === key;
                  const meta = PERMISSION_META[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDraftPermission(key)}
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

            {draftPermission === 'time_limited' && (
              <Input
                type="date"
                label="Expiration Date"
                value={draftExpiry}
                onChange={(e) => setDraftExpiry(e.target.value)}
              />
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#A1A1B8]">Maximum Download Limit</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: '1', label: '1 Download' },
                  { id: '3', label: '3 Downloads' },
                  { id: '5', label: '5 Downloads' },
                  { id: 'unlimited', label: 'Unlimited' },
                ].map((opt) => {
                  const active = draftMaxDownloads === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftMaxDownloads(opt.id)}
                      className={[
                        'px-3 py-2 rounded-[8px] text-xs font-medium border transition-colors',
                        active
                          ? 'bg-[#1B1C2E] border-[#06B6D4] text-[#06B6D4]'
                          : 'bg-[#1B1C2E]/50 border-[rgba(168,85,247,0.16)] text-[#A1A1B8] hover:text-[#F3F4F6]',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDraftRequireChain((prev) => !prev)}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] flex items-center justify-between gap-3 text-left"
            >
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Enforce Blockchain SHA-256 Verification
                </p>
                <p className="text-xs text-[#A1A1B8]">
                  Block download unless decrypted file matches smart contract hash.
                </p>
              </div>
              <span
                className={[
                  'w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center',
                  draftRequireChain
                    ? 'bg-[#A855F7] justify-end'
                    : 'bg-[#24243B] justify-start border border-[rgba(168,85,247,0.3)]',
                ].join(' ')}
              >
                <span className="w-5 h-5 rounded-full bg-[#F3F4F6]" />
              </span>
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}