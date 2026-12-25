import React from 'react';
import {
  LayoutDashboard,
  Folder,
  Share2,
  ShieldCheck,
  User,
  LogOut,
  Lock,
  KeyRound,
  X,
} from 'lucide-react';

export const FILE_NAV_ITEMS = [
  { id: 'files', label: 'My Files' },
  { id: 'upload', label: 'Upload File' },
  { id: 'select-manual', label: 'Select Files' },
  { id: 'select-all', label: 'Batch Protection' },
];

export const SHARING_ITEMS = [
  { id: 'share-file', label: 'Share File' },
  { id: 'share-with-email', label: 'Share via Email' },
  { id: 'access-permissions', label: 'Permissions' },
  { id: 'shared-by-me', label: 'Shared by Me' },
  { id: 'shared-with-me', label: 'Shared with Me' },
  { id: 'access-history', label: 'Access History' },
  { id: 'revoke-access', label: 'Revoke Access' },
];

export const SECURITY_ITEMS = [
  { id: 'encryption-status', label: 'Encryption Status' },
  { id: 'decryption', label: 'Decrypt File' },
  { id: 'integrity-verify', label: 'Integrity Check' },
  { id: 'blockchain-history', label: 'Verification Ledger' },
  { id: 'security-logs', label: 'Security Logs' },
  { id: 'version-recovery', label: 'Version Recovery' },
];

const NAV_HUBS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    matches: ['dashboard'],
  },
  {
    id: 'files',
    label: 'My Files',
    icon: Folder,
    matches: [
      ...FILE_NAV_ITEMS.map((i) => i.id),
      'file-details',
      'file-preview',
      'download-confirm',
      'delete-confirm',
    ],
  },
  {
    id: 'share-file',
    label: 'Shared',
    icon: Share2,
    matches: SHARING_ITEMS.map((i) => i.id),
  },
  {
    id: 'encryption-status',
    label: 'Security & Audit',
    icon: ShieldCheck,
    matches: SECURITY_ITEMS.map((i) => i.id),
  },
  {
    id: 'passkey-vault',
    label: 'Passkey Vault',
    icon: KeyRound,
    matches: ['passkey-vault'],
  },
  {
    id: 'profile',
    label: 'Account',
    icon: User,
    matches: ['profile', 'settings'],
  },
];

function getInitials(user) {
  const name = user?.fullName || user?.name || user?.email || 'U';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

export function Sidebar({
  activePage,
  currentPage,
  onNavigate,
  user,
  onSignOut,
  onLogout,
  isOpen = false,
  mobileOpen = false,
  onClose,
  onCloseMobile,
}) {
  const page = activePage || currentPage || 'dashboard';
  const drawerOpen = Boolean(isOpen || mobileOpen);
  const closeDrawer = onClose || onCloseMobile || (() => {});
  const handleSignOut = onSignOut || onLogout;

  const handleNav = (targetId) => {
    onNavigate?.(targetId);
    closeDrawer();
  };

  const displayName = user?.fullName || user?.name || 'Vault User';
  const displayEmail = user?.email || '';
  const displayRole = user?.role === 'Admin' ? 'Admin' : 'User';

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[260px] bg-[#0E1117] border-r border-white/[0.08] select-none">
      {/* Brand Header */}
      <div className="h-[68px] px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer group focus:outline-none"
        >
          <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shrink-0">
            <Lock className="w-4 h-4" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-[#F3F4F6] group-hover:text-white">
            CryptoVault
          </span>
        </button>

        <button
          type="button"
          onClick={closeDrawer}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Hub Navigation */}
      <nav className="flex-1 px-3 pt-4 pb-2 space-y-1 overflow-y-auto" aria-label="Main navigation">
        <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#6B7280]">
          Workspace
        </p>

        {NAV_HUBS.map((hub) => {
          const Icon = hub.icon;
          const isActive = hub.matches.includes(page);

          return (
            <button
              key={hub.id}
              type="button"
              onClick={() => handleNav(hub.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors cursor-pointer border ${
                isActive
                  ? 'bg-[#131720] text-[#F3F4F6] border-white/[0.10]'
                  : 'bg-transparent text-[#9CA3AF] border-transparent hover:text-[#F3F4F6] hover:bg-white/[0.04]'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#3B82F6]' : 'text-[#6B7280]'
                }`}
              />
              <span className="truncate">{hub.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-white/[0.08] shrink-0 space-y-2">
        <div className="flex items-center gap-3 p-2.5 rounded-[10px] bg-[#131720] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleNav('profile')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-[#2563EB]/15 border border-[#2563EB]/30 text-[#60A5FA] text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-medium text-[#F3F4F6] truncate">
                  {displayName}
                </p>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#9CA3AF] shrink-0">
                  {displayRole}
                </span>
              </div>
              {displayEmail && (
                <p className="text-[11px] text-[#6B7280] truncate">
                  {displayEmail}
                </p>
              )}
            </div>
          </button>

        </div>

        {handleSignOut && (
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full h-9 px-3 rounded-[10px] border border-white/[0.08] bg-transparent text-[#CBD5E1] hover:text-[#EF4444] hover:bg-[#EF4444]/10 hover:border-[#EF4444]/25 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

export default Sidebar;