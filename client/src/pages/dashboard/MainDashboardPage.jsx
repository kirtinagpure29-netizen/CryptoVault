import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Fingerprint,
  FolderOpen,
  HardDrive,
  KeyRound,
  MonitorCheck,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  LoadingState,
  PageHeader,
  Table,
} from '../../components/ui/index.js';
import { fileApi, member1Api } from '../../services/api.js';

export function MainDashboardPage({
  user,
  sessions,
  activities,
  searchQuery,
  isLoading,
  onNavigate,
}) {
  const [categoryFilter, setCategoryFilter] = useState('All');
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
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((item) => {
      const matchesCat =
        categoryFilter === 'All' || item.category === categoryFilter;
      const matchesQuery =
        !q ||
        item.event.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.ipAddress.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activities, searchQuery, categoryFilter]);

  const protectionChecks = [
    { label: 'Email Verified', ok: user.emailVerified, target: 'profile' },
    { label: 'Two-Factor Auth', ok: user.twoFactorEnabled, target: 'settings' },
    { label: 'PBKDF2-SHA256 Hash', ok: true, target: 'settings' },
    { label: 'Active Session Guard', ok: localSessions.length > 0, target: 'profile' },
  ];
  const passedChecks = protectionChecks.filter((c) => c.ok).length;
  const readinessPercent = Math.round((passedChecks / protectionChecks.length) * 100);
  const circleRadius = 40;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset =
    circumference - (readinessPercent / 100) * circumference;

  const initials = (user.fullName || 'CV')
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
      header: 'Account Event',
      sortable: true,
      sortValue: (row) => row.event,
      render: (row) => (
        <div className="min-w-[200px]">
          <p className="text-sm font-medium text-[#F3F4F6]">{row.event}</p>
          <p className="text-xs text-[#A1A1B8] mt-0.5">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'ipAddress',
      header: 'IP Address',
      render: (row) => (
        <span className="tabular-data text-xs text-[#A1A1B8]">
          {row.ipAddress}
        </span>
      ),
    },
    {
      key: 'location',
      header: 'Endpoint',
      render: (row) => (
        <span className="text-xs text-[#F3F4F6]">{row.location}</span>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      sortable: true,
      sortValue: (row) => row.outcome,
      render: (row) => (
        <span
          className={`text-xs font-semibold ${
            row.outcome === 'Success'
              ? 'text-[#06B6D4]'
              : row.outcome === 'Blocked'
              ? 'text-[#D946EF]'
              : 'text-[#A855F7]'
          }`}
        >
          {row.outcome}
        </span>
      ),
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.timestamp,
      render: (row) => (
        <span className="tabular-data text-xs text-[#A1A1B8] whitespace-nowrap">
          {row.timestamp}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 cv-animate-in">
      <PageHeader
        kicker="CryptoVault Command Center"
        title={`Welcome back, ${user.fullName.split(' ')[0]}`}
        description="Monitor your cryptographic identity posture, encrypted vault files, and active device sessions."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => onNavigate('upload')}
              icon={<UploadCloud className="w-4 h-4 text-[#06B6D4]" />}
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

      {/* Identity & Security Posture Banner */}
      <div className="rounded-[16px] bg-[#24243B] border border-[rgba(168,85,247,0.45)] shadow-[0_14px_34px_-10px_rgba(6,7,15,0.7),0_0_28px_-6px_rgba(168,85,247,0.3)] p-6 sm:p-7 cyber-grid-surface">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-[16px] bg-gradient-to-br from-[#A855F7] via-[#D946EF] to-[#06B6D4] p-[2px] shadow-[0_0_24px_-4px_rgba(168,85,247,0.55)] shrink-0">
              <div className="w-full h-full rounded-[14px] bg-[#11121F] flex items-center justify-center text-lg font-bold text-[#F3F4F6]">
                {initials}
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-[#F3F4F6] truncate">
                  {user.fullName}
                </h2>
                <span className="text-xs font-semibold text-[#06B6D4]">
                  · {user.role}
                </span>
              </div>
              <p className="text-xs text-[#A1A1B8] mt-1 truncate">
                {user.email} · @{user.handle} · {user.department}
              </p>

              {/* Clickable Security Check Indicators */}
              <div className="flex flex-wrap items-center gap-3 mt-3.5">
                {protectionChecks.map((check) => (
                  <button
                    key={check.label}
                    type="button"
                    onClick={() => onNavigate(check.target)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer ${
                      check.ok ? 'text-[#06B6D4]' : 'text-[#D946EF]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{check.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Radial Security Readiness Gauge */}
          <div className="flex items-center gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[rgba(168,85,247,0.22)] lg:pl-8 shrink-0">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <defs>
                  <linearGradient id="dashPostureGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#A855F7" />
                    <stop offset="50%" stopColor="#D946EF" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                </defs>
                <circle
                  cx="48"
                  cy="48"
                  r={circleRadius}
                  fill="none"
                  stroke="rgba(168, 85, 247, 0.18)"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={circleRadius}
                  fill="none"
                  stroke="url(#dashPostureGrad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <span className="absolute text-base font-bold tabular-data text-[#F3F4F6]">
                {readinessPercent}%
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-[#A1A1B8]">
                Identity Posture
              </p>
              <p className="text-sm font-semibold text-[#F3F4F6] mt-0.5">
                {passedChecks} of {protectionChecks.length} safeguards active
              </p>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#A855F7] hover:text-[#D946EF] mt-1.5 transition-colors cursor-pointer"
              >
                <span>Configure safeguards</span>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <Card padding="md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1B8]">
                  Email Verification
                </p>
                <p className="text-2xl font-bold text-[#F3F4F6] mt-2">
                  {user.emailVerified ? 'Verified' : 'Pending'}
                </p>
                <p className="text-xs text-[#06B6D4] mt-2">
                  SHA-256 OTP confirmed
                </p>
              </div>
              <div className="w-10 h-10 rounded-[10px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.3)] flex items-center justify-center text-[#06B6D4] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('files')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1B8]">
                  Vault Files
                </p>
                <p className="text-2xl font-bold text-[#F3F4F6] tabular-data mt-2">
                  {loadingFiles ? '—' : vaultFiles.length}
                </p>
                <p className="text-xs text-[#A855F7] mt-2">
                  {protectedFilesCount} recovery-protected
                </p>
              </div>
              <div className="w-10 h-10 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.28)] flex items-center justify-center text-[#A855F7] shrink-0">
                <FolderOpen className="w-5 h-5" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('profile')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1B8]">
                  Active Sessions
                </p>
                <p className="text-2xl font-bold text-[#F3F4F6] tabular-data mt-2">
                  {localSessions.length}
                </p>
                <p className="text-xs text-[#A1A1B8] mt-2">
                  MongoDB Bearer tokens
                </p>
              </div>
              <div className="w-10 h-10 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.28)] flex items-center justify-center text-[#06B6D4] shrink-0">
                <MonitorCheck className="w-5 h-5" />
              </div>
            </div>
          </Card>

          <Card padding="md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1B8]">
                  Credential Cipher
                </p>
                <p className="text-2xl font-bold text-[#F3F4F6] mt-2">
                  PBKDF2
                </p>
                <p className="text-xs text-[#D946EF] mt-2">
                  SHA-256 · 100k iterations
                </p>
              </div>
              <div className="w-10 h-10 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.28)] flex items-center justify-center text-[#D946EF] shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Live Vault & Session Control Center + Quick Workspace Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          title="Live Vault & Device Control"
          subtitle="Real-time overview of your encrypted MongoDB files and active device sessions."
          headerAction={
            <div
              className="flex items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)]"
              role="group"
              aria-label="Switch dashboard control view"
            >
              <button
                type="button"
                onClick={() => setCenterTab('files')}
                className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition-all cursor-pointer ${
                  centerTab === 'files'
                    ? 'bg-[#24243B] text-[#F3F4F6] border border-[rgba(168,85,247,0.45)]'
                    : 'text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6]'
                }`}
              >
                Recent Files ({vaultFiles.length})
              </button>
              <button
                type="button"
                onClick={() => setCenterTab('sessions')}
                className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition-all cursor-pointer ${
                  centerTab === 'sessions'
                    ? 'bg-[#24243B] text-[#F3F4F6] border border-[rgba(168,85,247,0.45)]'
                    : 'text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6]'
                }`}
              >
                Active Devices ({localSessions.length})
              </button>
            </div>
          }
        >
          {centerTab === 'files' ? (
            loadingFiles ? (
              <p className="text-xs text-[#A1A1B8] py-8 text-center">
                Loading vault files...
              </p>
            ) : recentFiles.length === 0 ? (
              <div className="rounded-[12px] bg-[#1B1C2E]/70 border border-dashed border-[rgba(168,85,247,0.28)] p-6 text-center space-y-3">
                <UploadCloud className="w-8 h-8 text-[#06B6D4] mx-auto" />
                <div>
                  <p className="text-sm font-semibold text-[#F3F4F6]">
                    Your encrypted vault is ready
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-1">
                    Upload your first document to split keys, enable AIRP recovery, and share securely.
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
                    icon={<FolderOpen className="w-3.5 h-3.5 text-[#06B6D4]" />}
                  >
                    Open My Files
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentFiles.map((file, idx) => {
                  const fileName = file.name || file.fileName || `Vault File ${idx + 1}`;
                  const isProtected = Boolean(file.recoveryEnabled || file.airpVerified);
                  return (
                    <div
                      key={file.id || file.mongoId || idx}
                      className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F3F4F6] truncate">
                          {fileName}
                        </p>
                        <p className="text-xs text-[#A1A1B8] mt-0.5">
                          {file.size || file.formattedSize || 'Encrypted'} ·{' '}
                          <span className={isProtected ? 'text-[#06B6D4]' : 'text-[#A855F7]'}>
                            {isProtected ? 'AIRP Protected' : 'Standard Vault'}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onNavigate('files')}
                          className="px-2.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#24243B] text-[#F3F4F6] hover:border-[#06B6D4]/50 border border-[rgba(168,85,247,0.25)] transition-colors cursor-pointer"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('files')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4] hover:text-[#A855F7] transition-colors cursor-pointer"
                  >
                    <span>View all files</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('upload')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A855F7] hover:text-[#D946EF] transition-colors cursor-pointer"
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
                <p className="text-xs text-[#A1A1B8] py-8 text-center">
                  No active device sessions found.
                </p>
              ) : (
                localSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F3F4F6] truncate">
                        {sess.device || 'Browser Session'}{' '}
                        {sess.current && (
                          <span className="text-xs text-[#06B6D4] font-semibold">
                            · Current
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#A1A1B8] mt-0.5 tabular-data">
                        {sess.ipAddress} · {sess.location} · {sess.lastActive}
                      </p>
                    </div>
                    {!sess.current && (
                      <button
                        type="button"
                        disabled={revokingId === sess.id}
                        onClick={() => handleRevokeSession(sess.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-xs font-medium bg-[#24243B] text-[#D946EF] border border-[rgba(217,70,239,0.35)] hover:bg-[#D946EF]/15 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{revokingId === sess.id ? 'Revoking...' : 'Revoke'}</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        <Card
          title="Workspace Quick Actions"
          subtitle="Direct controls for your CryptoVault workspace."
        >
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] hover:border-[#06B6D4]/55 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <UploadCloud className="w-4 h-4 text-[#06B6D4] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Encrypt & Upload File
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 truncate">
                    AES-256-GCM + AIRP recovery
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#06B6D4] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] hover:border-[#A855F7]/65 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Fingerprint className="w-4 h-4 text-[#A855F7] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Update Profile Identity
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 truncate">
                    Edit display name, handle & bio
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A855F7] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] hover:border-[#D946EF]/65 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <KeyRound className="w-4 h-4 text-[#D946EF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Rotate Account Password
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 truncate">
                    Update PBKDF2-SHA256 secret
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#D946EF] shrink-0" />
            </button>
          </div>
        </Card>
      </div>

      {/* Filterable Activity Table */}
      <Card
        title="Recent Authentication & Account Activity"
        subtitle="Real-time audit log recorded by your Express REST backend."
        headerAction={
          <div
            className="flex items-center gap-1 p-1 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)]"
            role="group"
            aria-label="Filter activity category"
          >
            {['All', 'Authentication', 'Security', 'Profile'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-[7px] text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#24243B] text-[#F3F4F6] border border-[rgba(168,85,247,0.45)]'
                    : 'text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6]'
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
          data={filteredActivities}
          rowKey={(row) => row.id}
          loading={isLoading}
          emptyTitle="No matching activity found"
          emptyDescription="Adjust the category filter or top search bar to see all recorded events."
          emptyActionLabel="Show All Activity"
          onEmptyAction={() => setCategoryFilter('All')}
        />
      </Card>
    </div>
  );
}