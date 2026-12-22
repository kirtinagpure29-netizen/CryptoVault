import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ShieldCheck,
  HardDrive,
  AlertTriangle,
  FileText,
  Image as ImageIcon,
  ArrowLeft,
  SlidersHorizontal,
  CheckCircle2,
  Layers,
  Info,
} from 'lucide-react';
import {
  AppLayout,
  PageHeader,
  Card,
  Button,
  Badge,
  Table,
  Modal,
} from '../../components/ui/fmUi';
import './SelectAllFilesPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

export default function SelectAllFilesPage({
  files = [],
  onNavigate,
  onConfirmSelectAll,
  availableDriveBytes = 2.5 * 1024 * 1024 * 1024,
}) {
  const [enableRecoveryForAll, setEnableRecoveryForAll] = useState(true);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const summary = useMemo(() => {
    const totalOriginal = files.reduce((sum, f) => sum + (f.size || 0), 0);
    const totalFragments = files.reduce((sum, f) => sum + (f.fragments || 1), 0);
    const encryptedSize = Math.round(totalOriginal * 1.03);
    const additionalRecoveryStorage = enableRecoveryForAll
      ? Math.round(totalOriginal * 0.35)
      : 0;
    const totalRequired = encryptedSize + additionalRecoveryStorage;
    const insufficient = totalRequired > availableDriveBytes;
    const usagePercent = Math.min(100, Math.round((totalRequired / availableDriveBytes) * 100));

    return {
      count: files.length,
      totalOriginal,
      totalFragments,
      encryptedSize,
      additionalRecoveryStorage,
      totalRequired,
      insufficient,
      usagePercent,
    };
  }, [files, enableRecoveryForAll, availableDriveBytes]);

  const handleOpenConfirm = () => {
    if (summary.count === 0 || summary.insufficient) return;
    if (enableRecoveryForAll) {
      setConfirmModalOpen(true);
    } else {
      handleFinalApply();
    }
  };

  const handleFinalApply = async () => {
    await onConfirmSelectAll?.(
      files.map((f) => ({
        mongoId: f.mongoId,
        recoveryEnabled: enableRecoveryForAll,
      }))
    );
    setConfirmModalOpen(false);
    setConfirmed(true);
  };

  const columns = [
    {
      key: 'selected',
      label: 'Included',
      render: () => (
        <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--accent-cyan)' }}>
          <CheckSquare size={17} />
        </span>
      ),
    },
    {
      key: 'name',
      label: 'File Name',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {row.category === 'Images' ? (
            <ImageIcon size={17} color="#3B82F6" />
          ) : (
            <FileText size={17} color="#3B82F6" />
          )}
          <div>
            <div style={{ fontWeight: 500 }}>{row.name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {row.category} · {formatBytes(row.size)}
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
          <Layers size={12} /> {row.fragments || 1} chunks
        </Badge>
      ),
    },
    {
      key: 'recovery',
      label: 'Recovery Status',
      render: () => (
        <Badge variant={enableRecoveryForAll ? 'cyan' : 'purple'}>
          {enableRecoveryForAll ? 'Recovery ON' : 'Recovery OFF'}
        </Badge>
      ),
    },
  ];

  return (
    <AppLayout activeRoute="upload" onNavigate={onNavigate}>
      <PageHeader
        title="Select All Files"
        subtitle="Apply unified AES-256-GCM encryption and optional full-batch recovery protection across all your vault files."
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('upload')}>
              <ArrowLeft size={16} />
              Back to Upload
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('select-manual')}>
              <SlidersHorizontal size={16} color="#3B82F6" />
              Select Manually Instead
            </Button>
          </>
        }
      />

      <div className="fm-all-grid">
        <Card>
          <div className="fm-all-banner">
            <Info size={19} color="#3B82F6" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>All {summary.count} files selected ({summary.totalFragments} total logical fragments).</strong>{' '}
              Enabling full-batch recovery protection protects every file against fragment tampering, with storage requirements verified below before proceeding.
            </div>
          </div>

          <Table
            columns={columns}
            data={files}
            emptyMessage="No uploaded files found yet. Upload files first."
          />
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card active={summary.insufficient}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <HardDrive size={20} color="#3B82F6" />
                <h3 style={{ fontSize: '1.05rem' }}>Select All Storage Estimate</h3>
              </div>
              <Badge variant={summary.insufficient ? 'pink' : 'cyan'}>
                {summary.usagePercent}% Used
              </Badge>
            </div>

            <div className="fm-all-mode-box">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Full-Batch Recovery Recovery</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Create trusted recovery redundancy for all {summary.count} files
                </div>
              </div>
              <Button
                variant={enableRecoveryForAll ? 'primary' : 'secondary'}
                onClick={() => {
                  setConfirmed(false);
                  setEnableRecoveryForAll((v) => !v);
                }}
                style={{ height: '36px', fontSize: '0.8rem', padding: '0 14px' }}
              >
                {enableRecoveryForAll ? 'ON (All)' : 'OFF'}
              </Button>
            </div>

            <div className="fm-all-quota-track">
              <div
                className={`fm-all-quota-fill ${summary.insufficient ? 'exceeded' : ''}`}
                style={{ width: `${summary.usagePercent}%` }}
              />
            </div>

            <div className="fm-all-stat-row">
              <span>All Selected Files ({summary.count})</span>
              <strong>{formatBytes(summary.totalOriginal)}</strong>
            </div>
            <div className="fm-all-stat-row">
              <span>Estimated Encrypted Size</span>
              <strong>{formatBytes(summary.encryptedSize)}</strong>
            </div>
            <div className="fm-all-stat-row">
              <span>Additional Recovery Storage</span>
              <strong style={{ color: 'var(--accent-cyan)' }}>
                +{formatBytes(summary.additionalRecoveryStorage)}
              </strong>
            </div>
            <div className="fm-all-stat-row">
              <span>Total Required / Available Drive</span>
              <strong>
                {formatBytes(summary.totalRequired)} / {formatBytes(availableDriveBytes)}
              </strong>
            </div>

            {summary.insufficient && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--tint-pink)',
                  border: '1px solid rgba(217, 70, 239, 0.4)',
                  display: 'flex',
                  gap: '10px',
                  fontSize: '0.82rem',
                }}
              >
                <AlertTriangle size={18} color="#EF4444" style={{ flexShrink: 0 }} />
                <span>
                  Insufficient vault storage for Select All recovery. Switch to <strong>Select Manually</strong> or free additional Drive storage.
                </span>
              </div>
            )}

            {confirmed && !summary.insufficient && (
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
                <span>recovery protection updated in MongoDB for all {summary.count} files!</span>
              </div>
            )}

            <Button
              variant="primary"
              disabled={summary.count === 0 || summary.insufficient}
              onClick={handleOpenConfirm}
              style={{ width: '100%', marginTop: '16px' }}
            >
              <ShieldCheck size={18} />
              Apply to All {summary.count} Files
            </Button>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmModalOpen}
        title="Confirm Full-Batch Recovery Storage"
        onClose={() => setConfirmModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleFinalApply}>
              Continue
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', marginBottom: '12px' }}>
          Full-file recovery for the selected {summary.count} files will require approximately{' '}
          <strong style={{ color: 'var(--accent-cyan)' }}>
            {formatBytes(summary.additionalRecoveryStorage)}
          </strong>{' '}
          of additional vault storage.
        </p>
        <p style={{ fontSize: '0.84rem' }}>
          Total space required: <strong>{formatBytes(summary.totalRequired)}</strong> out of{' '}
          <strong>{formatBytes(availableDriveBytes)}</strong> available. Click <strong>Continue</strong> to proceed or <strong>Cancel</strong> to adjust manually.
        </p>
      </Modal>
    </AppLayout>
  );
}