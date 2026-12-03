import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Fingerprint,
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

const WEEKLY_SERIES = [
  { day: 'Mon', logins: 4, checks: 9 },
  { day: 'Tue', logins: 7, checks: 13 },
  { day: 'Wed', logins: 5, checks: 10 },
  { day: 'Thu', logins: 9, checks: 16 },
  { day: 'Fri', logins: 8, checks: 14 },
  { day: 'Sat', logins: 4, checks: 7 },
  { day: 'Sun', logins: 6, checks: 12 },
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
  const [hoveredDay, setHoveredDay] = useState(null);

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
    { label: 'Active Session Guard', ok: sessions.length > 0, target: 'profile' },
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

  // Interactive SVG Dual-Curve Chart Coordinates
  const chartW = 620;
  const chartH = 190;
  const padX = 28;
  const padY = 20;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;
  const maxVal = 18;

  const getX = (i) => padX + (i / (WEEKLY_SERIES.length - 1)) * innerW;
  const getY = (val) => padY + innerH - (val / maxVal) * innerH;

  const checksPolyline = WEEKLY_SERIES.map((d, i) => `${getX(i)},${getY(d.checks)}`).join(' ');
  const loginsPolyline = WEEKLY_SERIES.map((d, i) => `${getX(i)},${getY(d.logins)}`).join(' ');
  const checksArea = `M ${getX(0)},${padY + innerH} L ${WEEKLY_SERIES.map(
    (d, i) => `${getX(i)},${getY(d.checks)}`
  ).join(' L ')} L ${getX(WEEKLY_SERIES.length - 1)},${padY + innerH} Z`;

  const activeDayData = hoveredDay !== null ? WEEKLY_SERIES[hoveredDay] : null;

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
        description="Monitor your cryptographic identity posture, active device sessions, and authentication audit stream."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => onNavigate('profile')}
              icon={<UserCircle className="w-4 h-4 text-[#06B6D4]" />}
            >
              User Profile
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
                  Manage in Settings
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
                  In-memory Bearer tokens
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

      {/* Interactive Dual-Curve Telemetry Chart + Quick Workspace Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          title="Authentication & Token Verification Telemetry"
          subtitle="Interactive 7-day trend comparing workspace logins against token checks."
          headerAction={
            <div className="text-xs tabular-data text-[#F3F4F6]">
              {activeDayData ? (
                <span>
                  <span className="text-[#A1A1B8]">{activeDayData.day}</span>
                  <span className="mx-1.5 text-[#767693]">·</span>
                  <span className="text-[#A855F7]">{activeDayData.logins} logins</span>
                  <span className="mx-1.5 text-[#767693]">·</span>
                  <span className="text-[#06B6D4]">{activeDayData.checks} checks</span>
                </span>
              ) : (
                <span className="text-[#A1A1B8]">Hover points to inspect</span>
              )}
            </div>
          }
        >
          <div className="flex items-center gap-5 text-xs text-[#A1A1B8] mb-3">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#06B6D4] rounded-full" />
              <span>Token Verifications</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#D946EF] rounded-full" />
              <span>Workspace Logins</span>
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Weekly authentication and token verification trend"
          >
            <defs>
              <linearGradient id="cvDashArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 0.33, 0.66, 1].map((r, idx) => {
              const y = padY + innerH * r;
              return (
                <line
                  key={idx}
                  x1={padX}
                  y1={y}
                  x2={chartW - padX}
                  y2={y}
                  stroke="rgba(168, 85, 247, 0.14)"
                  strokeDasharray="3 4"
                />
              );
            })}

            <path d={checksArea} fill="url(#cvDashArea)" />
            <polyline
              fill="none"
              stroke="#06B6D4"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={checksPolyline}
            />
            <polyline
              fill="none"
              stroke="#D946EF"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={loginsPolyline}
            />

            {WEEKLY_SERIES.map((d, i) => {
              const cx = getX(i);
              const cyChecks = getY(d.checks);
              const cyLogins = getY(d.logins);
              const isHover = hoveredDay === i;

              return (
                <g key={d.day}>
                  {isHover && (
                    <line
                      x1={cx}
                      y1={padY}
                      x2={cx}
                      y2={padY + innerH}
                      stroke="rgba(168, 85, 247, 0.45)"
                      strokeWidth="1"
                    />
                  )}
                  <text
                    x={cx}
                    y={chartH - 3}
                    textAnchor="middle"
                    fill={isHover ? '#F3F4F6' : '#A1A1B8'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {d.day}
                  </text>
                  <circle
                    cx={cx}
                    cy={cyChecks}
                    r={isHover ? 5 : 3.2}
                    fill="#11121F"
                    stroke="#06B6D4"
                    strokeWidth="2"
                  />
                  <circle
                    cx={cx}
                    cy={cyLogins}
                    r={isHover ? 5 : 3.2}
                    fill="#11121F"
                    stroke="#D946EF"
                    strokeWidth="2"
                  />
                  <rect
                    x={cx - innerW / WEEKLY_SERIES.length / 2}
                    y={padY}
                    width={innerW / WEEKLY_SERIES.length}
                    height={innerH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredDay(i)}
                    onMouseLeave={() => setHoveredDay(null)}
                  />
                </g>
              );
            })}
          </svg>
        </Card>

        <Card
          title="Identity Quick Actions"
          subtitle="Direct controls for your Member 1 account workspace."
        >
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] hover:border-[#06B6D4]/55 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Fingerprint className="w-4 h-4 text-[#06B6D4] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Update Profile Identity
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 truncate">
                    Edit display name, handle & bio
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#06B6D4] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] hover:border-[#A855F7]/65 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <KeyRound className="w-4 h-4 text-[#A855F7] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Rotate Account Password
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 truncate">
                    Update PBKDF2-SHA256 secret
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#A855F7] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full p-3.5 rounded-[12px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] hover:border-[#D946EF]/65 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <MonitorCheck className="w-4 h-4 text-[#D946EF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F3F4F6] truncate">
                    Audit Active Sessions
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 truncate">
                    {sessions.length} trusted session(s) online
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
