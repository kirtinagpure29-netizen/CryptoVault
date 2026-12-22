import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Download,
  Info,
  ZoomIn,
  ZoomOut,
  FileText,
  Archive,
  AlertCircle,
} from 'lucide-react';
import {
  AppLayout,
  PageHeader,
  Card,
  Button,
  Input,
  Badge,
  Loader,
} from '../../components/ui/fmUi';
import { fileApi } from '../../services/api.js';
import './FilePreviewPage.css';

function inferMimeType(fileName = '', serverContentType = '') {
  if (serverContentType && serverContentType !== 'application/octet-stream') {
    return serverContentType.split(';')[0].trim();
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (/\.(txt|json|csv|md|log|js|jsx|ts|tsx|html|css|xml)$/.test(lower)) return 'text/plain';
  return serverContentType || 'application/octet-stream';
}

export default function FilePreviewPage({ file, onNavigate }) {
  const currentFile = file || {
    id: 'CV-1001',
    name: 'Project.pdf',
    category: 'Documents',
    size: 42 * 1024 * 1024,
    encryptedSize: 43.2 * 1024 * 1024,
    fragments: 16,
    version: 'v1.2',
    recoveryEnabled: true,
    integrityStatus: 'Verified',
    driveFileId: '1A9xK8mQp2_DriveEnc',
    integrityRoot: '0x9f3a8c...41e2b7',
  };

  const [passkey, setPasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMime, setPreviewMime] = useState('');
  const [textContent, setTextContent] = useState('');
  const [previewError, setPreviewError] = useState('');

  // State for raw encrypted ciphertext preview
  const [cipherLoading, setCipherLoading] = useState(false);
  const [cipherPreview, setCipherPreview] = useState(null);
  const [cipherFormat, setCipherFormat] = useState('raw'); // 'raw' | 'base64' | 'hex'

  const isTampered = currentFile.integrityStatus === 'Tamper Alert';

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Reset & automatically fetch raw encrypted ciphertext when opening Preview
  useEffect(() => {
    setUnlocked(false);
    setPasskey('');
    setZoom(1);
    setTextContent('');
    setPreviewError('');
    setCipherPreview(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });

    let cancelled = false;
    if (currentFile.mongoId) {
      setCipherLoading(true);
      fileApi
        .getEncryptedPreview(currentFile.mongoId)
        .then((data) => {
          if (!cancelled) setCipherPreview(data);
        })
        .catch(() => {
          if (!cancelled) setCipherPreview(null);
        })
        .finally(() => {
          if (!cancelled) setCipherLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [currentFile.id, currentFile.mongoId]);

  const handleUnlockPreview = async (e) => {
    e.preventDefault();
    if (isTampered || passkey.length < 8) return;

    setPreviewError('');
    setUnlocking(true);
    try {
      if (currentFile.mongoId) {
        const { blob, contentType } = await fileApi.decryptPreviewBlob(
          currentFile.mongoId,
          passkey
        );
        const mime = inferMimeType(currentFile.name, contentType);
        setPreviewMime(mime);

        if (mime.startsWith('text/')) {
          const text = await blob.text();
          setTextContent(text);
        } else {
          const typedBlob = blob.type === mime ? blob : new Blob([blob], { type: mime });
          const objectUrl = URL.createObjectURL(typedBlob);
          setPreviewUrl(objectUrl);
        }
      } else {
        await new Promise((r) => setTimeout(r, 600));
      }
      setUnlocked(true);
    } catch (err) {
      setPreviewError(err.message || 'Failed to unlock and load file preview.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewMime('');
    setTextContent('');
    setPreviewError('');
    setUnlocked(false);
    setPasskey('');
    setZoom(1);
  };

  const renderDecryptedContent = () => {
    const isImage =
      previewMime.startsWith('image/') ||
      currentFile.category === 'Images' ||
      /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(currentFile.name || '');

    const isPdf =
      previewMime === 'application/pdf' ||
      /\.pdf$/i.test(currentFile.name || '');

    if (isImage && previewUrl) {
      return (
        <div
          className="flex flex-col items-center justify-center w-full h-full overflow-auto p-3"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
          <img
            src={previewUrl}
            alt={currentFile.name}
            className="max-w-full max-h-[460px] rounded-lg object-contain border border-white/10 shadow-md"
          />
          <p className="text-xs text-[#9CA3AF] mt-3">{currentFile.name}</p>
        </div>
      );
    }

    if (isPdf && previewUrl) {
      return (
        <div className="w-full h-[480px] rounded-lg overflow-hidden border border-white/10 bg-white">
          <iframe
            src={previewUrl}
            title={currentFile.name}
            className="w-full h-full border-0"
          />
        </div>
      );
    }

    if (textContent) {
      return (
        <div
          className="fm-doc-sheet w-full overflow-auto max-h-[460px]"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={18} color="#3B82F6" />
              <h3 style={{ fontSize: '0.95rem' }}>{currentFile.name}</h3>
            </div>
            <Badge variant="cyan">Temporary Preview</Badge>
          </div>
          <pre className="text-xs leading-relaxed whitespace-pre-wrap break-words font-mono p-3 rounded-lg bg-black/20">
            {textContent}
          </pre>
        </div>
      );
    }

    if (currentFile.category === 'Archives') {
      return (
        <div className="fm-doc-sheet" style={{ transform: `scale(${zoom})` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Archive size={22} color="#3B82F6" />
            <h3 style={{ fontSize: '1.05rem' }}>{currentFile.name} — Archive Ready</h3>
          </div>
          <p style={{ fontSize: '0.84rem', marginBottom: '16px' }}>
            Archive unlocked for preview. Use Download below to save the file locally.
          </p>
          <Button variant="primary" onClick={() => onNavigate?.('download-confirm')}>
            <Download size={16} />
            Download Archive
          </Button>
        </div>
      );
    }

    return (
      <div className="fm-doc-sheet" style={{ transform: `scale(${zoom})` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={22} color="#3B82F6" />
            <h3 style={{ fontSize: '1.05rem' }}>{currentFile.name}</h3>
          </div>
          <Badge variant="cyan">Temporary Preview</Badge>
        </div>
        <p style={{ fontSize: '0.85rem', marginBottom: '16px' }}>
          This file format cannot be rendered inline in the browser. Use Download to open it locally.
        </p>
        <Button variant="primary" onClick={() => onNavigate?.('download-confirm')}>
          <Download size={16} />
          Download File
        </Button>
      </div>
    );
  };

  const displayedCiphertext =
    cipherFormat === 'base64'
      ? cipherPreview?.base64Snippet
      : cipherFormat === 'hex'
      ? cipherPreview?.hexSnippet
      : cipherPreview?.rawSymbols;

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title={`File Preview · ${currentFile.name}`}
        subtitle={`CryptoVault ID: ${currentFile.id} · Version ${currentFile.version}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('files')}>
              <ArrowLeft size={16} />
              My Files
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('file-details')}>
              <Info size={16} color="#3B82F6" />
              File Details
            </Button>
            <Button variant="primary" onClick={() => onNavigate?.('download-confirm')}>
              <Download size={16} />
              Download
            </Button>
          </>
        }
      />

      <div className="fm-preview-layout">
        {/* Left: Secure Preview Stage */}
        <Card active={unlocked}>
          <div className="fm-preview-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Badge variant={unlocked ? 'cyan' : isTampered ? 'pink' : 'purple'}>
                {unlocked ? <Unlock size={13} /> : <Lock size={13} />}
                {unlocked ? 'Preview Active' : isTampered ? 'Blocked · Tamper Alert' : 'Encrypted File'}
              </Badge>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {currentFile.category}
              </span>
            </div>

            {unlocked && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                  variant="secondary"
                  onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(1)))}
                  style={{ height: '34px', padding: '0 10px' }}
                  aria-label="Zoom out"
                >
                  <ZoomOut size={15} />
                </Button>
                <span style={{ fontSize: '0.82rem', minWidth: '44px', textAlign: 'center' }}>
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  variant="secondary"
                  onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))}
                  style={{ height: '34px', padding: '0 10px' }}
                  aria-label="Zoom in"
                >
                  <ZoomIn size={15} />
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleLockPreview}
                  style={{ height: '34px', fontSize: '0.8rem' }}
                >
                  <Lock size={14} color="#EF4444" />
                  Lock & Clear
                </Button>
              </div>
            )}
          </div>

          <div className="fm-preview-stage">
            {unlocking ? (
              <Loader label="Verifying passkey & preparing temporary preview..." />
            ) : unlocked ? (
              renderDecryptedContent()
            ) : isTampered ? (
              <div className="fm-locked-box">
                <div className="fm-locked-icon">
                  <ShieldAlert size={30} color="#EF4444" />
                </div>
                <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>
                  Preview Blocked
                </h3>
                <p style={{ fontSize: '0.87rem', marginBottom: '14px' }}>
                  File integrity check failed. Run recovery in File Details before previewing.
                </p>
                <Button variant="primary" onClick={() => onNavigate?.('file-details')}>
                  <ShieldCheck size={17} />
                  Inspect & Recover in Details
                </Button>
              </div>
            ) : cipherLoading ? (
              <Loader label="Loading stored encrypted content..." />
            ) : (
              <div className="w-full h-full flex flex-col justify-between p-4 gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock size={18} color="#A855F7" />
                    <span className="text-sm font-semibold">
                      Stored Encrypted Content ({cipherPreview?.algorithm || 'AES-256-GCM'})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[
                      { id: 'raw', label: 'Unreadable Text' },
                      { id: 'base64', label: 'Base64' },
                      { id: 'hex', label: 'Hex' },
                    ].map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setCipherFormat(fmt.id)}
                        className={`px-2.5 py-1 rounded text-xs cursor-pointer border ${
                          cipherFormat === fmt.id
                            ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                            : 'bg-black/20 border-white/10 text-gray-400'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <pre className="w-full flex-1 min-h-[240px] max-h-[320px] overflow-auto p-4 rounded-lg bg-black/40 border border-purple-500/30 font-mono text-xs text-purple-200 whitespace-pre-wrap break-all leading-relaxed">
                  {displayedCiphertext ||
                    '¥9@#kL!m$7vP&2xQz8^R*4wN+1bC... (Encrypted file content cannot be read without your passkey)'}
                </pre>

                <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span>
                    {cipherPreview
                      ? `Showing encrypted preview (${cipherPreview.totalEncryptedBytes} encrypted bytes stored on server).`
                      : 'Raw file cannot be read without your passkey.'}
                  </span>
                  <span>Enter passkey on the right to preview →</span>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Right: Passkey Unlock */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <KeyRound size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Unlock Preview</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Enter your personal passkey to temporarily view this file. The stored file remains encrypted in the vault.
            </p>

            <form onSubmit={handleUnlockPreview}>
              <Input
                label="Personal Passkey"
                type={showPasskey ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter passkey (min. 8 chars)..."
                value={passkey}
                disabled={isTampered || unlocking || unlocked}
                onChange={(e) => {
                  setPasskey(e.target.value);
                  if (previewError) setPreviewError('');
                }}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPasskey((v) => !v)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                    aria-label="Toggle passkey visibility"
                  >
                    {showPasskey ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                }
              />

              {previewError && (
                <div className="flex items-center gap-2 text-xs text-[#EF4444] mt-3">
                  <AlertCircle size={15} />
                  <span>{previewError}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                loading={unlocking}
                disabled={isTampered || passkey.length < 8 || unlocked}
                style={{ width: '100%', marginTop: '16px' }}
              >
                <Unlock size={17} />
                {unlocked ? 'Preview Unlocked' : 'Unlock & Preview'}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}