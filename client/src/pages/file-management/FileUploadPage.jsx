import React, { useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  HardDrive,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  FileText,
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
} from '../../components/ui/fmUi';
import { fileApi } from '../../services/api.js';
import './FileUploadPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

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
  const [uploadComplete, setUploadComplete] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [passkeyUnlocked, setPasskeyUnlocked] = useState(false);
  const [saveToVault, setSaveToVault] = useState(true);

  const missingPasswordParts = useMemo(() => {
    const missing = [];
    if (passkey.length < 8) missing.push('8 characters');
    if (!/[A-Z]/.test(passkey)) missing.push('1 uppercase letter');
    if (!/[0-9]/.test(passkey)) missing.push('1 number');
    if (!/[^A-Za-z0-9\s]/.test(passkey)) missing.push('1 special character');
    return missing;
  }, [passkey]);

  const isPasskeyValid = missingPasswordParts.length === 0;

  const passwordErrorMessage = useMemo(() => {
    if (passkey.length === 0 || isPasskeyValid) return '';
    if (missingPasswordParts.length === 1) {
      return `Password must include at least ${missingPasswordParts[0]}.`;
    }
    const last = missingPasswordParts[missingPasswordParts.length - 1];
    const rest = missingPasswordParts.slice(0, -1).join(', ');
    return `Password must include at least ${rest}, and ${last}.`;
  }, [passkey, isPasskeyValid, missingPasswordParts]);

  const handleFilesAdded = (fileList) => {
    const incoming = Array.from(fileList).map((file, index) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${index}`,
      file,
      name: file.name,
      size: file.size,
      // Kept internally for backend compatibility (hidden from UI)
      fragments: Math.max(1, Math.ceil(file.size / (256 * 1024))),
      recoveryEnabled: false,
      status: 'Queued',
    }));

    setQueue((prev) => [...prev, ...incoming]);
    setUploadComplete(false);
    setUploadError('');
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
    const totalRequired = Math.round(totalOriginal * 1.03);
    const insufficientStorage = totalRequired > availableDriveBytes;
    const usagePercent = Math.min(
      100,
      Math.round((totalRequired / availableDriveBytes) * 100)
    );

    return {
      totalOriginal,
      totalRequired,
      insufficientStorage,
      usagePercent,
    };
  }, [queuedFiles, availableDriveBytes]);

  const handleStartUpload = async () => {
    if (queuedFiles.length === 0 || !isPasskeyValid || stats.insufficientStorage) return;

    setUploading(true);
    setUploadComplete(false);
    setUploadError('');

    try {
      const uploadedRecords = [];
      for (const item of queuedFiles) {
        const res = await fileApi.uploadFile(item.file, {
          recoveryEnabled: item.recoveryEnabled,
          fragments: item.fragments,
          passkey,
          saveToVault,
        });
        if (res?.file) uploadedRecords.push(res.file);
      }

      onUploadComplete?.(uploadedRecords);
      setQueue((prev) =>
        prev.map((item) =>
          item.status === 'Queued' ? { ...item, status: 'Uploaded' } : item
        )
      );
      setUploadComplete(true);
    } catch (err) {
      setUploadError(err.message || 'Upload failed. Please try again.');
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
          <FileText size={17} color="#3B82F6" />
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
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'Uploaded' ? 'cyan' : 'purple'}>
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
          <Trash2 size={15} color="#EF4444" />
        </Button>
      ),
    },
  ];

  const canUpload =
    queuedFiles.length > 0 && isPasskeyValid && !stats.insufficientStorage && !uploading;

  return (
    <AppLayout activeRoute="upload" onNavigate={onNavigate}>
      <PageHeader
        title="Upload Files"
        subtitle="Select your files and set a password to upload them securely."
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
                Supports PDF, PNG, JPG, and DOCX. Your files are protected before upload.
              </p>
            </div>
          </Card>

          <div className="fm-queue-section">
            <Card>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '14px',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <h3 style={{ fontSize: '1.05rem' }}>
                    Selected Files ({queue.length})
                  </h3>
                  <p style={{ fontSize: '0.82rem' }}>
                    Review your selected files before uploading.
                  </p>
                </div>
                {queue.length > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => setQueue([])}
                    disabled={uploading}
                    style={{ height: '34px', fontSize: '0.8rem' }}
                  >
                    Clear All
                  </Button>
                )}
              </div>

              <Table
                columns={columns}
                data={queue}
                emptyMessage="No files selected. Choose files above to get started."
              />
            </Card>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
              <KeyRound size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.05rem' }}>Set Password</h3>
            </div>
            <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
              Enter a password to protect your files. You will need it later to open or download them.
            </p>

            <Input
              label="Password"
              name="vault-file-passkey"
              autoComplete="new-password"
              readOnly={!passkeyUnlocked}
              onFocus={() => setPasskeyUnlocked(true)}
              type={showPasskey ? 'text' : 'password'}
              placeholder="Enter password..."
              value={passkey}
              disabled={uploading}
              onChange={(e) => setPasskey(e.target.value)}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPasskey((v) => !v)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                  aria-label="Toggle password visibility"
                >
                  {showPasskey ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              }
            />

            {passwordErrorMessage && (
              <p style={{ fontSize: '0.78rem', color: '#EF4444', marginTop: '8px' }}>
                {passwordErrorMessage}
              </p>
            )}

            <label className="fm-ack-label" style={{ marginTop: '14px' }}>
              <input
                type="checkbox"
                checked={saveToVault}
                onChange={(e) => setSaveToVault(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#2563EB] cursor-pointer"
              />
              <span className="flex flex-col">
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Save password to Passkey Vault (OTP-protected)
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Automatically adds the file name and encrypted password to your Passkey Vault.
                </span>
              </span>
            </label>
          </Card>

          <Card active={stats.insufficientStorage}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <HardDrive size={20} color="#3B82F6" />
                <h3 style={{ fontSize: '1.05rem' }}>Storage</h3>
              </div>
              <Badge variant={stats.insufficientStorage ? 'pink' : 'cyan'}>
                {stats.usagePercent}% Used
              </Badge>
            </div>

            <div className="fm-storage-bar-track">
              <div
                className={`fm-storage-bar-fill ${stats.insufficientStorage ? 'exceeded' : ''}`}
                style={{ width: `${stats.usagePercent}%` }}
              />
            </div>

            <div className="fm-stat-row">
              <span>Selected Files ({queuedFiles.length})</span>
              <strong>{formatBytes(stats.totalOriginal)}</strong>
            </div>
            <div className="fm-stat-row">
              <span>Available Space</span>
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
                <AlertTriangle size={18} color="#EF4444" style={{ flexShrink: 0 }} />
                <span>
                  Not enough storage space. Please remove some files or free up space.
                </span>
              </div>
            )}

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
                  <CheckCircle2 size={18} color="#3B82F6" />
                  <span>Files uploaded securely!</span>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => onNavigate?.('files')}
                  style={{ width: '100%', height: '36px', fontSize: '0.83rem' }}
                >
                  <FolderOpen size={15} color="#3B82F6" />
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
              {uploading ? 'Uploading...' : 'Upload Files'}
            </Button>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}