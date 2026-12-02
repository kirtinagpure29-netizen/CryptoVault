import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HardDrive,
  KeyRound,
  MonitorCheck,
  Settings,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  LoadingState,
  PageHeader,
  Table,
} from '../../components/ui/index.js';

const AUTH_BAR_DATA = [
  { day: 'Mon', logins: 4, checks: 9 },
  { day: 'Tue', logins: 6, checks: 12 },
  { day: 'Wed', logins: 5, checks: 10 },
  { day: 'Thu', logins: 8, checks: 15 },
  { day: 'Fri', logins: 7, checks: 14 },
  { day: 'Sat', logins: 3, checks: 6 },
  { day: 'Sun', logins: 5, checks: 11 },
];

export function MainDashboardPage({
  user,
  sessions,
  activities,
  searchQuery,
  isLoading,
  onNavigate,
}) {
  const [categoryFilter, setCategoryFilter] = useState('All');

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
    { label: 'Email Verified', ok: user.emailVerified },
    { label: 'Two-Factor Auth', ok: user.twoFactorEnabled },
    { label: 'PBKDF2-SHA256 Hash', ok: true },
    { label: 'Active Session Guard', ok: sessions.length > 0 },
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
    <div className="space-y-6">
      <PageHeader
        kicker="CryptoVault Command Center"
        title={`Welcome back, ${user.fullName.split(' ')[0]}`}
        description="Manage your verified account identity, session hygiene, and security preferences."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => onNavigate('profile')}
              icon={<UserCircle className="w-4 h-4 text-[#06B6D4]" />}
            >
              Edit Profile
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

      {/* Identity & Security Posture Hero Card */}
      <Card padding="lg" active>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-[14px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[2px] shadow-[0_0_22px_-4px_rgba(168,85,247,0.5)] shrink-0">
              <div className="w-full h-full rounded-[12px] bg-[#11121F] flex items-center justify-center text-base font-bold text-[#F3F4F6]">
                {initials}
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#F3F4F6] truncate">
                  {user.fullName}
                </h2>
                <span className="text-xs font-medium text-[#06B6D4]">
                  · {user.role}
                </span>
              </div>
              <p className="text-xs text-[#A1A1B8] mt-1 truncate">
                {user.email} · @{user.handle} · {user.department}
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-3">
                {protectionChecks.map((check) => (
                  <span
                    key={check.label}
                    className={`inline-flex items-center gap-1.5 text-xs ${
                      check.ok ? 'text-[#06B6D4]' : 'text-[#D946EF]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{check.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Security Readiness Ring */}
          <div className="flex items-center gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[rgba(168,85,247,0.18)] lg:pl-7 shrink-0">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <defs>
                  <linearGradient id="postureGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#A855F7" />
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
                  stroke="url(#postureGrad)"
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
                Account Readiness
              </p>
              <p className="text-sm font-semibold text-[#F3F4F6] mt-0.5">
                {passedChecks} of {protectionChecks.length} checks active
              </p>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#A855F7] hover:text-[#D946EF] mt-1.5 transition-colors cursor-pointer"
              >
                <span>Configure security</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* 4-Column Metric Strip */}
      {isLoading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <Card padding="md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1B8]">
                  Email Status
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

          <Card padding="md" onClick={() => onNavigate('settings')}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1B8]">
                  Two-Factor Auth
                </p>
                <p className="text-2xl font-bold text-[#F3F4F6] mt-2">
                  {user.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                </p>
                <p className="text-xs text-[#A855F7] mt-2">
                  Click to manage 2FA
                </p>
              </div>
              <div className="w-10 h-10 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.28)] flex items-center justify-center text-[#A855F7] shrink-0">
                <KeyRound className="w-5 h-5" />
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
                  {sessions.length}
                </p>
                <p className="text-xs text-[#A1A1B8] mt-2">
                  Bearer tokens in memory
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
                  SHA-256 · 100k rounds
                </p>
              </div>
              <div className="w-10 h-10 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.28)] flex items-center justify-center text-[#D946EF] shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Weekly Auth Activity Chart + Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          title="Weekly Authentication Activity"
          subtitle="Sign-in frequency and session verification checks across the last 7 days."
        >
          <div className="flex items-center gap-5 text-xs text-[#A1A1B8] mb-5">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#A855F7]" />
              <span>Workspace Logins</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#06B6D4]" />
              <span>Token Verifications</span>
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4 border-b border-[rgba(168,85,247,0.16)] pb-3">
            {AUTH_BAR_DATA.map((d) => {
              const loginHeight = Math.round((d.logins / 16) * 100);
              const checkHeight = Math.round((d.checks / 16) * 100);
              return (
                <div
                  key={d.day}
                  className="flex flex-col items-center justify-end h-full gap-2"
                >
                  <div className="w-full flex items-end justify-center gap-1.5 h-full">
                    <div
                      className="w-3 sm:w-4 rounded-t-[6px] bg-gradient-to-t from-[#A855F7]/70 to-[#D946EF]"
                      style={{ height: `${loginHeight}%` }}
                      title={`${d.day}: ${d.logins} logins`}
                    />
                    <div
                      className="w-3 sm:w-4 rounded-t-[6px] bg-[#06B6D4]/85"
                      style={{ height: `${checkHeight}%` }}
                      title={`${d.day}: ${d.checks} checks`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-7 gap-3 pt-2 text-center">
            {AUTH_BAR_DATA.map((d) => (
              <span key={d.day} className="text-xs text-[#A1A1B8] tabular-data">
                {d.day}
              </span>
            ))}
          </div>
        </Card>

        <Card
          title="Quick Account Actions"
          subtitle="Direct shortcuts for Member 1 identity controls."
        >
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] hover:border-[rgba(168,85,247,0.48)] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Update Profile Details
                </p>
                <p className="text-xs text-[#A1A1B8] mt-0.5">
                  Change name, handle, or bio
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#06B6D4] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] hover:border-[rgba(168,85,247,0.48)] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Rotate Account Password
                </p>
                <p className="text-xs text-[#A1A1B8] mt-0.5">
                  Update PBKDF2-SHA256 credentials
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A855F7] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.20)] hover:border-[rgba(168,85,247,0.48)] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Inspect Device Sessions
                </p>
                <p className="text-xs text-[#A1A1B8] mt-0.5">
                  {sessions.length} active browser session(s)
                </p>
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
