import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  UploadCloud,
  HardDrive,
  CheckCircle2,
  ExternalLink,
  Info,
  Lock,
  AlertCircle,
  Link2,
} from 'lucide-react';
import {
  AppLayout,
  PageHeader,
  Card,
  Button,
  Badge,
  Loader,
} from '../../components/ui/fmUi';
import './DownloadConfirmationPage.css';
import { driveApi, fileApi } from '../../services/api.js';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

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
    version: 'v1.0',
    integrityStatus: 'Verified',
    driveFileId: '',
    driveWebViewLink: '',
    uploadedToDrive: false,
  };

  const [driveStatus, setDriveStatus] = useState({
    loading: true,
    configured: true,
    connected: false,
    email: '',
  });
  const [connecting, setConnecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [syncingPresence, setSyncingPresence] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [driveResult, setDriveResult] = useState(
    currentFile.uploadedToDrive && currentFile.driveWebViewLink
      ? {
          driveFileId: currentFile.driveFileId,
          driveWebViewLink: currentFile.driveWebViewLink,
        }
      : null
  );

  useEffect(() => {
    let cancelled = false;
    setDriveStatus((s) => ({ ...s, loading: true }));
    driveApi
      .getStatus()
      .then((data) => {
        if (!cancelled) {
          setDriveStatus({
            loading: false,
            configured: Boolean(data.configured),
            connected: Boolean(data.connected),
            email: data.email || '',
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDriveStatus((s) => ({ ...s, loading: false }));
          setErrorMsg(err.message || 'Could not check Google Drive status.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const syncDrivePresence = useCallback(async () => {
    if (!currentFile.mongoId || !currentFile.uploadedToDrive || !driveStatus.connected) return;
    setSyncingPresence(true);
    try {
      const res = await fileApi.checkDriveStatus(currentFile.mongoId);
      if (res && res.existsInDrive === false) {
        setDriveResult(null);
        setSuccessMsg('');
        if (res.file) {
          onUpdateFile?.(res.file);
        }
      }
    } catch {
      // ignore transient check errors
    } finally {
      setSyncingPresence(false);
    }
  }, [currentFile.mongoId, currentFile.uploadedToDrive, driveStatus.connected, onUpdateFile]);

  useEffect(() => {
    setDriveResult(
      currentFile.uploadedToDrive && currentFile.driveWebViewLink
        ? {
            driveFileId: currentFile.driveFileId,
            driveWebViewLink: currentFile.driveWebViewLink,
          }
        : null
    );
    setErrorMsg('');
    setSuccessMsg('');
  }, [currentFile.id, currentFile.mongoId]);

  useEffect(() => {
    if (driveStatus.connected && currentFile.mongoId && currentFile.uploadedToDrive) {
      syncDrivePresence();
    }
  }, [driveStatus.connected, currentFile.mongoId, currentFile.uploadedToDrive, syncDrivePresence]);

  // Also re-check automatically when returning from Google Drive browser tab
  useEffect(() => {
    const handleFocus = () => {
      if (!uploading && driveResult && driveStatus.connected) {
        syncDrivePresence();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [uploading, driveResult, driveStatus.connected, syncDrivePresence]);

  const handleConnectDrive = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setConnecting(true);
    try {
      const data = await driveApi.getAuthUrl();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to connect Google Drive.');
      setConnecting(false);
    }
  };

  const handleUploadToDrive = async () => {
    if (!currentFile.mongoId || uploading) return;
    const isReupload = Boolean(driveResult);
    setErrorMsg('');
    setSuccessMsg('');
    setUploading(true);
    try {
      const res = await fileApi.uploadToDrive(currentFile.mongoId);
      setDriveResult({
        driveFileId: res.driveFileId,
        driveWebViewLink: res.driveWebViewLink,
      });
      setSuccessMsg(
        isReupload
          ? 'File re-uploaded to Google Drive successfully!'
          : 'Encrypted file uploaded to Google Drive successfully!'
      );
      if (res.file) {
        onUpdateFile?.(res.file);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to upload encrypted file to Google Drive.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title="Upload Encrypted File to Google Drive"
        subtitle={`Save the encrypted copy of ${currentFile.name} to your Google Drive vault folder.`}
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
        {/* Left: Encrypted File Summary */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <HardDrive size={20} color="#3B82F6" />
              <h3 style={{ fontSize: '1.08rem' }}>Encrypted File Summary</h3>
            </div>
            <Badge variant="purple">
              <Lock size={13} /> Encrypted File
            </Badge>
          </div>

          <div className="fm-download-row">
            <span className="fm-download-label">Original File Name</span>
            <strong>{currentFile.name}</strong>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">Drive File Name</span>
            <code>{currentFile.name}.enc.html</code>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">CryptoVault File ID</span>
            <span>{currentFile.id} · {currentFile.version}</span>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">Encrypted Size</span>
            <span>{formatBytes(currentFile.encryptedSize || currentFile.size)}</span>
          </div>
          <div className="fm-download-row">
            <span className="fm-download-label">Google Drive File ID</span>
            <code>
              {driveResult?.driveFileId ||
                (currentFile.uploadedToDrive ? currentFile.driveFileId : 'Not uploaded yet')}
            </code>
          </div>

          <div
            style={{
              marginTop: '14px',
              padding: '12px',
              borderRadius: '10px',
              background: 'var(--tint-purple)',
              border: '1px solid var(--border-active)',
              fontSize: '0.83rem',
              lineHeight: 1.5,
            }}
          >
            Only the <strong>encrypted version</strong> is uploaded to Google Drive. Whenever you open it in Google Drive (Chrome/Edge), it shows encrypted text in the background and asks for your passkey to view the file temporarily.
          </div>
        </Card>

        {/* Right: Google Drive Connection & Upload Action */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <UploadCloud size={20} color="#3B82F6" />
                <h3 style={{ fontSize: '1.05rem' }}>Google Drive Sync</h3>
              </div>
              <Badge variant={driveStatus.connected ? 'cyan' : 'pink'}>
                {driveStatus.connected ? 'Connected' : 'Not Connected'}
              </Badge>
            </div>

            {driveStatus.loading ? (
              <Loader label="Checking Google Drive connection..." />
            ) : !driveStatus.connected ? (
              <div>
                <p style={{ fontSize: '0.84rem', marginBottom: '14px' }}>
                  Connect your Google account once to upload encrypted files into your <strong>CryptoVault</strong> Google Drive folder.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  loading={connecting}
                  disabled={!driveStatus.configured || connecting}
                  onClick={handleConnectDrive}
                  style={{ width: '100%' }}
                >
                  <Link2 size={17} />
                  {connecting ? 'Redirecting to Google...' : 'Connect Google Drive'}
                </Button>
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '0.84rem', marginBottom: '14px' }}>
                  Connected as <strong>{driveStatus.email || 'Google Drive Account'}</strong>.{' '}
                  {syncingPresence
                    ? 'Syncing Google Drive status...'
                    : 'Click below to upload the encrypted file to your Drive.'}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  loading={uploading}
                  disabled={!currentFile.mongoId || uploading}
                  onClick={handleUploadToDrive}
                  style={{ width: '100%' }}
                >
                  <UploadCloud size={17} />
                  {uploading
                    ? 'Uploading Encrypted File to Drive...'
                    : driveResult
                    ? 'Re-upload Encrypted File to Drive'
                    : 'Upload to Google Drive'}
                </Button>
              </div>
            )}

            {successMsg && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'rgba(16, 185, 129, 0.14)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: '#34D399',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                }}
              >
                <CheckCircle2 size={15} />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                style={{
                  marginTop: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: '#EF4444',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                }}
              >
                <AlertCircle size={15} />
                <span>{errorMsg}</span>
              </div>
            )}
          </Card>

          {driveResult && (
            <Card active>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <CheckCircle2 size={19} color="#10B981" />
                <h3 style={{ fontSize: '1.02rem' }}>Uploaded to Google Drive</h3>
              </div>
              <p style={{ fontSize: '0.83rem', marginBottom: '14px' }}>
                Your encrypted file is stored in your Google Drive <strong>CryptoVault</strong> folder. Open it in Chrome on <strong>drive.google.com</strong> to enter your passkey and view!
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => window.open(driveResult.driveWebViewLink, '_blank', 'noopener,noreferrer')}
                  style={{ flex: 1 }}
                >
                  <ExternalLink size={16} />
                  Open in Google Drive
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onNavigate?.('file-preview')}
                  style={{ flex: 1 }}
                >
                  Decrypt in Preview
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}