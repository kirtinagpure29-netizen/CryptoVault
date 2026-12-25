import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Lock,
  RefreshCw,
  Share2,
  ShieldAlert,
  Unlock,
  UserX,
} from 'lucide-react';
import { Button, Card, Modal, PageHeader, Table } from '../../components/ui';
import { shareApi } from '../../services/api.js';

const STATUS_META = {
  active: {
    label: 'Active',
    colorClass: 'text-emerald-400',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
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

export const SharedWithMePage = ({ isRefreshing = false, initialShareId = null }) => {
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedShare, setSelectedShare] = useState(null);
  const [autoOpenedId, setAutoOpenedId] = useState(null);

  const [passkeyInput, setPasskeyInput] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [unlockTokens, setUnlockTokens] = useState({});

  const [previewState, setPreviewState] = useState({
    url: null,
    mimeType: '',
    textContent: '',
    officeData: null,
    loading: false,
  });
  const [unwrappingId, setUnwrappingId] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadBanner, setDownloadBanner] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Reshare state
  const [showReshareBox, setShowReshareBox] = useState(false);
  const [reshareEmail, setReshareEmail] = useState('');
  const [reshareAllowDownload, setReshareAllowDownload] = useState(false);
  const [reshareAllowReshare, setReshareAllowReshare] = useState(false);
  const [reshareHours, setReshareHours] = useState(24);
  const [resharing, setResharing] = useState(false);
  const [reshareSuccess, setReshareSuccess] = useState('');

  const clearPreviewUrl = () => {
    setPreviewState((prev) => {
      if (prev.url) URL.revokeObjectURL(prev.url);
      return { url: null, mimeType: '', textContent: '', officeData: null, loading: false };
    });
  };

  const loadIncoming = async () => {
    setLoading(true);
    try {
      const data = await shareApi.listSharedWithMe();
      const list = data.shares || [];
      setShares(list);
      return list;
    } catch {
      setShares([]);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIncoming().then((list) => {
      if (initialShareId && autoOpenedId !== initialShareId) {
        const target = list.find((s) => s.id === initialShareId);
        if (target) {
          setAutoOpenedId(initialShareId);
          openVaultModal(target);
        }
      }
    });
    return () => {
      clearPreviewUrl();
    };
  }, [initialShareId]);

  const loadLivePreview = async (item, authSecret) => {
    clearPreviewUrl();
    setPreviewState((prev) => ({ ...prev, loading: true }));
    try {
      const lowerName = String(item.fileName || '').toLowerCase();
      if (lowerName.endsWith('.pptx') || lowerName.endsWith('.docx')) {
        const officeData = await shareApi.getOfficePreview(item.id, authSecret);
        setPreviewState({
          url: null,
          mimeType: '',
          textContent: '',
          officeData,
          loading: false,
        });
        return;
      }

      const { blob, mimeType } = await shareApi.previewSharedFileBlob(item.id, authSecret);
      const isText =
        mimeType.startsWith('text/') ||
        mimeType.includes('json') ||
        /\.(txt|md|csv|json|log|js|ts|jsx)$/i.test(item.fileName || '');

      if (isText) {
        const textContent = await blob.text();
        setPreviewState({ url: null, mimeType, textContent, officeData: null, loading: false });
      } else {
        const isPdfExt = lowerName.endsWith('.pdf');
        const finalBlob =
          isPdfExt && !mimeType.includes('pdf')
            ? new Blob([blob], { type: 'application/pdf' })
            : blob;
        const url = URL.createObjectURL(finalBlob);
        setPreviewState({
          url,
          mimeType: isPdfExt ? 'application/pdf' : mimeType,
          textContent: '',
          officeData: null,
          loading: false,
        });
      }
    } catch (err) {
      setPreviewState({ url: null, mimeType: '', textContent: '', officeData: null, loading: false });
      setActionError(err.message || 'Unable to load preview.');
    }
  };

  const openVaultModal = async (row) => {
    clearPreviewUrl();
    setSelectedShare(row);
    setPasskeyInput('');
    setShowPasskey(false);
    setDownloadBanner(null);
    setActionError(null);
    setShowReshareBox(false);
    setReshareEmail('');
    setReshareAllowDownload(Boolean(row.permissions?.download));
    setReshareAllowReshare(false);
    setReshareSuccess('');

    if (row.status === 'active' && !row.passkeyProtected) {
      await handleUnlockAndOpen(row, '');
    } else if (row.status === 'active' && unlockTokens[row.id]) {
      await loadLivePreview(row, { unlockToken: unlockTokens[row.id] });
    }
  };

  const handleCloseModal = () => {
    clearPreviewUrl();
    setSelectedShare(null);
    setPasskeyInput('');
    setActionError(null);
    setShowReshareBox(false);
    setReshareSuccess('');
  };

  const handleUnlockAndOpen = async (item, overridePasskey) => {
    if (item.status !== 'active') return;
    const keyToUse = overridePasskey !== undefined ? overridePasskey : passkeyInput.trim();

    if (item.passkeyProtected && !keyToUse && !unlockTokens[item.id]) {
      setActionError('Enter the temporary password from your email.');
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
      if (res?.share) {
        setShares((prev) => prev.map((s) => (s.id === item.id ? res.share : s)));
        setSelectedShare(res.share);
      }
      await loadLivePreview(item, {
        sharePasskey: keyToUse,
        unlockToken: res?.unlockToken || unlockTokens[item.id] || '',
      });
    } catch (err) {
      setActionError(err.message || 'Incorrect temporary password.');
    } finally {
      setUnwrappingId(null);
    }
  };

  const handleDownload = async (item) => {
    if (item.status !== 'active' || !item.permissions?.download) return;
    setDownloading(true);
    setActionError(null);
    try {
      await shareApi.downloadSharedFile(item.id, item.fileName, {
        sharePasskey: passkeyInput.trim(),
        unlockToken: unlockTokens[item.id] || '',
      });
      setDownloadBanner('File downloaded successfully.');
      await loadIncoming();
    } catch (err) {
      setActionError(err.message || 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleReshare = async (e) => {
    e.preventDefault();
    if (!selectedShare || !reshareEmail.trim()) return;
    setResharing(true);
    setActionError(null);
    setReshareSuccess('');
    try {
      const res = await shareApi.reshareFile(
        selectedShare.id,
        {
          recipientEmail: reshareEmail.trim().toLowerCase(),
          permissions: {
            viewOnly: !reshareAllowDownload && !reshareAllowReshare,
            edit: false,
            download: Boolean(selectedShare.permissions?.download && reshareAllowDownload),
            reshare: Boolean(selectedShare.permissions?.reshare && reshareAllowReshare),
          },
          durationHours: reshareHours,
        },
        {
          sharePasskey: passkeyInput.trim(),
          unlockToken: unlockTokens[selectedShare.id] || '',
        }
      );
      setReshareSuccess(
        `Reshared with ${reshareEmail.trim()}. Temporary password: ${res.temporaryPassword}`
      );
      setReshareEmail('');
    } catch (err) {
      setActionError(err.message || 'Reshare failed.');
    } finally {
      setResharing(false);
    }
  };

  const stats = useMemo(() => {
    const active = shares.filter((s) => s.status === 'active').length;
    const locked = shares.filter((s) => s.status === 'active' && s.passkeyProtected).length;
    const closed = shares.filter((s) => s.status !== 'active').length;
    return { total: shares.length, active, locked, closed };
  }, [shares]);

  const columns = [
    {
      key: 'fileName',
      header: 'File',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="text-sm font-medium text-[#F8FAFC] truncate max-w-[210px]">{row.fileName}</p>
          <p className="text-xs text-[#94A3B8]">
            {row.sizeLabel} · {row.sharedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'senderName',
      header: 'Shared By',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F8FAFC]">{row.senderName}</p>
          <p className="text-xs text-[#94A3B8] truncate max-w-[180px]">{row.senderEmail}</p>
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
      header: 'Expires',
      render: (row) => (
        <span className="text-xs text-[#94A3B8] whitespace-nowrap">
          {row.expiresAt || 'Until revoked'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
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
          {row.status === 'active' ? 'Open File' : 'Details'}
        </Button>
      ),
    },
  ];

  const isSelectedUnlocked =
    selectedShare &&
    selectedShare.status === 'active' &&
    (!selectedShare.passkeyProtected || Boolean(unlockTokens[selectedShare.id]));

  const canDownload = Boolean(selectedShare?.permissions?.download);
  const canReshare = Boolean(selectedShare?.permissions?.reshare);

  const isImagePreview =
    previewState.url &&
    (previewState.mimeType.startsWith('image/') ||
      /\.(png|jpe?g|gif|webp|svg)$/i.test(selectedShare?.fileName || ''));

  const isPdfPreview =
    previewState.url &&
    (previewState.mimeType.includes('pdf') || /\.pdf$/i.test(selectedShare?.fileName || ''));

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Secure File Sharing"
        title="Shared with Me"
        description="Open files shared directly with your account or unlocked with a temporary access password."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={`w-4 h-4 ${isRefreshing || loading ? 'animate-spin' : ''}`} />}
            onClick={loadIncoming}
          >
            Refresh
          </Button>
        }
      />

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-[#94A3B8]">Total Received</p>
          <p className="mt-1 text-2xl font-semibold text-[#F8FAFC] tabular-nums">{stats.total}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#94A3B8]">Active</p>
          <p className="mt-1 text-2xl font-semibold text-[#60A5FA] tabular-nums">{stats.active}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#94A3B8]">Password Protected</p>
          <p className="mt-1 text-2xl font-semibold text-[#F8FAFC] tabular-nums">{stats.locked}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#94A3B8]">Expired / Revoked</p>
          <p className="mt-1 text-2xl font-semibold text-[#94A3B8] tabular-nums">{stats.closed}</p>
        </Card>
      </section>

      <Table
        columns={columns}
        data={shares}
        rowKey={(row) => row.id}
        loading={loading}
        onRowClick={openVaultModal}
        emptyTitle="No files shared with you yet"
        emptyDescription="Files shared with your email will appear here."
      />

      <Modal
        isOpen={Boolean(selectedShare)}
        onClose={handleCloseModal}
        title={selectedShare?.fileName ?? 'Shared File'}
        subtitle={
          selectedShare
            ? `From ${selectedShare.senderName} · ${selectedShare.permissionLabel || 'View Only'}`
            : ''
        }
        size="lg"
        footer={
          selectedShare && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2">
                {isSelectedUnlocked && canReshare && (
                  <Button
                    variant="secondary"
                    icon={<Share2 className="w-4 h-4" />}
                    onClick={() => setShowReshareBox((v) => !v)}
                  >
                    Reshare
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {isSelectedUnlocked && canDownload && (
                  <Button
                    variant="primary"
                    loading={downloading}
                    icon={<Download className="w-4 h-4" />}
                    onClick={() => handleDownload(selectedShare)}
                  >
                    Download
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
              <div className="p-3 rounded-[8px] bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-start gap-2 text-xs text-[#F87171]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {selectedShare.status !== 'active' ? (
              <div className="p-4 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/30 space-y-1.5">
                <p className="text-sm font-semibold text-[#F87171] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  {selectedShare.status === 'revoked' ? 'Access Revoked' : 'Access Expired'}
                </p>
                <p className="text-xs text-[#CBD5E1]">
                  {selectedShare.status === 'revoked'
                    ? 'The file owner has revoked access to this file.'
                    : `This share expired (${selectedShare.expiresAt || 'limit reached'}).`}
                </p>
              </div>
            ) : selectedShare.passkeyProtected && !unlockTokens[selectedShare.id] ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUnlockAndOpen(selectedShare);
                }}
                className="p-4 rounded-[10px] bg-[#0B0E14] border border-white/10 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-[#F8FAFC]">Enter Temporary Password</p>
                    <p className="text-xs text-[#94A3B8]">
                      Enter the temporary access password sent to your email to open this file.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showPasskey ? 'text' : 'password'}
                      value={passkeyInput}
                      onChange={(e) => setPasskeyInput(e.target.value)}
                      placeholder="e.g. CV-XXXX-XXXX"
                      autoComplete="off"
                      className="w-full h-10 pl-3 pr-10 rounded-[8px] bg-[#131720] border border-white/12 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasskey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#F8FAFC]"
                    >
                      {showPasskey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={unwrappingId === selectedShare.id}
                    icon={<Unlock className="w-4 h-4" />}
                  >
                    Unlock
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-[8px] bg-[#0B0E14] border border-white/10 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#60A5FA]">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{selectedShare.permissionLabel || 'View Only'}</span>
                  </span>
                  <span className="text-[#94A3B8]">
                    {selectedShare.expiresAt ? `Expires ${selectedShare.expiresAt}` : 'Active'}
                  </span>
                </div>

                {previewState.loading ? (
                  <div className="h-52 rounded-[10px] bg-[#0B0E14] border border-white/10 flex items-center justify-center text-xs text-[#94A3B8]">
                    Decrypting and loading preview...
                  </div>
                ) : previewState.officeData?.type === 'pptx' ? (
                  previewState.officeData.slides?.length ? (
                    <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                      {previewState.officeData.slides.map((slide) => (
                        <div
                          key={slide.slideNumber}
                          className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10 space-y-1.5"
                        >
                          <p className="text-xs font-semibold text-[#60A5FA]">
                            Slide {slide.slideNumber}
                          </p>
                          {slide.lines?.length ? (
                            slide.lines.map((line, i) => (
                              <p key={i} className="text-xs text-[#E2E8F0] leading-relaxed">
                                {line}
                              </p>
                            ))
                          ) : (
                            <p className="text-xs text-[#64748B] italic">
                              Graphic slide (no text content)
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 rounded-[10px] bg-[#0B0E14] border border-white/10 text-center space-y-2">
                      <FileText className="w-7 h-7 text-[#3B82F6] mx-auto" />
                      <p className="text-xs text-[#94A3B8]">
                        No readable text found in slides.
                        {canDownload ? ' Click Download below.' : ''}
                      </p>
                    </div>
                  )
                ) : previewState.officeData?.type === 'docx' ? (
                  previewState.officeData.paragraphs?.length ? (
                    <div className="p-4 rounded-[10px] bg-[#0B0E14] border border-white/10 space-y-2 max-h-[360px] overflow-y-auto">
                      {previewState.officeData.paragraphs.map((p, idx) => (
                        <p key={idx} className="text-xs text-[#E2E8F0] leading-relaxed">
                          {p}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 rounded-[10px] bg-[#0B0E14] border border-white/10 text-center space-y-2">
                      <FileText className="w-7 h-7 text-[#3B82F6] mx-auto" />
                      <p className="text-xs text-[#94A3B8]">Document contains no readable text.</p>
                    </div>
                  )
                ) : isImagePreview ? (
                  <div className="rounded-[10px] overflow-hidden bg-[#0B0E14] border border-white/10 p-2 flex justify-center">
                    <img
                      src={previewState.url}
                      alt={selectedShare.fileName}
                      className="max-h-[340px] object-contain rounded-[8px]"
                    />
                  </div>
                ) : isPdfPreview ? (
                  <iframe
                    src={previewState.url}
                    title={selectedShare.fileName}
                    className="w-full h-[360px] rounded-[10px] border border-white/10 bg-white"
                  />
                ) : previewState.textContent ? (
                  <pre className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-white/10 text-xs text-[#F8FAFC] overflow-auto max-h-[320px] whitespace-pre-wrap">
                    {previewState.textContent}
                  </pre>
                ) : (
                  <div className="p-6 rounded-[10px] bg-[#0B0E14] border border-white/10 text-center space-y-2">
                    <FileText className="w-7 h-7 text-[#3B82F6] mx-auto" />
                    <p className="text-xs text-[#94A3B8]">
                      Preview unavailable for .{selectedShare.extension} files.
                      {canDownload ? ' Click Download below.' : ''}
                    </p>
                  </div>
                )}

                {!canDownload && !canReshare && (
                  <p className="text-xs text-[#94A3B8]">
                    View Only: Download and Reshare are disabled by the owner.
                  </p>
                )}

                {showReshareBox && canReshare && (
                  <form
                    onSubmit={handleReshare}
                    className="p-3.5 rounded-[10px] bg-[#0B0E14] border border-[#3B82F6]/40 space-y-3"
                  >
                    <p className="text-xs font-medium text-[#60A5FA]">Reshare File</p>
                    <input
                      type="email"
                      required
                      value={reshareEmail}
                      onChange={(e) => setReshareEmail(e.target.value)}
                      placeholder="Recipient email..."
                      className="w-full h-9 px-3 rounded-[8px] bg-[#131720] border border-white/12 text-xs text-[#F8FAFC]"
                    />
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#CBD5E1]">
                      {canDownload && (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={reshareAllowDownload}
                            onChange={(e) => setReshareAllowDownload(e.target.checked)}
                          />
                          <span>Allow Download</span>
                        </label>
                      )}
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reshareAllowReshare}
                          onChange={(e) => setReshareAllowReshare(e.target.checked)}
                        />
                        <span>Allow Reshare</span>
                      </label>
                      <select
                        value={reshareHours}
                        onChange={(e) => setReshareHours(Number(e.target.value))}
                        className="h-8 px-2 rounded-[6px] bg-[#131720] border border-white/12 text-xs text-[#F8FAFC]"
                      >
                        <option value={2}>2 Hours</option>
                        <option value={24}>1 Day</option>
                        <option value={48}>2 Days</option>
                      </select>
                      <Button type="submit" size="sm" variant="primary" loading={resharing}>
                        Send
                      </Button>
                    </div>
                    {reshareSuccess && <p className="text-xs text-emerald-400">{reshareSuccess}</p>}
                  </form>
                )}
              </div>
            )}

            {downloadBanner && (
              <div className="p-3 rounded-[8px] bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-400">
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