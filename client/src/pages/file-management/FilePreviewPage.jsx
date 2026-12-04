import React, { useState } from 'react';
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
  Image as ImageIcon,
  Archive,
  CheckCircle2,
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
import './FilePreviewPage.css';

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

  const isTampered = currentFile.integrityStatus === 'Tamper Alert';

  const handleUnlockPreview = async (e) => {
    e.preventDefault();
    if (isTampered || passkey.length < 8) return;
    setUnlocking(true);
    await new Promise((r) => setTimeout(r, 850));
    setUnlocking(false);
    setUnlocked(true);
  };

  const handleLockPreview = () => {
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
    if (currentFile.category === 'Images') {
      return (
        <div className="fm-image-frame" style={{ transform: `scale(${zoom})` }}>
          <ImageIcon size={54} color="#06B6D4" style={{ marginBottom: '12px' }} />
          <h3 style={{ fontSize: '1.1rem', marginBottom: '6px' }}>{currentFile.name}</h3>
          <p style={{ fontSize: '0.84rem' }}>
            Decrypted securely in browser memory after AES-256-GCM authentication tag verification.
          </p>
        </div>
      );
    }

    if (currentFile.category === 'Archives') {
      return (
        <div className="fm-doc-sheet" style={{ transform: `scale(${zoom})` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Archive size={22} color="#D946EF" />
            <h3 style={{ fontSize: '1.05rem' }}>{currentFile.name} — Verified Archive Contents</h3>
          </div>
          <p style={{ fontSize: '0.84rem', marginBottom: '16px' }}>
            Archive decrypted in memory. Use Download to save the reconstructed archive locally.
          </p>
          <div className="fm-verify-list">
            <div className="fm-verify-item verified">
              <span>/dataset_2026/checksums.sha256</span>
              <Badge variant="cyan">4.2 KB</Badge>
            </div>
            <div className="fm-verify-item verified">
              <span>/dataset_2026/records_part_01.json</span>
              <Badge variant="purple">64.0 MB</Badge>
            </div>
            <div className="fm-verify-item verified">
              <span>/dataset_2026/records_part_02.json</span>
              <Badge variant="purple">64.0 MB</Badge>
            </div>
          </div>
        </div>
      );
    }

    // Default: Documents preview
    return (
      <div className="fm-doc-sheet" style={{ transform: `scale(${zoom})` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={22} color="#06B6D4" />
            <h3 style={{ fontSize: '1.05rem' }}>{currentFile.name}</h3>
          </div>
          <Badge variant="cyan">Decrypted In-Memory</Badge>
        </div>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', marginBottom: '18px' }}>
          CryptoVault Authenticated Document Preview — All {currentFile.fragments} fragments verified against Integrity Root <code>{currentFile.integrityRoot}</code>.
        </p>
        <div className="fm-doc-line" style={{ width: '92%' }} />
        <div className="fm-doc-line" style={{ width: '85%' }} />
        <div className="fm-doc-line" style={{ width: '96%' }} />
        <div className="fm-doc-line" style={{ width: '74%', marginBottom: '22px' }} />
        <div className="fm-doc-line" style={{ width: '88%' }} />
        <div className="fm-doc-line" style={{ width: '91%' }} />
        <div className="fm-doc-line" style={{ width: '64%' }} />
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
              <Info size={16} color="#06B6D4" />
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
                  <Lock size={14} color="#D946EF" />
                  Lock & Clear
                </Button>
              </div>
            )}
          </div>

          <div className="fm-preview-stage">
            {unlocking ? (
              <Loader label="Verifying AIRP fragments & reconstructing 2-of-2 AES key..." />
            ) : unlocked ? (
              renderDecryptedContent()
            ) : (
              <div className="fm-locked-box">
                <div className="fm-locked-icon">
                  {isTampered ? <ShieldAlert size={30} color="#D946EF" /> : <Lock size={28} />}
                </div>
                <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>
                  {isTampered ? 'Decryption Blocked by AIRP' : 'Encrypted File Locked'}
                </h3>
                <p style={{ fontSize: '0.87rem', marginBottom: '14px' }}>
                  {isTampered
                    ? `Fragment ${currentFile.corruptedFragment || 'mismatch'} failed SHA-256 verification. Run AIRP recovery in File Details before previewing.`
                    : 'Enter your personal passkey on the right to decrypt your User Share, combine with the System Share, and preview this file safely in memory.'}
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
              <KeyRound size={20} color="#A855F7" />
              <h3 style={{ fontSize: '1.05rem' }}>Unlock In-Memory Preview</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Decryption runs only after AIRP verifies fragment integrity against the blockchain record.
            </p>

            <form onSubmit={handleUnlockPreview}>
              <Input
                label="Personal Passkey"
                type={showPasskey ? 'text' : 'password'}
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
                    <CheckCircle2 size={16} color="#06B6D4" />
                  ) : (
                    <Lock size={15} color="#A1A1B8" />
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