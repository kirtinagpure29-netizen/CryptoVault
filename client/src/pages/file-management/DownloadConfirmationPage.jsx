import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
  HardDrive,
  CheckCircle2,
  Layers,
  Info,
  Lock,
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
import './DownloadConfirmationPage.css';
import { fileApi } from '../../services/api.js';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

const DOWNLOAD_STAGES = [
  '1. Fetch Encrypted File from Vault Storage',
  '2. Integrity Verification & Recovery Check',
  '3. PBKDF2 Derive Key & Decrypt User Share',
  '4. Reconstruct AES Key (User Share XOR System Share)',
  '5. AES-256-GCM Verify & Save Decrypted File',
];

export default function DownloadConfirmationPage({
  file,
  onNavigate,
  onUpdateFile,
}) {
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
  const [downloading, setDownloading] = useState(false);
  const [stageIndex, setStageIndex] = useState(-1);
  const [completed, setCompleted] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const isTampered = currentFile.integrityStatus === 'Tamper Alert';
  const blockedByNoRecovery = isTampered && !currentFile.recoveryEnabled;
  const canStartDownload = !blockedByNoRecovery && passkey.length >= 8 && !downloading;

  const handleConfirmDownload = async (e) => {
    e.preventDefault();
    if (!canStartDownload) return;

    setDownloadError('');
    setDownloading(true);
    setCompleted(false);

    try {
      for (let i = 0; i < DOWNLOAD_STAGES.length; i++) {
        setStageIndex(i);
        await new Promise((r) => setTimeout(r, 400));
      }

      if (currentFile.mongoId) {
        await fileApi.downloadFile(currentFile.mongoId, currentFile.name, passkey);
      }

      // If file had a Tamper Alert and recovery protection was ON, mark it recovered & verified
      if (isTampered && currentFile.recoveryEnabled) {
        onUpdateFile?.({
          ...currentFile,
          integrityStatus: 'Verified',
          corruptedFragment: null,
        });
      }

      setStageIndex(DOWNLOAD_STAGES.length);
      setCompleted(true);
    } catch (err) {
      setDownloadError(err.message || 'Invalid passkey or AES-256-GCM decryption failed.');
      setStageIndex(-1);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title="Confirm Secure Download"
        subtitle={`Verify integrity and reconstruct the 2-of-2 AES-256-GCM key to decrypt ${currentFile.name}.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('files')}>
              <ArrowLeft size={16} />
              Back to My Files
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('file-details')}>
              <Info size={16} color="#3B82F6" />
              File Details
            </Button>
          </>
        }
      />

      <div className="fm-download-grid">
        {/* Left: File & Integrity Confirmation Summary */}
        <Card active={isTampered}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <HardDrive size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.08rem' }}>Download Confirmation Summary</h3>
            </div>
            <Badge variant={isTampered ? 'pink' : 'cyan'}>
              {isTampered ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />}
              {currentFile.integrityStatus}
            </Badge>
          </div>

          <div className="fm-download-row">
            <span className="fm-download-label">File Name</span>
            <strong>{currentFile.name}</strong>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">CryptoVault File ID</span>
            <span>{currentFile.id} · {currentFile.version}</span>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">Decrypted / Encrypted Size</span>
            <span>
              {formatBytes(currentFile.size)} / {formatBytes(currentFile.encryptedSize)}
            </span>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">Fragments & AIRP Recovery</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Badge variant="purple">
                <Layers size={12} /> {currentFile.fragments} chunks
              </Badge>
              <Badge variant={currentFile.recoveryEnabled ? 'cyan' : 'purple'}>
                {currentFile.recoveryEnabled ? 'Recovery ON' : 'Recovery OFF'}
              </Badge>
            </span>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">Encrypted Vault Storage Source ID</span>
            <code>{currentFile.driveFileId}</code>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">On-Chain Integrity Root</span>
            <code>{currentFile.integrityRoot}</code>
          </div>

          {isTampered && currentFile.recoveryEnabled && !completed && (
            <div
              style={{
                marginTop: '14px',
                padding: '12px',
                borderRadius: '10px',
                background: 'var(--tint-purple)',
                border: '1px solid var(--border-active)',
                fontSize: '0.83rem',
                display: 'flex',
                gap: '10px',
              }}
            >
              <ShieldCheck size={18} color="#3B82F6" style={{ flexShrink: 0 }} />
              <span>
                Tamper detected at <strong>{currentFile.corruptedFragment || 'fragment'}</strong>. Because AIRP Recovery is ON, CryptoVault will automatically recover and re-verify the ciphertext before decrypting.
              </span>
            </div>
          )}

          {blockedByNoRecovery && (
            <div
              style={{
                marginTop: '14px',
                padding: '12px',
                borderRadius: '10px',
                background: 'var(--tint-pink)',
                border: '1px solid rgba(217, 70, 239, 0.4)',
                fontSize: '0.83rem',
                display: 'flex',
                gap: '10px',
              }}
            >
              <ShieldAlert size={18} color="#EF4444" style={{ flexShrink: 0 }} />
              <span>
                Integrity mismatch at <strong>{currentFile.corruptedFragment || 'fragment'}</strong> and AIRP Recovery is OFF. Decryption is blocked because trusted recovery data is unavailable.
              </span>
            </div>
          )}
        </Card>

        {/* Right: Passkey Auth & Live Decryption Pipeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <KeyRound size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Passkey Authorization</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Enter your personal passkey to unlock your User Share and combine it with the System Share.
            </p>

            <form onSubmit={handleConfirmDownload}>
              <Input
                label="Personal Passkey (min. 8 characters)"
                type={showPasskey ? 'text' : 'password'}
                placeholder="Enter passkey to decrypt..."
                value={passkey}
                disabled={downloading || blockedByNoRecovery}
                onChange={(e) => {
                  setPasskey(e.target.value);
                  if (downloadError) setDownloadError('');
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

              {downloadError && (
                <div
                  style={{
                    marginTop: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: '#EF4444',
                    fontSize: '0.82rem',
                    fontWeight: 500,
                  }}
                >
                  <AlertCircle size={15} />
                  <span>{downloadError}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={downloading}
                  onClick={() => onNavigate?.('files')}
                  style={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={downloading}
                  disabled={!canStartDownload}
                  style={{ flex: 1.5 }}
                >
                  <Download size={17} />
                  {downloading ? 'Decrypting...' : 'Verify & Download'}
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>Decryption & Download Pipeline</h3>
            <p style={{ fontSize: '0.82rem' }}>Live AIRP & 2-of-2 Split-Key execution:</p>

            <div className="fm-download-steps">
              {DOWNLOAD_STAGES.map((label, idx) => {
                const isDone = stageIndex > idx;
                const isRunning = downloading && stageIndex === idx;
                return (
                  <div
                    key={label}
                    className={`fm-download-step ${isDone ? 'done' : ''} ${isRunning ? 'running' : ''}`}
                  >
                    <span style={{ color: isDone ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                      {label}
                    </span>
                    {isDone && <CheckCircle2 size={16} color="#3B82F6" />}
                    {isRunning && <Loader label="" />}
                    {!isDone && !isRunning && <Lock size={14} color="#9CA3AF" />}
                  </div>
                );
              })}
            </div>

            {completed && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--tint-cyan)',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.83rem',
                }}
              >
                <CheckCircle2 size={17} color="#3B82F6" />
                <span>
                  <strong>{currentFile.name}</strong> verified and decrypted successfully!
                </span>
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}