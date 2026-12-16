import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Inbox,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserX,
} from 'lucide-react';
import { Button, Card, Modal, PageHeader, Table } from '../../components/ui';
import { shareApi } from '../../services/api.js';

const PERMISSION_LABELS = {
  download_decrypt: 'View & Download',
  view_verify: 'View Only (Read-Only)',
  time_limited: 'Time-Limited Access',
};

const STATUS_META = {
  active: {
    label: 'Active Access',
    colorClass: 'text-[#3B82F6]',
    icon: <KeyRound className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />,
  },
  expired: {
    label: 'Expired',
    colorClass: 'text-amber-400',
    icon: <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
  revoked: {
    label: 'Revoked',
    colorClass: 'text-red-400',
    icon: <UserX className="w-3.5 h-3.5 text-red-400 shrink-0" />,
  },
};

export const SharedWithMePage = ({ isRefreshing = false }) => {
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedShare, setSelectedShare] = useState(null);

  const [passkeyInput, setPasskeyInput] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [unlockTokens, setUnlockTokens] = useState({});
  const [unwrappedInfo, setUnwrappedInfo] = useState({});

  const [previewState, setPreviewState] = useState({ url: null, mimeType: '', textContent: '', loading: false });
  const [unwrappingId, setUnwrappingId] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [computedDigestNote, setComputedDigestNote] = useState(null);
  const [downloadBanner, setDownloadBanner] = useState(null);
  const [actionError, setActionError] = useState(null);

  const clearPreviewUrl = () => {
    setPreviewState((prev) => {
      if (prev.url) URL.revokeObjectURL(prev.url);
      return { url: null, mimeType: '', textContent: '', loading: false };
    });
  };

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
    return () => {
      clearPreviewUrl();
    };
  }, []);

  const loadLivePreview = async (item, authSecret) => {
    clearPreviewUrl();
    setPreviewState((prev) => ({ ...prev, loading: true }));
    try {
      const { blob, mimeType } = await shareApi.previewSharedFileBlob(item.id, authSecret);
      const isText =
        mimeType.startsWith('text/') ||
        mimeType.includes('json') ||
        /\.(txt|md|csv|json|log|js|ts|jsx)$/i.test(item.fileName);

      if (isText) {
        const textContent = await blob.text();
        setPreviewState({ url: null, mimeType, textContent, loading: false });
      } else {
        const url = URL.createObjectURL(blob);
        setPreviewState({ url, mimeType, textContent: '', loading: false });
      }
    } catch (err) {
      setPreviewState({ url: null, mimeType: '', textContent: '', loading: false });
      setActionError(err.message || 'Unable to load preview.');
    }
  };

  const openVaultModal = async (row) => {
    clearPreviewUrl();
    setSelectedShare(row);
    setPasskeyInput('');
    setShowPasskey(false);
    setComputedDigestNote(null);
    setDownloadBanner(null);
    setActionError(null);

    if (row.status === 'active' && !row.passkeyProtected) {
      await handleUnwrapAndOpen(row, '');
    } else if (row.status === 'active' && unlockTokens[row.id]) {
      await loadLivePreview(row, { unlockToken: unlockTokens[row.id] });
    }
  };

  const handleCloseModal = () => {
    clearPreviewUrl();
    setSelectedShare(null);
    setPasskeyInput('');
    setActionError(null);
  };

  const handleUnwrapAndOpen = async (item, overridePasskey) => {
    if (item.status !== 'active') return;
    const keyToUse = overridePasskey !== undefined ? overridePasskey : passkeyInput.trim();

    if (item.passkeyProtected && !keyToUse && !unlockTokens[item.id]) {
      setActionError('Enter the Share Passkey provided by the sender.');
      return;
    }

    setUnwrappingId(item.id);
    setActionError(null);
    setDownloadBanner(null);
    try {
      const res = await shareApi.unwrapSharedFile(item.id, keyToUse);
      if (res?.unlockToken) {
        setUnlockTokens((prev) => ({ ...prev, [item.id]: res.unlockToken }));
      }
      setUnwrappedInfo((prev) => ({
        ...prev,
        [item.id]: res.previewText || 'File unlocked.',
      }));
      if (res?.share) {
        setShares((prev) => prev.map((s) => (s.id === item.id ? res.share : s)));
        setSelectedShare(res.share);
      }
      await loadLivePreview(item, {
        sharePasskey: keyToUse,
        unlockToken: res?.unlockToken || unlockTokens[item.id] || '',
      });
    } catch (err) {
      setActionError(err.message || 'Failed to unlock shared file.');
    } finally {
      setUnwrappingId(null);
    }
  };

  const handleVerifyIntegrity = async (item) => {
    setVerifyingId(item.id);
    setActionError(null);
    try {
      const res = await shareApi.verifySharedFile(item.id);
      if (res?.share) {
        setShares((prev) => prev.map((s) => (s.id === item.id ? res.share : s)));
        setSelectedShare(res.share);
      }
      setComputedDigestNote(
        res.verified
          ? `SHA-256 verified (${res.computedSha256?.slice(0, 18)}...)`
          : 'Integrity mismatch detected!'
      );
    } catch (err) {
      setActionError(err.message || 'Verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDownloadDecrypted = async (item) => {
    if (item.status !== 'active' || item.permission === 'view_verify') return;
    setDownloading(true);
    setActionError(null);
    try {
      await shareApi.downloadSharedFile(item.id, item.fileName, {
        sharePasskey: passkeyInput.trim(),
        unlockToken: unlockTokens[item.id] || '',
      });
      setDownloadBanner('Original file retrieved safely from CryptoVault.');
      await loadIncoming();
    } catch (err) {
      setActionError(err.message || 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const stats = useMemo(() => {
    const active = shares.filter((s) => s.status === 'active').length;
    const passkeyLocked = shares.filter((s) => s.status === 'active' && s.passkeyProtected).length;
    const blocked = shares.filter((s) => s.status !== 'active').length;
    return { total: shares.length, active, passkeyLocked, blocked };
  }, [shares]);

  const columns = [
    {
      key: 'fileName',
      header: 'Shared File',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F3F4F6] truncate max-w-[210px]">{row.fileName}</p>
          <p className="text-xs text-[#9CA3AF] font-mono-tabular">
            {row.vaultFileId} · {row.sizeLabel}
          </p>
        </div>
      ),
    },
    {
      key: 'senderName',
      header: 'Shared By',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F3F4F6]">{row.senderName}</p>
          <p className="text-xs text-[#9CA3AF] truncate max-w-[180px]">{row.senderEmail}</p>
        </div>
      ),
    },
    {
      key: 'permission',
      header: 'Policy & Duration',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-[#F3F4F6]">
            {PERMISSION_LABELS[row.permission] || row.permission}
          </p>
          <p className="text-xs text-[#9CA3AF]">
            {row.expiresAt ? `Expires ${row.expiresAt} UTC` : 'Active until revoked'}
          </p>
        </div>
      ),
    },
    {
      key: 'passkeyProtected',
      header: 'Lock',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF]">
          <Lock className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span>{row.passkeyProtected ? 'Passkey Required' : 'Direct Access'}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'State',
      render: (row) => {
        const meta = STATUS_META[row.status] || STATUS_META.active;
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
            {meta.icon}
            <span>{meta.label}</span>
          </span>
        );
      },
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant={row.status === 'active' ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            openVaultModal(row);
          }}
        >
          {row.status === 'active' ? 'Open File' : 'Inspect'}
        </Button>
      ),
    },
  ];

  const isSelectedUnlocked =
    selectedShare &&
    selectedShare.status === 'active' &&
    (!selectedShare.passkeyProtected || Boolean(unlockTokens[selectedShare.id]));

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Incoming Encrypted Files"
        title="Shared with Me"
        description="Unlock incoming files with the sender's Share Passkey, verify SHA-256 integrity, and preview or download according to policy."
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin' : ''}`} />}
            onClick={loadIncoming}
          >
            Refresh
          </Button>
        }
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-[#9CA3AF]">Total Incoming</p>
          <p className="mt-1 text-2xl font-semibold text-[#F3F4F6] tabular-nums">{stats.total}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#9CA3AF]">Active Shares</p>
          <p className="mt-1 text-2xl font-semibold text-[#3B82F6] tabular-nums">{stats.active}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#9CA3AF]">Passkey Protected</p>
          <p className="mt-1 text-2xl font-semibold text-[#F3F4F6] tabular-nums">{stats.passkeyLocked}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#9CA3AF]">Revoked / Expired</p>
          <p className="mt-1 text-2xl font-semibold text-[#9CA3AF] tabular-nums">{stats.blocked}</p>
        </Card>
      </section>

      <Table
        columns={columns}
        data={shares}
        onRowClick={openVaultModal}
        selectedRowId={selectedShare?.id ?? null}
        emptyState={
          <Card className="text-center py-12 space-y-2">
            <Inbox className="w-8 h-8 text-[#3B82F6] mx-auto" />
            <p className="text-sm font-medium text-[#F3F4F6]">No files shared with you yet</p>
            <p className="text-xs text-[#9CA3AF]">
              Files shared with your verified CryptoVault email will appear here automatically.
            </p>
          </Card>
        }
      />

      <Modal
        isOpen={Boolean(selectedShare)}
        onClose={handleCloseModal}
        title={selectedShare?.fileName ?? 'Shared File Vault'}
        subtitle={
          selectedShare
            ? `From ${selectedShare.senderName} (${selectedShare.senderEmail}) · ${
                PERMISSION_LABELS[selectedShare.permission] || selectedShare.permission
              }`
            : ''
        }
        footer={
          selectedShare && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <Button
                variant="secondary"
                loading={verifyingId === selectedShare.id}
                leftIcon={<ShieldCheck className="w-4 h-4" />}
                onClick={() => handleVerifyIntegrity(selectedShare)}
                disabled={selectedShare.status !== 'active'}
              >
                Verify Integrity
              </Button>

              <div className="flex items-center gap-2">
                {isSelectedUnlocked && selectedShare.permission !== 'view_verify' && (
                  <Button
                    variant="primary"
                    loading={downloading}
                    leftIcon={<Download className="w-4 h-4" />}
                    onClick={() => handleDownloadDecrypted(selectedShare)}
                  >
                    Download File
                  </Button>
                )}
                <Button variant="secondary" onClick={handleCloseModal}>
                  Close
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedShare && (
          <div className="space-y-4">
            {actionError && (
              <div className="p-3 rounded-[10px] bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {computedDigestNote && (
              <div className="p-3 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{computedDigestNote}</span>
              </div>
            )}

            {selectedShare.status !== 'active' ? (
              <div className="p-4 rounded-[12px] bg-red-500/10 border border-red-500/30 space-y-1.5">
                <p className="text-sm font-semibold text-red-400 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  {selectedShare.status === 'revoked' ? 'Access Revoked by Sender' : 'Access Duration Expired'}
                </p>
                <p className="text-xs text-[#D1D5DB]">
                  {selectedShare.status === 'revoked'
                    ? 'The sender revoked this grant. Even with the Share Passkey, this file cannot be opened.'
                    : `Access expired (${selectedShare.expiresAt || 'limit reached'}). Contact ${selectedShare.senderName} for a new share grant.`}
                </p>
              </div>
            ) : selectedShare.passkeyProtected && !unlockTokens[selectedShare.id] ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUnwrapAndOpen(selectedShare);
                }}
                className="p-4 rounded-[12px] bg-[#0E1117] border border-white/[0.10] space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-[#F3F4F6]">Enter Share Passkey to Open</p>
                    <p className="text-xs text-[#9CA3AF]">
                      {selectedShare.senderName} protected this file with a separate passkey. Once unlocked, you can open it freely while active.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showPasskey ? 'text' : 'password'}
                      value={passkeyInput}
                      onChange={(e) => setPasskeyInput(e.target.value)}
                      placeholder="Enter Share Passkey..."
                      autoComplete="off"
                      className="w-full h-10 pl-3 pr-10 rounded-[10px] bg-[#131720] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasskey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F3F4F6]"
                    >
                      {showPasskey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={unwrappingId === selectedShare.id}
                    leftIcon={<Unlock className="w-4 h-4" />}
                  >
                    Unlock
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#3B82F6]">
                    <Unlock className="w-3.5 h-3.5" />
                    {unwrappedInfo[selectedShare.id] || 'Access active'}
                  </span>
                  <span className="text-[#9CA3AF]">
                    {selectedShare.expiresAt ? `Expires ${selectedShare.expiresAt} UTC` : 'No expiry'}
                  </span>
                </div>

                {previewState.loading ? (
                  <div className="h-56 rounded-[12px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-xs text-[#9CA3AF]">
                    Loading decrypted preview...
                  </div>
                ) : previewState.url && previewState.mimeType.startsWith('image/') ? (
                  <div className="rounded-[12px] overflow-hidden bg-[#0E1117] border border-white/[0.08] p-2 flex justify-center">
                    <img
                      src={previewState.url}
                      alt={selectedShare.fileName}
                      className="max-h-[340px] object-contain rounded-[8px]"
                    />
                  </div>
                ) : previewState.url && previewState.mimeType.includes('pdf') ? (
                  <iframe
                    src={previewState.url}
                    title={selectedShare.fileName}
                    className="w-full h-[360px] rounded-[12px] border border-white/[0.08] bg-white"
                  />
                ) : previewState.textContent ? (
                  <pre className="p-3.5 rounded-[12px] bg-[#0E1117] border border-white/[0.08] text-xs text-[#E5E7EB] overflow-auto max-h-[320px] whitespace-pre-wrap">
                    {previewState.textContent}
                  </pre>
                ) : (
                  <div className="p-6 rounded-[12px] bg-[#0E1117] border border-white/[0.08] text-center space-y-2">
                    <FileText className="w-7 h-7 text-[#3B82F6] mx-auto" />
                    <p className="text-xs text-[#9CA3AF]">
                      Inline preview unavailable for this file format ({selectedShare.extension}). Use Download File below if permitted.
                    </p>
                  </div>
                )}

                {selectedShare.permission === 'view_verify' && (
                  <p className="text-xs text-[#9CA3AF]">
                    Read-Only Mode: Download is disabled by sender policy.
                  </p>
                )}
              </div>
            )}

            {downloadBanner && (
              <div className="p-3 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{downloadBanner}</span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SharedWithMePage;