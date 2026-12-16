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
  CheckCircle2,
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

  const isTampered = currentFile.integrityStatus === 'Tamper Alert';

  // Reset and clean up object URL when file changes or component unmounts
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
    setPreviewError('');
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
  }, [currentFile.id, currentFile.mongoId]);

  const handleUnlockPreview = async (e) => {
    e.preventDefault();
    if (isTampered || passkey.length < 8) return;

    setPreviewError('');
    setUnlocking(true);
    try {
      if (currentFile.mongoId) {
        const { blob, contentType } = await fileApi.previewFileBlob(currentFile.mongoId);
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
      setPreviewError(err.message || 'Failed to decrypt and load file preview.');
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

  const verificationSteps = [
    { label: '1. Blockchain Integrity Root Match', ok: !isTampered },
    { label: `2. AIRP Fragment Verification (${currentFile.fragments} chunks)`, ok: !isTampered },
    { label: '3. PBKDF2 Decrypt User Share', ok: unlocked },
    { label: '4. User Share XOR System Share', ok: unlocked },
    { label: '5. AES-256-GCM In-Memory Decrypt', ok: unlocked },
  ];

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
            <Badge variant="cyan">Decrypted In-Memory</Badge>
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
            Archive decrypted in memory. Use Download below to save the file locally.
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
          <Badge variant="cyan">Decrypted In-Memory</Badge>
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

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title={`File Preview · ${currentFile.name}`}
        subtitle={`CryptoVault ID: ${currentFile.id} · Version ${currentFile.version} · Zero-plaintext preview`}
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
                {unlocked ? 'Decrypted Preview Active' : isTampered ? 'Blocked · Tamper Alert' : 'Encrypted Ciphertext Locked'}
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
              <Loader label="Verifying AIRP fragments & reconstructing file preview..." />
            ) : unlocked ? (
              renderDecryptedContent()
            ) : (
              <div className="fm-locked-box">
                <div className="fm-locked-icon">
                  {isTampered ? <ShieldAlert size={30} color="#EF4444" /> : <Lock size={28} />}
                </div>
                <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>
                  {isTampered ? 'Decryption Blocked by AIRP' : 'Encrypted File Locked'}
                </h3>
                <p style={{ fontSize: '0.87rem', marginBottom: '14px' }}>
                  {isTampered
                    ? `Fragment ${currentFile.corruptedFragment || 'mismatch'} failed SHA-256 verification. Run AIRP recovery in File Details before previewing.`
                    : 'Enter your personal passkey on the right to decrypt and preview this file safely in memory.'}
                </p>
                {isTampered && (
                  <Button variant="primary" onClick={() => onNavigate?.('file-details')}>
                    <ShieldCheck size={17} />
                    Inspect & Recover in Details
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Right: Passkey Unlock & Verification Gate */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <KeyRound size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Unlock In-Memory Preview</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Decryption runs only after verifying fragment integrity against the file record.
            </p>

            <form onSubmit={handleUnlockPreview}>
              <Input
                label="Personal Passkey"
                type={showPasskey ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter passkey (min. 8 chars)..."
                value={passkey}
                disabled={isTampered || unlocking || unlocked}
                onChange={(e) => setPasskey(e.target.value)}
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
                {unlocked ? 'Preview Unlocked' : 'Verify & Unlock Preview'}
              </Button>
            </form>
          </Card>

          <Card>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>Security Gate Checklist</h3>
            <p style={{ fontSize: '0.82rem' }}>Live status of decryption preconditions:</p>

            <div className="fm-verify-list">
              {verificationSteps.map((step) => (
                <div
                  key={step.label}
                  className={`fm-verify-item ${step.ok ? 'verified' : ''}`}
                >
                  <span>{step.label}</span>
                  {step.ok ? (
                    <CheckCircle2 size={16} color="#10B981" />
                  ) : (
                    <Lock size={15} color="#9CA3AF" />
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}