import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  FileText,
  FolderOpen,
  HardDrive,
  ShieldCheck,
} from 'lucide-react';
import {
  Card,
  LoadingState,
  PageHeader,
} from '../../components/ui/index.js';
import { fileApi } from '../../services/api.js';

function formatFileSize(value) {
  if (typeof value === 'string' && /[A-Za-z]/.test(value)) return value;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 'Encrypted';
  if (num < 1024) return `${num} B`;
  const kb = num / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatTotalBytes(files) {
  let total = 0;
  let hasNumeric = false;
  for (const f of files) {
    const raw = f?.sizeBytes ?? f?.rawSize ?? f?.bytes;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      total += raw;
      hasNumeric = true;
    }
  }
  if (!hasNumeric) return null;
  if (total < 1024) return `${total} B`;
  const kb = total / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function MainDashboardPage({
  user,
  searchQuery = '',
  isLoading,
  onNavigate,
}) {
  const [vaultFiles, setVaultFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingFiles(true);
    fileApi
      .listFiles()
      .then((data) => {
        if (active) setVaultFiles(Array.isArray(data?.files) ? data.files : []);
      })
      .catch(() => {
        if (active) setVaultFiles([]);
      })
      .finally(() => {
        if (active) setLoadingFiles(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fullName = user?.fullName || user?.name || 'Vault User';
  const firstName = fullName.split(' ')[0];

  const protectedFilesCount = useMemo(
    () => vaultFiles.filter((f) => f.recoveryEnabled || f.airpVerified).length,
    [vaultFiles]
  );

  const totalSizeLabel = useMemo(
    () => formatTotalBytes(vaultFiles),
    [vaultFiles]
  );

  const recentFiles = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    const list = q
      ? vaultFiles.filter((f) =>
          (f.name || f.fileName || '').toLowerCase().includes(q)
        )
      : vaultFiles;
    return list.slice(0, 8);
  }, [vaultFiles, searchQuery]);

  return (
    <div className="space-y-6 cv-animate-in">
      <PageHeader
        kicker="Overview"
        title={`Welcome back, ${firstName}`}
        description="Your encrypted files at a glance."
      />

      {/* 3-Column Vault KPI Row */}
      {isLoading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card padding="md" onClick={() => onNavigate('files')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">Total Files</p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {loadingFiles ? '?' : vaultFiles.length}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  Encrypted in vault
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#3B82F6] shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('files')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">
                  Recovery Protected
                </p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {loadingFiles ? '?' : protectedFilesCount}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  With backup parity
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#10B981] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">
                  Encryption
                </p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {loadingFiles ? '?' : 'AES-256-GCM'}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  Encrypted at rest
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF] shrink-0">
                <HardDrive className="w-4 h-4" />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Full-Width Recent Files */}
      <Card
        title="Recent Files"
        subtitle="Latest encrypted files in your vault."
        headerAction={
          vaultFiles.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('files')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )
        }
      >
        {loadingFiles ? (
          <p className="text-xs text-[#9CA3AF] py-12 text-center">
            Loading your vault files...
          </p>
        ) : recentFiles.length === 0 ? (
          <div className="rounded-[12px] bg-[#0E1117] border border-dashed border-white/[0.10] py-14 px-6 text-center space-y-2">
            <FolderOpen className="w-6 h-6 text-[#6B7280] mx-auto" />
            <p className="text-sm font-medium text-[#F3F4F6]">
              {searchQuery ? 'No matching files' : 'No files yet'}
            </p>
            <p className="text-xs text-[#9CA3AF] max-w-sm mx-auto">
              {searchQuery
                ? 'Try clearing your search query.'
                : 'Use the Upload button in the top bar to add your first encrypted file.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentFiles.map((file, idx) => {
              const fileName =
                file.name || file.fileName || `Vault File ${idx + 1}`;
              const isProtected = Boolean(
                file.recoveryEnabled || file.airpVerified
              );
              return (
                <div
                  key={file.id || file.mongoId || idx}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[9px] bg-[#0E1117] border border-white/[0.07] flex items-center justify-center text-[#9CA3AF] shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F3F4F6] truncate">
                        {fileName}
                      </p>
                      <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                        {formatFileSize(file.sizeBytes ?? file.rawSize ?? file.formattedSize ?? file.size)} ?{' '}
                        <span
                          className={
                            isProtected ? 'text-[#10B981]' : 'text-[#9CA3AF]'
                          }
                        >
                          {isProtected ? 'Recovery Protected' : 'AES-256-GCM'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate('files')}
                    className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#0E1117] text-[#CBD5E1] hover:text-[#F3F4F6] hover:bg-[#1A202C] border border-white/[0.08] transition-colors cursor-pointer shrink-0"
                  >
                    Open
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

export default MainDashboardPage;
