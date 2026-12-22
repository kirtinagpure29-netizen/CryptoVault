import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  Download,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  HardDrive,
  Link2,
  Layers,
  RefreshCw,
  CheckCircle2,
  Copy,
  Check,
} from 'lucide-react';
import {
  AppLayout,
  PageHeader,
  Card,
  Button,
  Badge,
  Loader,
} from '../../components/ui/fmUi';
import './FileDetailsPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

export default function FileDetailsPage({
  file,
  onNavigate,
  onUpdateFile,
}) {
  const [copiedField, setCopiedField] = useState('');
  const [airpRunning, setAirpRunning] = useState(false);
  const [airpMessage, setAirpMessage] = useState('');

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
    txHash: '0x4d82a1...99c03f',
    uploadedAt: '2026-12-01 14:22',
  };

  const fragmentList = useMemo(() => {
    return Array.from({ length: currentFile.fragments || 1 }, (_, idx) => {
      const code = `F${idx + 1}`;
      const isCorrupted =
        currentFile.integrityStatus === 'Tamper Alert' &&
        currentFile.corruptedFragment === code;
      return {
        code,
        status: isCorrupted ? 'Tampered' : 'SHA-256 OK',
        isCorrupted,
      };
    });
  }, [currentFile]);

  const handleCopy = (key, value) => {
    navigator.clipboard?.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(''), 1500);
  };

  const handleRunAirp = async () => {
    setAirpRunning(true);
    setAirpMessage('');
    await new Promise((r) => setTimeout(r, 900));

    if (currentFile.integrityStatus === 'Tamper Alert') {
      if (currentFile.recoveryEnabled) {
        const recovered = {
          ...currentFile,
          integrityStatus: 'Verified',
          corruptedFragment: null,
        };
        onUpdateFile?.(recovered);
        setAirpMessage(
          `Recovery restored ${currentFile.corruptedFragment || 'affected fragment'} using trusted recovery data and re-verified AES-GCM + SHA-256 Integrity Root.`
        );
      } else {
        setAirpMessage(
          `Tampering detected at ${currentFile.corruptedFragment || 'fragment'}, and AIRP Recovery is OFF for this file.`
        );
      }
    } else {
      setAirpMessage(
        `All ${currentFile.fragments} SHA-256 fragment hashes match the on-chain Integrity Root.`
      );
    }
    setAirpRunning(false);
  };

  const isAlert = currentFile.integrityStatus === 'Tamper Alert';

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title={currentFile.name}
        subtitle={`CryptoVault File ID: ${currentFile.id} · Version ${currentFile.version} · Uploaded ${currentFile.uploadedAt}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('files')}>
              <ArrowLeft size={16} />
              My Files
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('file-preview')}>
              <Eye size={16} color="#3B82F6" />
              Preview
            </Button>
            <Button variant="primary" onClick={() => onNavigate?.('download-confirm')}>
              <Download size={16} />
              Download
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('delete-confirm')}>
              <Trash2 size={16} color="#EF4444" />
              Delete
            </Button>
          </>
        }
      />

      <div className="fm-details-grid">
        {/* Left Card: Cryptographic & Split-Key Metadata */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <KeyRound size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Encryption & Split-Key Profile</h3>
            </div>
            <Badge variant={isAlert ? 'pink' : 'cyan'}>
              {isAlert ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />}
              {currentFile.integrityStatus}
            </Badge>
          </div>

          <div className="fm-details-row">
            <span className="fm-details-label">Cipher Algorithm</span>
            <span className="fm-details-value">AES-256-GCM (Authenticated)</span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">Key Protection</span>
            <span className="fm-details-value">2-of-2 Split-Key (User Share XOR System Share)</span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">User Share KDF</span>
            <span className="fm-details-value">PBKDF2 + Salt + AES-GCM</span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">Original / Encrypted Size</span>
            <span className="fm-details-value">
              {formatBytes(currentFile.size)} / {formatBytes(currentFile.encryptedSize)}
            </span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">SHA-256 Integrity Root</span>
            <span className="fm-details-value">
              <code>{currentFile.integrityRoot}</code>
              <button
                type="button"
                className="fm-copy-btn"
                onClick={() => handleCopy('root', currentFile.integrityRoot)}
                aria-label="Copy Integrity Root"
              >
                {copiedField === 'root' ? <Check size={13} color="#3B82F6" /> : <Copy size={13} />}
              </button>
            </span>
          </div>
        </Card>

        {/* Right Card: Encrypted Vault Storage & Blockchain Anchoring */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Link2 size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Cloud Storage & Blockchain Record</h3>
            </div>
            <Badge variant={currentFile.recoveryEnabled ? 'cyan' : 'purple'}>
              {currentFile.recoveryEnabled ? 'AIRP Recovery ON' : 'AIRP Recovery OFF'}
            </Badge>
          </div>

          <div className="fm-details-row">
            <span className="fm-details-label">Cloud Storage Provider</span>
            <span className="fm-details-value">
              <HardDrive size={15} color="#3B82F6" /> Encrypted Vault Storage (Ciphertext Only)
            </span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">Encrypted Vault Storage File ID</span>
            <span className="fm-details-value">
              <code>{currentFile.driveFileId}</code>
              <button
                type="button"
                className="fm-copy-btn"
                onClick={() => handleCopy('drive', currentFile.driveFileId)}
                aria-label="Copy Drive File ID"
              >
                {copiedField === 'drive' ? <Check size={13} color="#3B82F6" /> : <Copy size={13} />}
              </button>
            </span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">Blockchain Anchor Tx</span>
            <span className="fm-details-value">
              <code>{currentFile.txHash}</code>
              <button
                type="button"
                className="fm-copy-btn"
                onClick={() => handleCopy('tx', currentFile.txHash)}
                aria-label="Copy Transaction Hash"
              >
                {copiedField === 'tx' ? <Check size={13} color="#3B82F6" /> : <Copy size={13} />}
              </button>
            </span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">Metadata Store</span>
            <span className="fm-details-value">MongoDB (Synced · {currentFile.version})</span>
          </div>
          <div className="fm-details-row">
            <span className="fm-details-label">Logical Chunks</span>
            <span className="fm-details-value">
              <Layers size={15} color="#3B82F6" /> {currentFile.fragments} SHA-256 Fragments
            </span>
          </div>
        </Card>
      </div>

      {/* Bottom Full-Width Card: Fragment-Level AIRP Inspection */}
      <Card active={isAlert}>
        <div className="fm-fragment-header">
          <div>
            <h3 style={{ fontSize: '1.08rem' }}>
              Fragment-Level Integrity Map (Recovery Inspection)
            </h3>
            <p style={{ fontSize: '0.84rem', marginTop: '4px' }}>
              Each fragment carries an independent SHA-256 hash verified against the on-chain Integrity Root.
            </p>
          </div>

          <Button variant="primary" loading={airpRunning} onClick={handleRunAirp}>
            <RefreshCw size={16} />
            {isAlert && currentFile.recoveryEnabled
              ? 'Verify & Recover File'
              : 'Verify All Fragments'}
          </Button>
        </div>

        {airpRunning && (
          <div style={{ marginBottom: '14px' }}>
            <Loader label="Running recovery check: Check → Detect → Identify → Recover → Verify..." />
          </div>
        )}

        {airpMessage && !airpRunning && (
          <div
            style={{
              marginBottom: '16px',
              padding: '12px 14px',
              borderRadius: '10px',
              background: isAlert ? 'var(--tint-pink)' : 'var(--tint-cyan)',
              border: `1px solid ${isAlert ? 'rgba(217, 70, 239, 0.4)' : 'rgba(6, 182, 212, 0.4)'}`,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '0.85rem',
            }}
          >
            {isAlert ? (
              <ShieldAlert size={18} color="#EF4444" />
            ) : (
              <CheckCircle2 size={18} color="#3B82F6" />
            )}
            <span>{airpMessage}</span>
          </div>
        )}

        <div className="fm-fragment-grid">
          {fragmentList.map((frag) => (
            <div
              key={frag.code}
              className={`fm-fragment-chip ${frag.isCorrupted ? 'corrupted' : ''}`}
            >
              <div className="fm-fragment-id">{frag.code}</div>
              <div className="fm-fragment-state">{frag.status}</div>
            </div>
          ))}
        </div>
      </Card>
    </AppLayout>
  );
}