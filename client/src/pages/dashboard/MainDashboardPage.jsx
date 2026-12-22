import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Fingerprint,
  FolderOpen,
  HardDrive,
  KeyRound,
  MonitorCheck,
  Settings,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  Button,
  Card,
  LoadingState,
  PageHeader,
  Table,
} from '../../components/ui/index.js';
import { fileApi, member1Api } from '../../services/api.js';

function formatReadableTime(raw) {
  if (!raw) return '—';
  const normalized = String(raw).endsWith(' UTC')
    ? String(raw).replace(' ', 'T').replace(' UTC', 'Z')
    : String(raw);
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function MainDashboardPage({
  user,
  sessions,
  activities,
  searchQuery = '',
  isLoading,
  onNavigate,
}) {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [centerTab, setCenterTab] = useState('files'); // 'files' | 'sessions'
  const [vaultFiles, setVaultFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [localSessions, setLocalSessions] = useState(sessions || []);
  const [revokingId, setRevokingId] = useState('');

  useEffect(() => {
    setLocalSessions(sessions || []);
  }, [sessions]);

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

  const handleRevokeSession = async (sessionId) => {
    setRevokingId(sessionId);
    try {
      await member1Api.revokeSession(sessionId);
      setLocalSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch {
      // ignore if already revoked
    } finally {
      setRevokingId('');
    }
  };

  const filteredActivities = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return (activities || []).filter((item) => {
      const matchesCat =
        categoryFilter === 'All' || item.category === categoryFilter;
      const matchesQuery =
        !q ||
        item.event?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activities, searchQuery, categoryFilter]);

  const visibleActivities = useMemo(() => {
    if (showAllActivity) return filteredActivities;
    return filteredActivities.slice(0, 5);
  }, [filteredActivities, showAllActivity]);

  const protectionChecks = [
    { label: 'Email Verified', ok: Boolean(user?.emailVerified), target: 'profile' },
    { label: 'Two-Factor Auth', ok: Boolean(user?.twoFactorEnabled), target: 'settings' },
    { label: 'PBKDF2-SHA256 Hash', ok: true, target: 'settings' },
    { label: 'Active Session Guard', ok: localSessions.length > 0, target: 'profile' },
  ];
  const passedChecks = protectionChecks.filter((c) => c.ok).length;
  const readinessPercent = Math.round((passedChecks / protectionChecks.length) * 100);

  const fullName = user?.fullName || user?.name || 'Vault User';
  const firstName = fullName.split(' ')[0];
  const initials = fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const protectedFilesCount = vaultFiles.filter(
    (f) => f.recoveryEnabled || f.airpVerified
  ).length;
  const recentFiles = vaultFiles.slice(0, 4);

  const columns = [
    {
      key: 'event',
      header: 'Event',
      sortable: true,
      sortValue: (row) => row.event,
      render: (row) => (
        <div className="min-w-[220px]">
          <p className="text-sm font-medium text-[#F3F4F6]">{row.event}</p>
          <p className="text-xs text-[#6B7280] mt-0.5">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Status',
      sortable: true,
      sortValue: (row) => row.outcome,
      render: (row) => {
        const isSuccess = row.outcome === 'Success';
        const isBlocked = row.outcome === 'Blocked';
        return (
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[#D1D5DB]">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isSuccess
                  ? 'bg-[#10B981]'
                  : isBlocked
                  ? 'bg-[#EF4444]'
                  : 'bg-[#F59E0B]'
              }`}
            />
            <span>{row.outcome}</span>
          </span>
        );
      },
    },
    {
      key: 'timestamp',
      header: 'Time',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.timestamp,
      render: (row) => (
        <span className="text-xs text-[#9CA3AF] whitespace-nowrap">
          {formatReadableTime(row.timestamp)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 cv-animate-in">
      <PageHeader
        kicker="Overview"
        title={`Welcome back, ${firstName}`}
        description="Monitor your account security, encrypted vault files, and active device sessions."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => onNavigate('upload')}
              icon={<UploadCloud className="w-4 h-4 text-[#9CA3AF]" />}
            >
              Upload File
            </Button>
            <Button
              variant="primary"
              onClick={() => onNavigate('settings')}
              icon={<Settings className="w-4 h-4" />}
            >
              Security Settings
            </Button>
          </>
        }
      />

      {/* Account & Security Summary */}
      <div className="rounded-[14px] bg-[#131720] border border-white/[0.08] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-[12px] bg-[#2563EB]/15 border border-[#2563EB]/30 flex items-center justify-center text-sm font-semibold text-[#60A5FA] shrink-0">
              {initials}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-[#F3F4F6] truncate">
                  {fullName}
                </h2>
                {user?.role && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/[0.06] text-[#9CA3AF]">
                    {user.role}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#9CA3AF] mt-1 truncate">
                {user?.email}
                {user?.handle ? ` · @${user.handle}` : ''}
                {user?.department ? ` · ${user.department}` : ''}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3.5">
                {protectionChecks.map((check) => (
                  <button
                    key={check.label}
                    type="button"
                    onClick={() => onNavigate(check.target)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer ${
                      check.ok ? 'text-[#10B981]' : 'text-[#F59E0B]'
                    }`}
                  >
                    {check.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{check.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="w-full lg:w-64 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] lg:pl-6 shrink-0">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#9CA3AF]">Security Readiness</span>
              <span className="font-semibold text-[#F3F4F6] tabular-data">
                {readinessPercent}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  readinessPercent === 100 ? 'bg-[#10B981]' : 'bg-[#2563EB]'
                }`}
                style={{ width: `${readinessPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-2.5">
              <span className="text-xs text-[#6B7280]">
                {passedChecks} of {protectionChecks.length} checks active
              </span>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors cursor-pointer"
              >
                <span>Configure</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      {isLoading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card padding="md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">
                  Email Verification
                </p>
                <p className="text-2xl font-semibold text-[#F3F4F6] mt-2">
                  {user?.emailVerified ? 'Verified' : 'Pending'}
                </p>
                <p
                  className={`text-xs mt-1.5 ${
                    user?.emailVerified ? 'text-[#10B981]' : 'text-[#F59E0B]'
                  }`}
                >
                  {user?.emailVerified ? 'OTP confirmed' : 'Verification required'}
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#10B981] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('files')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">
                  Vault Files
                </p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {loadingFiles ? '—' : vaultFiles.length}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  {protectedFilesCount} recovery-protected
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#3B82F6] shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('profile')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">
                  Active Sessions
                </p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {localSessions.length}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  Signed-in devices
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF] shrink-0">
                <MonitorCheck className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">
                  Credential Hash
                </p>
                <p className="text-2xl font-semibold text-[#F3F4F6] mt-2">
                  PBKDF2
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  SHA-256 · 100k iterations
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF] shrink-0">
                <HardDrive className="w-4 h-4" />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Vault & Session Control + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          title="Vault & Device Control"
          subtitle="Recent encrypted files and active signed-in devices."
          headerAction={
            <div
              className="flex items-center gap-1 p-1 rounded-[10px] bg-[#0E1117] border border-white/[0.08]"
              role="group"
              aria-label="Switch dashboard control view"
            >
              <button
                type="button"
                onClick={() => setCenterTab('files')}
                className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                  centerTab === 'files'
                    ? 'bg-[#1A202C] text-[#F3F4F6] border border-white/[0.12]'
                    : 'text-[#9CA3AF] border border-transparent hover:text-[#F3F4F6]'
                }`}
              >
                Recent Files ({vaultFiles.length})
              </button>
              <button
                type="button"
                onClick={() => setCenterTab('sessions')}
                className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                  centerTab === 'sessions'
                    ? 'bg-[#1A202C] text-[#F3F4F6] border border-white/[0.12]'
                    : 'text-[#9CA3AF] border border-transparent hover:text-[#F3F4F6]'
                }`}
              >
                Active Devices ({localSessions.length})
              </button>
            </div>
          }
        >
          {centerTab === 'files' ? (
            loadingFiles ? (
              <p className="text-xs text-[#9CA3AF] py-8 text-center">
                Loading vault files...
              </p>
            ) : recentFiles.length === 0 ? (
              <div className="rounded-[12px] bg-[#0E1117] border border-dashed border-white/[0.12] p-6 text-center space-y-3">
                <UploadCloud className="w-7 h-7 text-[#9CA3AF] mx-auto" />
                <div>
                  <p className="text-sm font-semibold text-[#F3F4F6]">
                    Your encrypted vault is empty
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-1">
                    Upload your first document to encrypt, enable recovery, and share securely.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigate('upload')}
                    icon={<UploadCloud className="w-3.5 h-3.5" />}
                  >
                    Upload First File
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onNavigate('files')}
                    icon={<FolderOpen className="w-3.5 h-3.5 text-[#9CA3AF]" />}
                  >
                    Open My Files
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentFiles.map((file, idx) => {
                  const fileName =
                    file.name || file.fileName || `Vault File ${idx + 1}`;
                  const isProtected = Boolean(
                    file.recoveryEnabled || file.airpVerified
                  );
                  return (
                    <div
                      key={file.id || file.mongoId || idx}
                      className="p-3.5 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F3F4F6] truncate">
                          {fileName}
                        </p>
                        <p className="text-xs text-[#9CA3AF] mt-0.5">
                          {file.size || file.formattedSize || 'Encrypted'} ·{' '}
                          <span
                            className={
                              isProtected ? 'text-[#10B981]' : 'text-[#9CA3AF]'
                            }
                          >
                            {isProtected ? 'Recovery Protected' : 'Standard Vault'}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('files')}
                        className="px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[#131720] text-[#F3F4F6] hover:bg-[#1A202C] border border-white/[0.10] transition-colors cursor-pointer shrink-0"
                      >
                        Manage
                      </button>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('files')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors cursor-pointer"
                  >
                    <span>View all files</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload new</span>
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              {localSessions.length === 0 ? (
                <p className="text-xs text-[#9CA3AF] py-8 text-center">
                  No active device sessions found.
                </p>
              ) : (
                localSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3.5 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F3F4F6] truncate">
                        {sess.device || 'Browser Session'}{' '}
                        {sess.current && (
                          <span className="text-xs text-[#10B981] font-medium">
                            · Current
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#6B7280] mt-0.5 tabular-data">
                        {sess.ipAddress} · {sess.location} · {sess.lastActive}
                      </p>
                    </div>
                    {!sess.current && (
                      <button
                        type="button"
                        disabled={revokingId === sess.id}
                        onClick={() => handleRevokeSession(sess.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/25 hover:bg-[#EF4444]/20 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {revokingId === sess.id ? 'Revoking...' : 'Revoke'}
                        </span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        <Card
          title="Quick Actions"
          subtitle="Common file and account tasks."
        >
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="w-full p-3.5 rounded-[10px] bg-[#0E1117] border border-white/[0.08] hover:border-white/[0.16] hover:bg-[#161B26] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <UploadCloud className="w-4 h-4 text-[#3B82F6] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Encrypt & Upload File
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                    AES-256-GCM + Recovery protection
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full p-3.5 rounded-[10px] bg-[#0E1117] border border-white/[0.08] hover:border-white/[0.16] hover:bg-[#161B26] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Fingerprint className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Update Profile Identity
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                    Edit display name, handle & bio
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-full p-3.5 rounded-[10px] bg-[#0E1117] border border-white/[0.08] hover:border-white/[0.16] hover:bg-[#161B26] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <KeyRound className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Rotate Account Password
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                    Update PBKDF2-SHA256 secret
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" />
            </button>
          </div>
        </Card>
      </div>

      {/* Compact Recent Activity */}
      <Card
        title="Recent Activity"
        subtitle="Latest sign-ins, encryption events, and account updates."
        headerAction={
          <div
            className="flex items-center gap-1 p-1 rounded-[10px] bg-[#0E1117] border border-white/[0.08]"
            role="group"
            aria-label="Filter activity category"
          >
            {['All', 'Authentication', 'Security', 'Profile'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat);
                  setShowAllActivity(false);
                }}
                className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#1A202C] text-[#F3F4F6] border border-white/[0.12]'
                    : 'text-[#9CA3AF] border border-transparent hover:text-[#F3F4F6]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        }
      >
        <Table
          columns={columns}
          data={visibleActivities}
          rowKey={(row) => row.id}
          loading={isLoading}
          emptyTitle="No matching activity"
          emptyDescription="Adjust the filter or search bar to see recent events."
          emptyActionLabel="Show All"
          onEmptyAction={() => setCategoryFilter('All')}
        />

        {filteredActivities.length > 5 && (
          <div className="flex items-center justify-between pt-4 mt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => setShowAllActivity((prev) => !prev)}
              className="text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              {showAllActivity
                ? 'Show fewer'
                : `Show all ${filteredActivities.length} events`}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('security-logs')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors cursor-pointer"
            >
              <span>Open Security Logs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}

export default MainDashboardPage;