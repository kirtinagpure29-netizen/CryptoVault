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
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (/\.(txt|json|csv|md|log|js|jsx|ts|tsx|html|css|xml|py|sol|yaml|yml)$/.test(lower)) {
    return 'text/plain';
  }
  return serverContentType || 'application/octet-stream';
}

function sanitizeOfficeHtml(rawHtml = '') {
  return String(rawHtml)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+="[^"]*"/gi, '')
    .replace(/\son[a-z]+='[^']*'/gi, '');
}

export default function FilePreviewPage({ file, onNavigate }) {
  const currentFile = file || {
    id: 'CV-1001',
    name: 'Project.pdf',
    category: 'Documents',
    size: 0,
    encryptedSize: 0,
    fragments: 1,
    version: 'v1.0',
    recoveryEnabled: true,
    integrityStatus: 'Verified',
    driveFileId: 'local',
    integrityRoot: '0xpending',
  };

  const [passkey, setPasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMime, setPreviewMime] = useState('');
  const [textContent, setTextContent] = useState('');
  const [officeHtml, setOfficeHtml] = useState('');
  const [previewError, setPreviewError] = useState('');

  const [cipherLoading, setCipherLoading] = useState(false);
  const [cipherPreview, setCipherPreview] = useState(null);
  const [cipherFormat, setCipherFormat] = useState('raw');

  const isTampered = currentFile.integrityStatus === 'Tamper Alert';

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    setUnlocked(false);
    setPasskey('');
    setZoom(1);
    setTextContent('');
    setOfficeHtml('');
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
        const res = await fileApi.decryptPreviewBlob(currentFile.mongoId, passkey);

        if (res.previewType === 'office-html' && res.officeHtml) {
          setOfficeHtml(sanitizeOfficeHtml(res.officeHtml));
          setPreviewMime('text/html');
        } else if (res.blob) {
          const mime = inferMimeType(currentFile.name, res.contentType);
          setPreviewMime(mime);
          if (mime.startsWith('text/') || mime === 'application/json') {
            const text = await res.blob.text();
            setTextContent(text);
          } else {
            const typedBlob = res.blob.type === mime ? res.blob : new Blob([res.blob], { type: mime });
            setPreviewUrl(URL.createObjectURL(typedBlob));
          }
        }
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
    setOfficeHtml('');
    setPreviewError('');
    setUnlocked(false);
    setPasskey('');
    setZoom(1);
  };

  const renderDecryptedContent = () => {
    const lowerName = (currentFile.name || '').toLowerCase();
    const isImage =
      previewMime.startsWith('image/') ||
      /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(lowerName);
    const isPdf = previewMime === 'application/pdf' || lowerName.endsWith('.pdf');
    const isVideo = previewMime.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(lowerName);
    const isAudio = previewMime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(lowerName);

    if (officeHtml) {
      return (
        <div
          className="office-preview-shell w-full"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          dangerouslySetInnerHTML={{ __html: officeHtml }}
        />
      );
    }

    if (isImage && previewUrl) {
      return (
        <div
          className="flex flex-col items-center justify-center w-full h-full overflow-auto p-3"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
          <img
            src={previewUrl}
            alt={currentFile.name}
            className="max-w-full max-h-[520px] rounded-lg object-contain border border-white/10 shadow-md"
          />
        </div>
      );
    }

    if (isPdf && previewUrl) {
      return (
        <div className="w-full h-[540px] rounded-lg overflow-hidden border border-white/10 bg-white">
          <object data={previewUrl} type="application/pdf" className="w-full h-full">
            <iframe src={previewUrl} title={currentFile.name} className="w-full h-full border-0" />
          </object>
        </div>
      );
    }

    if (isVideo && previewUrl) {
      return (
        <div className="w-full flex justify-center bg-black rounded-lg p-3">
          <video src={previewUrl} controls className="max-w-full max-h-[480px] rounded-md" />
        </div>
      );
    }

    if (isAudio && previewUrl) {
      return (
        <div className="w-full flex flex-col items-center gap-4 p-8">
          <FileText size={28} color="#3B82F6" />
          <p className="text-sm font-medium">{currentFile.name}</p>
          <audio src={previewUrl} controls className="w-full max-w-md" />
        </div>
      );
    }

    if (textContent) {
      return (
        <div
          className="fm-doc-sheet w-full overflow-auto max-h-[520px]"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText size={18} color="#3B82F6" />
              <h3 className="text-sm font-semibold">{currentFile.name}</h3>
            </div>
            <Badge variant="cyan">Temporary Preview</Badge>
          </div>
          <pre className="text-xs leading-relaxed whitespace-pre-wrap break-words font-mono p-3 rounded-lg bg-black/20">
            {textContent}
          </pre>
        </div>
      );
    }

    return (
      <div className="fm-doc-sheet">
        <div className="flex items-center gap-2 mb-3">
          <FileText size={20} color="#3B82F6" />
          <h3 className="text-base font-semibold">{currentFile.name}</h3>
        </div>
        <p className="text-sm mb-4">
          Inline preview is not available for this binary format. Download to open it locally.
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
        <Card active={unlocked}>
          <div className="fm-preview-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Badge variant={unlocked ? 'cyan' : isTampered ? 'pink' : 'purple'}>
                {unlocked ? <Unlock size={13} /> : <Lock size={13} />}
                {unlocked ? 'Temporary Preview Active' : isTampered ? 'Blocked · Tamper Alert' : 'Encrypted File'}
              </Badge>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {unlocked ? 'Stored file remains encrypted' : currentFile.category}
              </span>
            </div>

            {unlocked && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                  variant="secondary"
                  onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(1)))}
                  style={{ height: '34px', padding: '0 10px' }}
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
              <Loader label="Verifying passkey & preparing inline preview..." />
            ) : unlocked ? (
              renderDecryptedContent()
            ) : isTampered ? (
              <div className="fm-locked-box">
                <div className="fm-locked-icon">
                  <ShieldAlert size={30} color="#EF4444" />
                </div>
                <h3 className="text-lg mb-2">Preview Blocked</h3>
                <p className="text-sm mb-3">
                  File integrity check failed. Run recovery in File Details before previewing.
                </p>
                <Button variant="primary" onClick={() => onNavigate?.('file-details')}>
                  <ShieldCheck size={17} />
                  Inspect & Recover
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
                  {displayedCiphertext || 'Encrypted file content cannot be read without your passkey.'}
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <KeyRound size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Unlock Preview</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Enter your personal passkey to preview PDF, PPTX, DOCX, XLSX, CSV, images, media, ZIP, and text files inline.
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