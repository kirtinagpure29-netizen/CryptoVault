import React, { useMemo, useState } from 'react';
import {
  Search,
  FolderOpen,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Archive,
  ShieldCheck,
  ShieldAlert,
  Layers,
  Eye,
  Info,
  Trash2,
  LayoutGrid,
  List,
  HardDrive,
  Link2,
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
import './MyFilesPage.css';

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

export const SAMPLE_VAULT_FILES = [
  {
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
  },
  {
    id: 'CV-1002',
    name: 'Certificate.pdf',
    category: 'Documents',
    size: 14 * 1024 * 1024,
    encryptedSize: 14.4 * 1024 * 1024,
    fragments: 6,
    version: 'v1.0',
    recoveryEnabled: true,
    integrityStatus: 'Verified',
    driveFileId: '1B7yL3nRt8_DriveEnc',
    integrityRoot: '0x7c12be...88a410',
    txHash: '0x8a19f0...31d72b',
    uploadedAt: '2026-12-01 16:05',
  },
  {
    id: 'CV-1003',
    name: 'Family_Photo_01.jpg',
    category: 'Images',
    size: 18.5 * 1024 * 1024,
    encryptedSize: 19.1 * 1024 * 1024,
    fragments: 8,
    version: 'v1.0',
    recoveryEnabled: false,
    integrityStatus: 'Verified',
    driveFileId: '1C4zM9wUv5_DriveEnc',
    integrityRoot: '0x3b81d4...55f902',
    txHash: '0x2c67e3...10a84e',
    uploadedAt: '2026-12-02 09:40',
  },
  {
    id: 'CV-1004',
    name: 'Audit_Dataset_2026.zip',
    category: 'Archives',
    size: 128 * 1024 * 1024,
    encryptedSize: 131.8 * 1024 * 1024,
    fragments: 32,
    version: 'v2.1',
    recoveryEnabled: true,
    integrityStatus: 'Tamper Alert',
    corruptedFragment: 'F14',
    driveFileId: '1D2aN6xYz1_DriveEnc',
    integrityRoot: '0x6e44f9...19c311',
    txHash: '0x5f90b2...77d21c',
    uploadedAt: '2026-12-02 11:15',
  },
  {
    id: 'CV-1005',
    name: 'Architecture_Diagram.png',
    category: 'Images',
    size: 9.2 * 1024 * 1024,
    encryptedSize: 9.5 * 1024 * 1024,
    fragments: 4,
    version: 'v1.0',
    recoveryEnabled: false,
    integrityStatus: 'Verified',
    driveFileId: '1E8bP1qWx3_DriveEnc',
    integrityRoot: '0x1a75c8...62e044',
    txHash: '0x9e31d7...48b51a',
    uploadedAt: '2026-12-02 15:50',
  },
];

const getFileIcon = (category) => {
  if (category === 'Images') return <ImageIcon size={18} color="#3B82F6" />;
  if (category === 'Archives') return <Archive size={18} color="#EF4444" />;
  return <FileText size={18} color="#3B82F6" />;
};

export default function MyFilesPage({
  files = SAMPLE_VAULT_FILES,
  onNavigate,
  onSelectFile,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

  const openAction = (file, targetRoute) => {
    onSelectFile?.(file);
    onNavigate?.(targetRoute);
  };

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      const q = searchQuery.toLowerCase();
      const safeName = String(file?.name || file?.originalName || '').toLowerCase();
      const safeId = String(file?.id || file?.vaultFileId || file?._id || '').toLowerCase();
      const matchesSearch = safeName.includes(q) || safeId.includes(q);
      const matchesCategory = categoryFilter === 'All' || file.category === categoryFilter;
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Verified' && file.integrityStatus === 'Verified') ||
        (statusFilter === 'Tamper Alert' && file.integrityStatus === 'Tamper Alert') ||
        (statusFilter === 'AIRP ON' && file.recoveryEnabled);
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [files, searchQuery, categoryFilter, statusFilter]);

  const vaultStats = useMemo(() => {
    const totalEncrypted = files.reduce(
      (sum, f) => sum + (Number(f?.encryptedSize ?? f?.size) || 0),
      0
    );
    const verifiedCount = files.filter((f) => f.integrityStatus === 'Verified').length;
    const airpCount = files.filter((f) => f.recoveryEnabled).length;
    return {
      totalCount: files.length,
      totalEncrypted,
      verifiedCount,
      airpCount,
    };
  }, [files]);

  const columns = [
    {
      key: 'name',
      label: 'Encrypted File',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {getFileIcon(row.category)}
          <div>
            <div style={{ fontWeight: 600 }}>{row.name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {row.id} · {formatBytes(row.encryptedSize)} · {row.version}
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
          <Layers size={12} /> {row.fragments} {row.fragments === 1 ? 'chunk' : 'chunks'}
        </Badge>
      ),
    },
    {
      key: 'recovery',
      label: 'Recovery',
      render: (row) => (
        <Badge variant={row.recoveryEnabled ? 'cyan' : 'purple'}>
          {row.recoveryEnabled ? 'Recovery ON' : 'Recovery OFF'}
        </Badge>
      ),
    },
    {
      key: 'integrity',
      label: 'Integrity',
      render: (row) =>
        row.integrityStatus === 'Verified' ? (
          <Badge variant="cyan">
            <ShieldCheck size={12} /> Verified
          </Badge>
        ) : (
          <Badge variant="pink">
            <ShieldAlert size={12} /> Fragment {row.corruptedFragment || 'Alert'}
          </Badge>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="fm-action-group">
          <button
            type="button"
            className="fm-icon-action"
            title="File Details"
            onClick={() => openAction(row, 'file-details')}
          >
            <Info size={15} color="#3B82F6" />
          </button>
          <button
            type="button"
            className="fm-icon-action"
            title="Preview File"
            onClick={() => openAction(row, 'file-preview')}
          >
            <Eye size={15} color="#3B82F6" />
          </button>
          <button
            type="button"
            className="fm-icon-action"
            title="Upload to Drive"
            onClick={() => openAction(row, 'download-confirm')}
          >
            <UploadCloud size={15} color="#3B82F6" />
          </button>
          <button
            type="button"
            className="fm-icon-action danger"
            title="Delete File"
            onClick={() => openAction(row, 'delete-confirm')}
          >
            <Trash2 size={15} color="#EF4444" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppLayout activeRoute="files" onNavigate={onNavigate}>
      <PageHeader
        title="My Files"
        subtitle="Your files are automatically secured and verified in the background for safe access anytime."
        actions={
          <Button variant="primary" onClick={() => onNavigate?.('upload')}>
            <UploadCloud size={17} />
            Upload New Files
          </Button>
        }
      />

      {/* Vault Summary Cards */}
      <div className="fm-explorer-stats">
        <Card className="fm-stat-card">
          <div>
            <p style={{ fontSize: '0.8rem' }}>Encrypted Files</p>
            <h2 style={{ fontSize: '1.5rem', marginTop: '4px' }}>{vaultStats.totalCount}</h2>
          </div>
          <div className="fm-stat-icon">
            <FolderOpen size={20} color="#3B82F6" />
          </div>
        </Card>

        <Card className="fm-stat-card">
          <div>
            <p style={{ fontSize: '0.8rem' }}>Drive Vault Used</p>
            <h2 style={{ fontSize: '1.5rem', marginTop: '4px' }}>
              {formatBytes(vaultStats.totalEncrypted)}
            </h2>
          </div>
          <div className="fm-stat-icon">
            <HardDrive size={20} color="#3B82F6" />
          </div>
        </Card>

        <Card className="fm-stat-card">
          <div>
            <p style={{ fontSize: '0.8rem' }}>Integrity Verified</p>
            <h2 style={{ fontSize: '1.5rem', marginTop: '4px' }}>
              {vaultStats.verifiedCount} / {vaultStats.totalCount}
            </h2>
          </div>
          <div className="fm-stat-icon">
            <Link2 size={20} color="#3B82F6" />
          </div>
        </Card>

        <Card className="fm-stat-card">
          <div>
            <p style={{ fontSize: '0.8rem' }}>Recovery Protected</p>
            <h2 style={{ fontSize: '1.5rem', marginTop: '4px' }}>{vaultStats.airpCount}</h2>
          </div>
          <div className="fm-stat-icon">
            <ShieldCheck size={20} color="#EF4444" />
          </div>
        </Card>
      </div>

      {/* Search, Filter & View Switcher */}
      <Card>
        <div className="fm-explorer-toolbar">
          <div className="fm-explorer-search">
            <Input
              placeholder="Search by file name or CryptoVault ID (e.g., CV-1001)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              rightElement={<Search size={16} color="#9CA3AF" />}
            />
          </div>

          <div className="fm-explorer-controls">
            {['All', 'Documents', 'Images', 'Archives'].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`fm-explorer-chip ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}

            {['All', 'Verified', 'AIRP ON', 'Tamper Alert'].map((st) => (
              <button
                key={st}
                type="button"
                className={`fm-explorer-chip ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'All' ? 'All Status' : st}
              </button>
            ))}

            <div className="fm-view-switch">
              <button
                type="button"
                className={`fm-view-btn ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
                aria-label="Table view"
              >
                <List size={17} />
              </button>
              <button
                type="button"
                className={`fm-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
              >
                <LayoutGrid size={17} />
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'table' ? (
          <Table
            columns={columns}
            data={filteredFiles}
            emptyMessage="No encrypted files match your search or filters."
          />
        ) : (
          <div className="fm-file-grid">
            {filteredFiles.length === 0 ? (
              <p style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '24px' }}>
                No encrypted files match your search or filters.
              </p>
            ) : (
              filteredFiles.map((file) => (
                <Card key={file.id} active={file.integrityStatus === 'Tamper Alert'}>
                  <div className="fm-grid-card-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {getFileIcon(file.category)}
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{file.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {file.id} · {file.version}
                        </div>
                      </div>
                    </div>
                    <Badge variant={file.integrityStatus === 'Verified' ? 'cyan' : 'pink'}>
                      {file.integrityStatus}
                    </Badge>
                  </div>

                  <div className="fm-grid-meta">
                    <div className="fm-grid-meta-row">
                      <span>Encrypted Size</span>
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {formatBytes(file.encryptedSize)}
                      </strong>
                    </div>
                    <div className="fm-grid-meta-row">
                      <span>Fragments</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{file.fragments} {file.fragments === 1 ? 'chunk' : 'chunks'}</strong>
                    </div>
                    <div className="fm-grid-meta-row">
                      <span>Recovery</span>
                      <strong style={{ color: file.recoveryEnabled ? 'var(--accent-cyan)' : 'var(--text-secondary)' }}>
                        {file.recoveryEnabled ? 'ON' : 'OFF'}
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Button
                      variant="secondary"
                      onClick={() => openAction(file, 'file-details')}
                      style={{ height: '34px', padding: '0 12px', fontSize: '0.8rem' }}
                    >
                      Details
                    </Button>
                    <div className="fm-action-group">
                      <button
                        type="button"
                        className="fm-icon-action"
                        title="Preview"
                        onClick={() => openAction(file, 'file-preview')}
                      >
                        <Eye size={15} color="#3B82F6" />
                      </button>
                      <button
                        type="button"
                        className="fm-icon-action"
                        title="Upload to Drive"
                        onClick={() => openAction(file, 'download-confirm')}
                      >
                        <UploadCloud size={15} color="#3B82F6" />
                      </button>
                      <button
                        type="button"
                        className="fm-icon-action danger"
                        title="Delete"
                        onClick={() => openAction(file, 'delete-confirm')}
                      >
                        <Trash2 size={15} color="#EF4444" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </Card>
    </AppLayout>
  );
}