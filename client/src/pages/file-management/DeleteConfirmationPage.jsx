import React, { useState } from 'react';
import {
  ArrowLeft,
  Trash2,
  AlertTriangle,
  HardDrive,
  ShieldAlert,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  AppLayout,
  PageHeader,
  Card,
  Button,
  Badge,
  Loader,
} from '../../components/ui/fmUi';
import './DeleteConfirmationPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

export default function DeleteConfirmationPage({
  file,
  onNavigate,
  onDeleteFile,
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [deletedSnapshot, setDeletedSnapshot] = useState(null);

  const currentFile = deletedSnapshot || file;

  if (!currentFile) {
    return (
      <AppLayout activeRoute="files" onNavigate={onNavigate}>
        <PageHeader
          title="Confirm File Deletion"
          subtitle="No file selected for deletion."
          actions={
            <Button variant="primary" onClick={() => onNavigate?.('files')}>
              <ArrowLeft size={16} />
              Back to My Files
            </Button>
          }
        />
        <Card>
          <p>Select a file from My Files to review and confirm deletion.</p>
        </Card>
      </AppLayout>
    );
  }

  const recoverySpace = currentFile.recoveryEnabled
    ? Math.round((currentFile.size || 0) * 0.35)
    : 0;
  const totalReclaimed = (currentFile.encryptedSize || currentFile.size || 0) + recoverySpace;

  const canDelete = acknowledged && !deleting && !deleted;

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    if (!canDelete) return;

    const snapshot = { ...currentFile };
    setDeletedSnapshot(snapshot);
    setDeleting(true);
    await new Promise((r) => setTimeout(r, 700));
    await onDeleteFile?.(snapshot.id);
    setDeleting(false);
    setDeleted(true);
  };

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title="Confirm File Deletion"
        subtitle={`Confirm permanent removal of ${currentFile.name} from your vault.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('files')}>
              <ArrowLeft size={16} />
              Back to My Files
            </Button>
            {!deleted && (
              <Button variant="secondary" onClick={() => onNavigate?.('file-details')}>
                <Info size={16} color="#3B82F6" />
                View File Details
              </Button>
            )}
          </>
        }
      />

      <div className="fm-delete-grid">
        <Card active={!deleted}>
          <div className="fm-delete-alert-box">
            <AlertTriangle size={20} color="#EF4444" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Are you sure you want to permanently delete "{currentFile.name}"?</strong>
              <div style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
                This action cannot be undone. Once deleted, the file cannot be recovered.
              </div>
            </div>
          </div>

          <h3 style={{ fontSize: '1.05rem', marginBottom: '12px' }}>
            Before You Delete
          </h3>

          <div className="fm-delete-impact-list">
            <div className="fm-delete-impact-item">
              <HardDrive size={19} color="#3B82F6" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  File Permanently Removed
                </div>
                <p style={{ fontSize: '0.82rem', marginTop: '3px' }}>
                  Deletes this file from your storage and frees{' '}
                  <strong style={{ color: 'var(--accent-cyan)' }}>
                    {formatBytes(totalReclaimed)}
                  </strong>{' '}
                  of space.
                </p>
              </div>
            </div>

            <div className="fm-delete-impact-item">
              <ShieldAlert size={19} color="#EF4444" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Shared Access Revoked
                </div>
                <p style={{ fontSize: '0.82rem', marginTop: '3px' }}>
                  Anyone this file was shared with will immediately lose access to it.
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '1.05rem' }}>Selected File to Delete</h3>
            <Badge variant="pink">Permanent Delete</Badge>
          </div>

          <div className="fm-delete-row">
            <span style={{ color: 'var(--text-secondary)' }}>File Name</span>
            <strong>{currentFile.name}</strong>
          </div>
          <div className="fm-delete-row">
            <span style={{ color: 'var(--text-secondary)' }}>File ID</span>
            <span>{currentFile.id} · {currentFile.version}</span>
          </div>
          <div className="fm-delete-row">
            <span style={{ color: 'var(--text-secondary)' }}>Storage Space Freed</span>
            <strong style={{ color: 'var(--accent-cyan)' }}>{formatBytes(totalReclaimed)}</strong>
          </div>

          {deleted ? (
            <div style={{ marginTop: '18px' }}>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  background: 'var(--tint-cyan)',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '0.86rem',
                  marginBottom: '16px',
                }}
              >
                <CheckCircle2 size={19} color="#3B82F6" />
                <span>
                  <strong>{currentFile.name}</strong> has been permanently deleted from your vault.
                </span>
              </div>
              <Button
                variant="primary"
                onClick={() => onNavigate?.('files')}
                style={{ width: '100%' }}
              >
                Return to My Files
              </Button>
            </div>
          ) : (
            <form onSubmit={handleConfirmDelete} style={{ marginTop: '12px' }}>
              <label className="fm-ack-label">
                <input
                  type="checkbox"
                  className="fm-ack-checkbox"
                  checked={acknowledged}
                  disabled={deleting}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />
                <span>
                  Yes, I want to permanently delete <strong>{currentFile.name}</strong>. This action cannot be undone.
                </span>
              </label>

              {deleting && (
                <div style={{ marginTop: '14px' }}>
                  <Loader label="Deleting file..." />
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={deleting}
                  onClick={() => onNavigate?.('files')}
                  style={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={deleting}
                  disabled={!canDelete}
                  style={{ flex: 1.4 }}
                >
                  <Trash2 size={16} />
                  {deleting ? 'Deleting...' : 'Permanently Delete'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}