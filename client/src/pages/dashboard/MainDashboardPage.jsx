import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  FolderOpen,
  MonitorCheck,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  LoadingState,
  PageHeader,
} from '../../components/ui/index.js';
import { fileApi, member1Api } from '../../services/api.js';

export function MainDashboardPage({
  user,
  sessions,
  searchQuery = '',
  isLoading,
  onNavigate,
}) {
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

  const recentFiles = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    const list = q
      ? vaultFiles.filter((f) =>
          (f.name || f.fileName || '').toLowerCase().includes(q)
        )
      : vaultFiles;
    return list.slice(0, 6);
  }, [vaultFiles, searchQuery]);

  return (
    <div className="space-y-6 cv-animate-in">
      <PageHeader
        kicker="Overview"
        title={`Welcome back, ${firstName}`}
        description="Your encrypted vault, active sessions, and security posture at a glance."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('settings')}
            icon={<Settings className="w-4 h-4" />}
          >
            Security Settings
          </Button>
        }
      />

      {/* 4-Column KPI Row */}
      {isLoading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card padding="md" onClick={() => onNavigate('files')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">Vault Files</p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {loadingFiles ? '?' : vaultFiles.length}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  {loadingFiles
                    ? 'Loading...'
                    : `${protectedFilesCount} recovery-protected`}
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
                <p className="text-xs font-medium text-[#9CA3AF]">Active Devices</p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {localSessions.length}
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">Signed-in sessions</p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF] shrink-0">
                <MonitorCheck className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('settings')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">Security Score</p>
                <p className="text-2xl font-semibold text-[#F3F4F6] tabular-data mt-2">
                  {readinessPercent}%
                </p>
                <p className="text-xs text-[#6B7280] mt-1.5">
                  {passedChecks} of {protectionChecks.length} checks active
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#10B981] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          </Card>

          <Card padding="md" onClick={() => onNavigate('profile')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF]">Email Status</p>
                <p className="text-2xl font-semibold text-[#F3F4F6] mt-2">
                  {user?.emailVerified ? 'Verified' : 'Pending'}
                </p>
                <p
                  className={`text-xs mt-1.5 ${
                    user?.emailVerified ? 'text-[#10B981]' : 'text-[#F59E0B]'
                  }`}
                >
                  {user?.emailVerified ? 'OTP confirmed' : 'Verification needed'}
                </p>
              </div>
              <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#10B981] shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Main Balanced Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Files (2/3) */}
        <Card
          className="lg:col-span-2"
          title="Recent Files"
          subtitle="Latest encrypted files stored in your vault."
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
            <div className="rounded-[12px] bg-[#0E1117] border border-dashed border-white/[0.10] py-12 px-6 text-center space-y-2">
              <FolderOpen className="w-6 h-6 text-[#6B7280] mx-auto" />
              <p className="text-sm font-medium text-[#F3F4F6]">
                {searchQuery ? 'No matching files' : 'No files in your vault yet'}
              </p>
              <p className="text-xs text-[#9CA3AF] max-w-sm mx-auto">
                {searchQuery
                  ? 'Try clearing your search query.'
                  : 'Use the Upload button in the top bar to encrypt and add your first file.'}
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
                          {file.size || file.formattedSize || 'Encrypted'} ?{' '}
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

        {/* Account & Security (1/3) */}
        <Card title="Account & Security" subtitle="Identity, checks, and devices.">
          <div className="space-y-5">
            {/* Identity */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[10px] bg-[#2563EB]/15 border border-[#2563EB]/30 flex items-center justify-center text-xs font-semibold text-[#60A5FA] shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                  {fullName}
                </p>
                <p className="text-xs text-[#9CA3AF] truncate">
                  {user?.handle ? `@${user.handle} ? ` : ''}
                  {user?.email}
                </p>
              </div>
            </div>

            {/* Readiness Bar */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#9CA3AF]">Security Readiness</span>
                <span className="font-semibold text-[#F3F4F6] tabular-data">
                  {readinessPercent}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    readinessPercent === 100 ? 'bg-[#10B981]' : 'bg-[#2563EB]'
                  }`}
                  style={{ width: `${readinessPercent}%` }}
                />
              </div>
            </div>

            {/* Protection Checklist */}
            <div className="space-y-2.5 pt-1 border-t border-white/[0.06]">
              {protectionChecks.map((check) => (
                <button
                  key={check.label}
                  type="button"
                  onClick={() => onNavigate(check.target)}
                  className="w-full flex items-center justify-between text-xs py-1 hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <span className="text-[#CBD5E1]">{check.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      check.ok ? 'text-[#10B981]' : 'text-[#F59E0B]'
                    }`}
                  >
                    {check.ok ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Pending</span>
                      </>
                    )}
                  </span>
                </button>
              ))}
            </div>

            {/* Active Devices */}
            <div className="space-y-2 pt-3 border-t border-white/[0.06]">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
                Signed-in Devices
              </p>
              {localSessions.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No active sessions.</p>
              ) : (
                localSessions.slice(0, 3).map((sess) => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between gap-2 text-xs py-1"
                  >
                    <div className="min-w-0">
                      <p className="text-[#CBD5E1] truncate">
                        {sess.device || 'Browser Session'}
                      </p>
                      <p className="text-[11px] text-[#6B7280] truncate">
                        {sess.current ? 'Current device' : sess.lastActive || sess.location}
                      </p>
                    </div>
                    {!sess.current && (
                      <button
                        type="button"
                        disabled={revokingId === sess.id}
                        onClick={() => handleRevokeSession(sess.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#EF4444] hover:text-[#F87171] transition-colors cursor-pointer shrink-0"
                        title="Revoke session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{revokingId === sess.id ? '...' : 'Revoke'}</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default MainDashboardPage;
