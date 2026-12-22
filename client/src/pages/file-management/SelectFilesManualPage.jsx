import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  CheckSquare,
  Square,
  ShieldCheck,
  ShieldOff,
  HardDrive,
  FileText,
  Image as ImageIcon,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  SlidersHorizontal,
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
import './SelectFilesManualPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

export default function SelectFilesManualPage({
  files: propFiles = [],
  onNavigate,
  onSaveSelection,
  availableDriveBytes = 1.2 * 1024 * 1024 * 1024,
}) {
  const [files, setFiles] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFiles(
      propFiles.map((f) => ({
        ...f,
        selected: true,
        recoveryEnabled: Boolean(f.recoveryEnabled),
      }))
    );
  }, [propFiles]);

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      const matchesSearch = String(file.name || '')
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'All' || file.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [files, searchQuery, categoryFilter]);

  const toggleFileSelect = (id) => {
    setSavedNotice(false);
    setFiles((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const nextSelected = !f.selected;
        return {
          ...f,
          selected: nextSelected,
          recoveryEnabled: nextSelected ? f.recoveryEnabled : false,
        };
      })
    );
  };

  const toggleRecovery = (id) => {
    setSavedNotice(false);
    setFiles((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        return {
          ...f,
          selected: true,
          recoveryEnabled: !f.recoveryEnabled,
        };
      })
    );
  };

  const clearManualSelection = () => {
    setSavedNotice(false);
    setFiles((prev) =>
      prev.map((f) => ({ ...f, selected: false, recoveryEnabled: false }))
    );
  };

  const metrics = useMemo(() => {
    const selectedList = files.filter((f) => f.selected);
    const recoveryList = selectedList.filter((f) => f.recoveryEnabled);

    const selectedBytes = selectedList.reduce((sum, f) => sum + (f.size || 0), 0);
    const encryptedBytes = Math.round(selectedBytes * 1.03);
    const recoveryBytes = recoveryList.reduce(
      (sum, f) => sum + Math.round((f.size || 0) * 0.35),
      0
    );
    const totalRequired = encryptedBytes + recoveryBytes;
    const insufficient = totalRequired > availableDriveBytes;
    const usagePercent = Math.min(100, Math.round((totalRequired / availableDriveBytes) * 100));

    return {
      selectedCount: selectedList.length,
      recoveryCount: recoveryList.length,
      selectedBytes,
      encryptedBytes,
      recoveryBytes,
      totalRequired,
      insufficient,
      usagePercent,
    };
  }, [files, availableDriveBytes]);

  const handleConfirmManualSelection = async () => {
    if (metrics.selectedCount === 0 || metrics.insufficient) return;
    await onSaveSelection?.(
      files.map((f) => ({
        mongoId: f.mongoId,
        recoveryEnabled: f.selected && f.recoveryEnabled,
      }))
    );
    setSavedNotice(true);
  };

  const columns = [
    {
      key: 'select',
      label: 'Select',
      render: (row) => (
        <button
          type="button"
          className={`fm-check-btn ${row.selected ? 'checked' : ''}`}
          onClick={() => toggleFileSelect(row.id)}
          aria-label={`Select ${row.name}`}
        >
          {row.selected ? (
            <CheckSquare size={17} color="#3B82F6" />
          ) : (
            <Square size={17} color="#9CA3AF" />
          )}
        </button>
      ),
    },
    {
      key: 'name',
      label: 'File',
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
      render: (row) => <Badge variant="purple">{row.fragments || 1} chunks</Badge>,
    },
    {
      key: 'recovery',
      label: 'Recovery Protection',
      render: (row) => (
        <button
          type="button"
          onClick={() => toggleRecovery(row.id)}
          className={`fm-priority-pill ${row.recoveryEnabled ? 'on' : ''}`}
        >
          {row.recoveryEnabled ? <ShieldCheck size={14} /> : <ShieldOff size={14} />}
          {row.recoveryEnabled ? 'Recovery ON' : 'Recovery OFF'}
        </button>
      ),
    },
  ];

  return (
    <AppLayout activeRoute="upload" onNavigate={onNavigate}>
      <PageHeader
        title="Select Files Manually"
        subtitle="Pick specific uploaded files and enable recovery protection only for critical documents."
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate?.('upload')}>
              <ArrowLeft size={16} />
              Back to Upload
            </Button>
            <Button variant="secondary" onClick={() => onNavigate?.('select-all')}>
              Switch to Select All
              <ArrowRight size={16} color="#3B82F6" />
            </Button>
          </>
        }
      />

      <div className="fm-manual-layout">
        <Card>
          <div className="fm-manual-toolbar">
            <div className="fm-manual-search">
              <Input
                placeholder="Search files by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                rightElement={<Search size={16} color="#9CA3AF" />}
              />
            </div>

            <div className="fm-manual-filters">
              {['All', 'Documents', 'Images', 'Archives'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`fm-filter-chip ${categoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
              <Button
                variant="secondary"
                onClick={clearManualSelection}
                style={{ height: '38px', fontSize: '0.82rem' }}
              >
                Clear All
              </Button>
            </div>
          </div>

          <Table
            columns={columns}
            data={filteredFiles}
            emptyMessage="No uploaded files found yet. Upload files on the File Upload page first."
          />
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Card active={metrics.insufficient}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <SlidersHorizontal size={19} color="#3B82F6" />
                <h3 style={{ fontSize: '1.05rem' }}>Manual Selection Summary</h3>
              </div>
              <Badge variant={metrics.insufficient ? 'pink' : 'cyan'}>
                {metrics.selectedCount} / {files.length} Selected
              </Badge>
            </div>

            <div className="fm-quota-track">
              <div
                className={`fm-quota-fill ${metrics.insufficient ? 'exceeded' : ''}`}
                style={{ width: `${metrics.usagePercent}%` }}
              />
            </div>

            <div className="fm-summary-row">
              <span>Selected Files Size</span>
              <strong>{formatBytes(metrics.selectedBytes)}</strong>
            </div>
            <div className="fm-summary-row">
              <span>Estimated Encrypted Size</span>
              <strong>{formatBytes(metrics.encryptedBytes)}</strong>
            </div>
            <div className="fm-summary-row">
              <span>Recovery Protection Enabled ({metrics.recoveryCount} files)</span>
              <strong style={{ color: 'var(--accent-cyan)' }}>
                +{formatBytes(metrics.recoveryBytes)}
              </strong>
            </div>
            <div className="fm-summary-row">
              <span>Total Required / Drive Available</span>
              <strong>
                {formatBytes(metrics.totalRequired)} / {formatBytes(availableDriveBytes)}
              </strong>
            </div>

            {metrics.insufficient && (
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
                  color: 'var(--text-primary)',
                }}
              >
                <AlertTriangle size={18} color="#EF4444" style={{ flexShrink: 0 }} />
                <span>
                  Insufficient storage. Deselect some files, turn recovery protection OFF for non-critical files, or free vault storage space.
                </span>
              </div>
            )}

            {savedNotice && !metrics.insufficient && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--tint-cyan)',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  fontSize: '0.83rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <HardDrive size={17} color="#3B82F6" />
                <span>Manual recovery protection preferences saved to MongoDB!</span>
              </div>
            )}

            <Button
              variant="primary"
              disabled={metrics.selectedCount === 0 || metrics.insufficient}
              onClick={handleConfirmManualSelection}
              style={{ width: '100%', marginTop: '16px' }}
            >
              <ShieldCheck size={18} />
              Save Selection ({metrics.selectedCount})
            </Button>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}