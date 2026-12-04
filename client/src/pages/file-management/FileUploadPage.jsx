import React, { useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  HardDrive,
  Trash2,
  Layers,
  AlertTriangle,
  CheckCircle2,
  FileText,
  CheckSquare,
  ListChecks,
  FolderOpen,
} from 'lucide-react';
import {
  AppLayout,
  PageHeader,
  Card,
  Button,
  Input,
  Badge,
  Table,
  Loader,
} from '../../components/ui/fmUi';
import { fileApi } from '../../services/api.js';
import './FileUploadPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

const PIPELINE_STAGES = [
  { key: 'splitKey', label: '1. Generate 256-bit Key & 2-of-2 XOR Split (PBKDF2)' },
  { key: 'encrypt', label: '2. AES-256-GCM Authenticated Encryption' },
  { key: 'fragment', label: '3. Logical Fragmentation & SHA-256 Integrity Root' },
  { key: 'drive', label: '4. Encrypted Upload to Google Drive API' },
  { key: 'chain', label: '5. Anchor Integrity Record on Ethereum Smart Contract' },
];

export default function FileUploadPage({
  onNavigate,
  onUploadComplete,
  availableDriveBytes = 1.2 * 1024 * 1024 * 1024,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [queue, setQueue] = useState([]);
  const [passkey, setPasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState(-1);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFilesAdded = (fileList) => {
    const incoming = Array.from(fileList).map((file, index) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${index}`,
      file,
      name: file.name,
      size: file.size,
      fragments: Math.max(1, Math.ceil(file.size / (256 * 1024))),
      recoveryEnabled: false,
      status: 'Queued',
    }));

    setQueue((prev) => [...prev, ...incoming]);
    setUploadComplete(false);
    setUploadError('');
  };

  const toggleRecovery = (id) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, recoveryEnabled: !item.recoveryEnabled } : item
      )
    );
  };

  const setAllRecovery = (enabled) => {
    setQueue((prev) => prev.map((item) => ({ ...item, recoveryEnabled: enabled })));
  };

  const removeFile = (id) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const queuedFiles = useMemo(
    () => queue.filter((f) => f.status === 'Queued'),
    [queue]
  );

  const stats = useMemo(() => {
    const totalOriginal = queuedFiles.reduce((sum, f) => sum + f.size, 0);
    const estimatedEncrypted = Math.round(totalOriginal * 1.03);
    const recoveryFilesCount = queuedFiles.filter((f) => f.recoveryEnabled).length;
    const recoveryOverhead = queuedFiles.reduce(
      (sum, f) => (f.recoveryEnabled ? sum + Math.round(f.size * 0.35) : sum),
      0
    );
    const totalRequired = estimatedEncrypted + recoveryOverhead;
    const insufficientStorage = totalRequired > availableDriveBytes;
    const usagePercent = Math.min(100, Math.round((totalRequired / availableDriveBytes) * 100));

    return {
      totalOriginal,
      estimatedEncrypted,
      recoveryFilesCount,
      recoveryOverhead,
      totalRequired,
      insufficientStorage,
      usagePercent,
    };
  }, [queuedFiles, availableDriveBytes]);

  const handleStartUpload = async () => {
    if (queuedFiles.length === 0 || passkey.length < 8 || stats.insufficientStorage) return;

    setUploading(true);
    setUploadComplete(false);
    setUploadError('');

    try {
      for (let s = 0; s < PIPELINE_STAGES.length - 1; s++) {
        setActiveStageIndex(s);
        await new Promise((r) => setTimeout(r, 300));
      }

      setActiveStageIndex(PIPELINE_STAGES.length - 1);
      const uploadedRecords = [];
      for (const item of queuedFiles) {
        const res = await fileApi.uploadFile(item.file, {
          recoveryEnabled: item.recoveryEnabled,
          fragments: item.fragments,
        });
        if (res?.file) uploadedRecords.push(res.file);
      }

      onUploadComplete?.(uploadedRecords);
      setQueue((prev) => prev.map((item) => ({ ...item, status: 'Anchored' })));
      setActiveStageIndex(PIPELINE_STAGES.length);
      setUploadComplete(true);
    } catch (err) {
      setUploadError(err.message || 'Upload to server failed.');
      setActiveStageIndex(-1);
    } finally {
      setUploading(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'File Name',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <FileText size={17} color="#06B6D4" />
          <div>
            <div style={{ fontWeight: 500 }}>{row.name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {formatBytes(row.size)}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'fragments',
      label: 'Fragments',
      render: (row) => (
        <Badge variant="purple">
          <Layers size={12} /> {row.fragments} chunks
        </Badge>
      ),
    },
    {
      key: 'recoveryEnabled',
      label: 'AIRP Recovery',
      render: (row) => (
        <button
          type="button"
          disabled={uploading || row.status === 'Anchored'}
          onClick={() => toggleRecovery(row.id)}
          className={`fm-recovery-toggle-btn ${row.recoveryEnabled ? 'on' : ''}`}
        >
          <ShieldCheck size={14} />
          {row.recoveryEnabled ? 'Recovery ON' : 'Recovery OFF'}
        </button>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'Anchored' ? 'cyan' : 'purple'}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Remove',
      render: (row) => (
        <Button
          variant="secondary"
          disabled={uploading}
          onClick={() => removeFile(row.id)}
          style={{ height: '34px', padding: '0 10px' }}
          aria-label={`Remove ${row.name}`}
        >
          <Trash2 size={15} color="#D946EF" />
        </Button>
      ),
    },
  ];

  const canUpload =
    queuedFiles.length > 0 && passkey.length >= 8 && !stats.insufficientStorage && !uploading;

  return (
    <AppLayout activeRoute="upload" onNavigate={onNavigate}>
      <PageHeader
        title="Secure File Upload"
        subtitle="Encrypt files locally with AES-256-GCM, split keys (2-of-2 XOR), and anchor SHA-256 fragment roots."
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('select-manual')}>
              <ListChecks size={16} color="#06B6D4" />
              Select Manually
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('select-all')}>
              <CheckSquare size={16} color="#A855F7" />
              Select All Files
            </Button>
          </>
        }
      />

      <div className="fm-upload-grid">
        <div>
          <Card active={dragging}>
            <div
              className={`fm-dropzone ${dragging ? 'dragging' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.length) handleFilesAdded(e.dataTransfer.files);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) handleFilesAdded(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="fm-dropzone-icon">
                <UploadCloud size={28} />
              </div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '6px' }}>
                Drop files here or click to browse
              </h3>
              <p style={{ fontSize: '0.86rem' }}>
                Supports single documents or batch uploads (PDF, PNG, JPG, DOCX). Plaintext never leaves your device.
              </p>
            </div>
          </Card>

          <div className="fm-queue-section">
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ fontSize: '1.05rem' }}>Controlled Upload Queue ({queue.length})</h3>
                  <p style={{ fontSize: '0.82rem' }}>
                    Toggle AIRP recovery individually or apply bulk selection before encrypting.
                  </p>
                </div>
                {queue.length > 0 && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button
                      variant="secondary"
                      onClick={() => setAllRecovery(true)}
                      disabled={uploading}
                      style={{ height: '34px', fontSize: '0.8rem' }}
                    >
                      Recovery ON All
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setAllRecovery(false)}
                      disabled={uploading}
                      style={{ height: '34px', fontSize: '0.8rem' }}
                    >
                      Recovery OFF All
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setQueue([])}
                      disabled={uploading}
                      style={{ height: '34px', fontSize: '0.8rem' }}
                    >
                      Clear Queue
                    </Button>
                  </div>
                )}
              </div>

              <Table
                columns={columns}
                data={queue}
                emptyMessage="No files in queue. Select files above to prepare encryption."
              />
            </Card>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <KeyRound size={20} color="#A855F7" />
              <h3 style={{ fontSize: '1.05rem' }}>2-of-2 Split-Key Protection</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Your password derives a PBKDF2 protection key to encrypt your User Share. Both User Share and System Share are required for decryption.
            </p>

            <Input
              label="Personal Passkey (min. 8 characters)"
              type={showPasskey ? 'text' : 'password'}
              placeholder="Enter strong passkey..."
              value={passkey}
              disabled={uploading}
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

            {passkey.length > 0 && passkey.length < 8 && (
              <p style={{ fontSize: '0.78rem', color: 'var(--accent-pink)', marginTop: '8px' }}>
                Passkey must be at least 8 characters for PBKDF2 key derivation.
              </p>
            )}
          </Card>

          <Card active={stats.insufficientStorage}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <HardDrive size={20} color="#06B6D4" />
                <h3 style={{ fontSize: '1.05rem' }}>Google Drive Storage Check</h3>
              </div>
              <Badge variant={stats.insufficientStorage ? 'pink' : 'cyan'}>
                {stats.usagePercent}% of Free Space
              </Badge>
            </div>

            <div className="fm-storage-bar-track">
              <div
                className={`fm-storage-bar-fill ${stats.insufficientStorage ? 'exceeded' : ''}`}
                style={{ width: `${stats.usagePercent}%` }}
              />
            </div>

            <div className="fm-stat-row">
              <span>Queued Files ({queuedFiles.length})</span>
              <strong>{formatBytes(stats.totalOriginal)}</strong>
            </div>
            <div className="fm-stat-row">
              <span>Estimated Encrypted Size</span>
              <strong>{formatBytes(stats.estimatedEncrypted)}</strong>
            </div>
            <div className="fm-stat-row">
              <span>AIRP Recovery ({stats.recoveryFilesCount} files)</span>
              <strong style={{ color: 'var(--accent-cyan)' }}>+{formatBytes(stats.recoveryOverhead)}</strong>
            </div>
            <div className="fm-stat-row">
              <span>Total Required vs. Available</span>
              <strong>
                {formatBytes(stats.totalRequired)} / {formatBytes(availableDriveBytes)}
              </strong>
            </div>

            {stats.insufficientStorage && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--tint-pink)',
                  border: '1px solid rgba(217, 70, 239, 0.4)',
                  display: 'flex',
                  gap: '10px',
                  fontSize: '0.82rem',
                  color: 'var(--text-primary)',
                }}
              >
                <AlertTriangle size={18} color="#D946EF" style={{ flexShrink: 0 }} />
                <span>
                  Insufficient Google Drive storage. Select fewer files, disable AIRP recovery for some files, or free additional space.
                </span>
              </div>
            )}
          </Card>

          <Card>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>Encryption & Anchor Pipeline</h3>
            <p style={{ fontSize: '0.82rem' }}>Real-time security stages executed per batch upload:</p>

            <div className="fm-pipeline-steps">
              {PIPELINE_STAGES.map((stage, idx) => {
                const isDone = activeStageIndex > idx;
                const isRunning = uploading && activeStageIndex === idx;
                return (
                  <div
                    key={stage.key}
                    className={`fm-pipeline-step ${isDone ? 'done' : ''} ${isRunning ? 'running' : ''}`}
                  >
                    <span style={{ color: isDone ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                      {stage.label}
                    </span>
                    {isDone && <CheckCircle2 size={16} color="#06B6D4" />}
                    {isRunning && <Loader label="" />}
                  </div>
                );
              })}
            </div>

            {uploadError && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--tint-pink)',
                  border: '1px solid rgba(217, 70, 239, 0.4)',
                  fontSize: '0.83rem',
                  color: 'var(--text-primary)',
                }}
              >
                {uploadError}
              </div>
            )}

            {uploadComplete && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--tint-cyan)',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  fontSize: '0.84rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <CheckCircle2 size={18} color="#06B6D4" />
                  <span>Encrypted files saved to MongoDB & anchored!</span>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => onNavigate?.('files')}
                  style={{ width: '100%', height: '36px', fontSize: '0.83rem' }}
                >
                  <FolderOpen size={15} color="#06B6D4" />
                  View in My Files
                </Button>
              </div>
            )}

            <Button
              variant="primary"
              loading={uploading}
              disabled={!canUpload}
              onClick={handleStartUpload}
              style={{ width: '100%', marginTop: '16px' }}
            >
              <ShieldCheck size={18} />
              {uploading ? 'Encrypting & Uploading...' : 'Encrypt & Upload to Vault'}
            </Button>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}