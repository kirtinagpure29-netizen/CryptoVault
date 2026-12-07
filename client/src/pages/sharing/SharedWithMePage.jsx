import React, { useEffect, useMemo, useState } from 'react';
import {
  Inbox,
  KeyRound,
  ShieldCheck,
  Lock,
  Search,
  ArrowUpDown,
  Copy,
  Check,
  Download,
  Eye,
  Clock,
  UserX,
  CheckCircle2,
  Unlock,
  AlertCircle,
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
    label: 'Ready to Unwrap',
    colorClass: 'text-[#06B6D4]',
    icon: <KeyRound className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />,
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

export const SharedWithMePage = ({ isRefreshing = false }) => {
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedShare, setSelectedShare] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [unwrappingId, setUnwrappingId] = useState(null);
  const [unwrappedPreviews, setUnwrappedPreviews] = useState({});
  const [computedDigestNote, setComputedDigestNote] = useState(null);
  const [downloadBanner, setDownloadBanner] = useState(null);
  const [actionError, setActionError] = useState(null);

  const loadIncoming = async () => {
    setLoading(true);
    try {
      const data = await shareApi.listSharedWithMe();
      setShares(data.shares || []);
    } catch {
      setShares([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIncoming();
  }, []);

  const metrics = useMemo(() => {
    const total = shares.length;
    const ready = shares.filter((s) => s.status === 'active').length;
    const verified = shares.filter((s) => s.chainVerified).length;
    const restricted = shares.filter((s) => s.status !== 'active').length;
    return { total, ready, verified, restricted };
  }, [shares]);

  const filteredShares = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = shares.filter((s) => {
      if (filterTab === 'ready' && s.status !== 'active') return false;
      if (filterTab === 'verified' && !s.chainVerified) return false;
      if (filterTab === 'locked' && s.status === 'active') return false;
      if (!q) return true;
      return (
        s.fileName.toLowerCase().includes(q) ||
        s.senderName.toLowerCase().includes(q) ||
        s.senderEmail.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.fileName.localeCompare(b.fileName);
      if (sortBy === 'sender') return a.senderName.localeCompare(b.senderName);
      return b.sharedAt.localeCompare(a.sharedAt);
    });
  }, [shares, searchQuery, filterTab, sortBy]);

  const openVaultModal = (row) => {
    setSelectedShare(row);
    setComputedDigestNote(null);
    setDownloadBanner(null);
    setActionError(null);
    setCopiedKey(false);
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

  const handleVerifyIntegrity = async (item) => {
    setVerifyingId(item.id);
    setComputedDigestNote(null);
    setActionError(null);
    try {
      const res = await shareApi.verifySharedFile(item.id);
      if (res?.share) {
        setShares((prev) => prev.map((s) => (s.id === item.id ? res.share : s)));
        setSelectedShare(res.share);
      }
      setComputedDigestNote(
        res.verified
          ? `SHA-256 verified against Solidity anchor ${item.blockchainTxId} (digest ${res.computedSha256.slice(
              0,
              16
            )}...).`
          : 'Integrity mismatch detected during SHA-256 verification.'
      );
    } catch (err) {
      setActionError(err.message || 'Verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleUnwrapKey = async (item) => {
    if (item.status !== 'active') return;
    setUnwrappingId(item.id);
    setDownloadBanner(null);
    setActionError(null);
    try {
      const res = await shareApi.unwrapSharedFile(item.id);
      setUnwrappedPreviews((prev) => ({
        ...prev,
        [item.id]: res.previewText || 'AES-256-GCM key unwrapped.',
      }));
    } catch (err) {
      setActionError(err.message || 'Failed to unwrap key.');
    } finally {
      setUnwrappingId(null);
    }
  };

  const handleDownloadDecrypted = async (item) => {
    if (item.status !== 'active' || item.permission === 'view_verify') return;
    setActionError(null);
    try {
      await shareApi.downloadSharedFile(item.id, item.fileName);
      setDownloadBanner('Original file retrieved and decrypted from CryptoVault storage.');
      await loadIncoming();
    } catch (err) {
      setActionError(err.message || 'Download failed.');
    }
  };

  const columns = [
    {
      key: 'file',
      header: 'Received File',
      render: (row) => (
        <div className="min-w-[195px]">
          <p className="font-medium text-[#F3F4F6] truncate max-w-[230px]">{row.fileName}</p>
          <p className="text-xs text-[#A1A1B8] tabular-nums">
            {row.extension} · {row.sizeLabel} · {row.sharedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'sender',
      header: 'Shared By',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="text-sm text-[#F3F4F6]">{row.senderName}</p>
          <p className="text-xs text-[#A1A1B8]">{row.senderEmail}</p>
        </div>
      ),
    },
    {
      key: 'permission',
      header: 'Permission & Vault Ref',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-medium text-[#F3F4F6]">
            {PERMISSION_LABELS[row.permission] || row.permission}
          </p>
          <p className="text-xs text-[#A1A1B8] font-mono-tabular">
            Drive {row.driveFileId}
            {row.expiresAt ? ` · Exp ${row.expiresAt}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Access & Chain Status',
      render: (row) => {
        const meta = STATUS_META[row.status] || STATUS_META.active;
        return (
          <div className="space-y-0.5 whitespace-nowrap">
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
              {meta.icon}
              <span>{meta.label}</span>
            </span>
            <p className="text-xs text-[#A1A1B8]">
              {row.chainVerified ? 'SHA-256 Verified' : 'Chain Check Pending'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Vault Action',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          leftIcon={
            row.status === 'active' ? (
              <KeyRound className="w-3.5 h-3.5 text-[#06B6D4]" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[#A1A1B8]" />
            )
          }
          onClick={(e) => {
            e.stopPropagation();
            openVaultModal(row);
          }}
        >
          {row.status === 'active' ? 'Open Vault' : 'Inspect'}
        </Button>
      ),
    },
  ];

  if (isRefreshing || loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          section="Member 3 · Secure File Sharing"
          title="Shared with Me"
          description="Loading encrypted files shared with your CryptoVault account..."
        />
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        section="Member 3 · Secure File Sharing"
        title="Shared with Me"
        description="Inspect encrypted files shared with your CryptoVault identity, unwrap AES-256-GCM keys using your RSA-OAEP Private Key, and verify SHA-256 integrity on the blockchain."
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Received Files</span>
            <Inbox className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.total} Files</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Encrypted vaults shared with you</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Ready to Decrypt</span>
            <KeyRound className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.ready} Ready</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Valid wrapped AES-256-GCM keys</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Verified on Chain</span>
            <ShieldCheck className="w-4 h-4 text-[#D946EF]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.verified} Verified</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Matched against Solidity SHA-256</p>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1B8]">Expired / Revoked</span>
            <Lock className="w-4 h-4 text-[#A855F7]" />
          </div>
          <div>
            <p className="text-2xl font-bold text-[#F3F4F6] tabular-nums">{metrics.restricted} Locked</p>
            <p className="mt-1 text-xs text-[#A1A1B8]">Key unwrapping disabled by sender</p>
          </div>
        </Card>
      </section>

      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              aria-label="Search received files"
              placeholder="Search filename, sender name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Filter received shares"
              className="flex items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.18)]"
            >
              {[
                { id: 'all', label: 'All' },
                { id: 'ready', label: 'Ready' },
                { id: 'verified', label: 'Verified' },
                { id: 'locked', label: 'Locked' },
              ].map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilterTab(tab.id)}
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
                  prev === 'newest' ? 'name' : prev === 'name' ? 'sender' : 'newest'
                )
              }
            >
              Sort: {sortBy === 'newest' ? 'Newest' : sortBy === 'name' ? 'File Name' : 'Sender'}
            </Button>
          </div>
        </div>
      </Card>

      <Table
        columns={columns}
        data={filteredShares}
        rowKey={(row) => row.id}
        onRowClick={openVaultModal}
        selectedRowId={selectedShare?.id ?? null}
        emptyState={
          <Card className="text-center py-12 space-y-3">
            <Inbox className="w-8 h-8 text-[#A855F7] mx-auto" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {shares.length === 0 ? 'No files shared with you yet' : 'No received files match this filter'}
            </h2>
            <p className="text-sm text-[#A1A1B8]">
              {shares.length === 0
                ? 'When another user shares an encrypted file with your email, it will appear here in real time.'
                : 'Reset your search query or switch back to All to inspect every incoming encrypted file.'}
            </p>
            {shares.length > 0 && (
              <div className="pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterTab('all');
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
        title={selectedShare?.fileName ?? 'Vault Inspection'}
        subtitle={
          selectedShare ? `Shared by ${selectedShare.senderName} · ${selectedShare.sharedAt}` : undefined
        }
        footer={
          selectedShare && (
            <>
              <Button variant="secondary" onClick={() => setSelectedShare(null)}>
                Close
              </Button>
              {selectedShare.status === 'active' && (
                <Button
                  variant="secondary"
                  loading={verifyingId === selectedShare.id}
                  leftIcon={<ShieldCheck className="w-4 h-4 text-[#06B6D4]" />}
                  onClick={() => handleVerifyIntegrity(selectedShare)}
                >
                  {selectedShare.chainVerified ? 'Re-Verify SHA-256' : 'Verify SHA-256'}
                </Button>
              )}
              {selectedShare.status === 'active' && !unwrappedPreviews[selectedShare.id] && (
                <Button
                  variant="primary"
                  loading={unwrappingId === selectedShare.id}
                  leftIcon={<KeyRound className="w-4 h-4" />}
                  onClick={() => handleUnwrapKey(selectedShare)}
                >
                  Unwrap AES Key
                </Button>
              )}
              {selectedShare.status === 'active' &&
                unwrappedPreviews[selectedShare.id] &&
                selectedShare.permission !== 'view_verify' && (
                  <Button
                    variant="primary"
                    leftIcon={<Download className="w-4 h-4" />}
                    onClick={() => handleDownloadDecrypted(selectedShare)}
                  >
                    Decrypt &amp; Download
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
                <p className="text-xs text-[#A1A1B8]">Sender Identity</p>
                <p className="mt-1 font-medium text-[#F3F4F6]">{selectedShare.senderName}</p>
                <p className="text-xs text-[#A1A1B8]">{selectedShare.senderEmail}</p>
              </div>
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)]">
                <p className="text-xs text-[#A1A1B8]">Permission &amp; Policy</p>
                <p className="mt-1 font-medium text-[#F3F4F6]">
                  {PERMISSION_LABELS[selectedShare.permission] || selectedShare.permission}
                </p>
                <p className="text-xs text-[#06B6D4]">
                  {STATUS_META[selectedShare.status]?.label}
                  {selectedShare.expiresAt ? ` · Expires ${selectedShare.expiresAt}` : ''}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.16)] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A1A1B8]">Wrapped AES-256-GCM Key (RSA-OAEP)</span>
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
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#A1A1B8]">
                  Blockchain SHA-256 Anchor ({selectedShare.blockchainTxId})
                </span>
                <span
                  className={`text-xs font-medium ${
                    selectedShare.chainVerified ? 'text-[#06B6D4]' : 'text-[#A855F7]'
                  }`}
                >
                  {selectedShare.chainVerified ? 'Verified Match' : 'Not Yet Checked'}
                </span>
              </div>
              <p className="text-xs font-mono-tabular text-[#F3F4F6] break-all">
                {selectedShare.sha256Hash}
              </p>
            </div>

            {actionError && (
              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(248,113,113,0.40)] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                <p className="text-xs text-[#F87171]">{actionError}</p>
              </div>
            )}

            {computedDigestNote && (
              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.40)] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                <p className="text-xs text-[#F3F4F6] leading-relaxed">{computedDigestNote}</p>
              </div>
            )}

            {selectedShare.status !== 'active' ? (
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(248,113,113,0.35)] flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                <p className="text-xs text-[#F3F4F6] leading-relaxed">
                  {selectedShare.status === 'revoked'
                    ? 'The sender has revoked this grant. Your RSA-OAEP Private Key can no longer unwrap the encrypted AES key payload for this file.'
                    : `Time-limited access expired on ${selectedShare.expiresAt}. Request a new key-wrapped grant from ${selectedShare.senderName}.`}
                </p>
              </div>
            ) : unwrappedPreviews[selectedShare.id] ? (
              <div className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.40)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4]">
                    <Unlock className="w-3.5 h-3.5" />
                    AES-256-GCM Key Unwrapped Locally
                  </span>
                  {selectedShare.permission === 'view_verify' && (
                    <span className="text-xs text-[#A855F7]">Read-Only Vault Preview</span>
                  )}
                </div>
                <p className="text-xs text-[#F3F4F6] leading-relaxed whitespace-pre-wrap">
                  {unwrappedPreviews[selectedShare.id]}
                </p>
                {selectedShare.permission === 'view_verify' && (
                  <p className="text-xs text-[#A1A1B8]">
                    Download is disabled by sender policy (Verify &amp; Read-Only).
                  </p>
                )}
              </div>
            ) : null}

            {downloadBanner && (
              <div className="p-3 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.40)] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#A855F7] shrink-0 mt-0.5" />
                <p className="text-xs text-[#F3F4F6]">{downloadBanner}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};