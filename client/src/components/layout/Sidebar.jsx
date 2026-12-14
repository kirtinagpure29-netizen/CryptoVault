import React from 'react';
import {
  LayoutDashboard,
  FolderOpen,
  Share2,
  ShieldCheck,
  UserCircle,
  Shield,
  LogOut,
  X,
} from 'lucide-react';

export const WORKSPACE_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'profile', label: 'User Profile' },
  { id: 'settings', label: 'Security Settings' },
];

export const FILE_NAV_ITEMS = [
  { id: 'files', label: 'My Files' },
  { id: 'upload', label: 'Upload File' },
  { id: 'select-manual', label: 'Select Files' },
  { id: 'select-all', label: 'Bulk Protection' },
];

export const SHARING_ITEMS = [
  { id: 'share-file', label: 'Share File' },
  { id: 'share-with-email', label: 'Share via Email' },
  { id: 'shared-with-me', label: 'Shared With Me' },
  { id: 'shared-by-me', label: 'Shared By Me' },
  { id: 'access-permissions', label: 'Permissions' },
  { id: 'access-history', label: 'Access History' },
  { id: 'revoke-access', label: 'Revoke Access' },
];

export const SECURITY_ITEMS = [
  { id: 'encryption-status', label: 'Encryption Status' },
  { id: 'decryption', label: 'Decrypt File' },
  { id: 'passkey-verify', label: 'Passkey Verify' },
  { id: 'integrity-verify', label: 'Integrity Check' },
  { id: 'blockchain-history', label: 'Blockchain Ledger' },
  { id: 'security-logs', label: 'Security Logs' },
  { id: 'version-recovery', label: 'Version Recovery' },
];

export const NAV_ITEMS = [
  ...WORKSPACE_ITEMS,
  ...FILE_NAV_ITEMS,
  ...SHARING_ITEMS,
  ...SECURITY_ITEMS,
];

export const PRIMARY_SIDEBAR_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-4 h-4" />,
    matchPages: ['dashboard'],
  },
  {
    id: 'files',
    label: 'My Files',
    icon: <FolderOpen className="w-4 h-4" />,
    matchPages: [
      'files',
      'upload',
      'select-manual',
      'select-all',
      'file-details',
      'file-preview',
      'download-confirm',
      'delete-confirm',
    ],
  },
  {
    id: 'share-file',
    label: 'Shared',
    icon: <Share2 className="w-4 h-4" />,
    matchPages: [
      'share-file',
      'share-with-email',
      'shared-with-me',
      'shared-by-me',
      'access-permissions',
      'access-history',
      'revoke-access',
    ],
  },
  {
    id: 'encryption-status',
    label: 'Security & Audit',
    icon: <ShieldCheck className="w-4 h-4" />,
    matchPages: [
      'encryption-status',
      'decryption',
      'passkey-verify',
      'integrity-verify',
      'blockchain-history',
      'security-logs',
      'version-recovery',
    ],
  },
  {
    id: 'profile',
    label: 'Account',
    icon: <UserCircle className="w-4 h-4" />,
    matchPages: ['profile', 'settings'],
  },
];

export function Sidebar({
  activePage,
  user,
  onNavigate,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) {
  const initials = (user?.fullName || 'CV')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSelect = (page) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1B1C2E] border-r border-[rgba(168,85,247,0.18)] w-[248px]">
      <div className="h-[64px] px-5 flex items-center justify-between border-b border-[rgba(168,85,247,0.15)] shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded-[8px]"
        >
          <div className="w-8 h-8 rounded-[9px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[1px] shrink-0">
            <div className="w-full h-full rounded-[8px] bg-[#11121F] flex items-center justify-center">
              <Shield className="w-4 h-4 text-[#A855F7]" />
            </div>
          </div>
          <span className="text-base font-bold tracking-tight text-[#F3F4F6] whitespace-nowrap">
            CryptoVault
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden w-8 h-8 rounded-[8px] flex items-center justify-center text-[#A1A1B8] hover:text-[#F3F4F6] hover:bg-[#24243B] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto px-3.5 py-5"
        aria-label="Primary navigation"
      >
        <p className="px-3 mb-2.5 text-[11px] uppercase tracking-wider font-semibold text-[#767693]">
          Menu
        </p>
        <ul className="space-y-1.5">
          {PRIMARY_SIDEBAR_ITEMS.map((item) => {
            const isActive = item.matchPages.includes(activePage);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] ${
                    isActive
                      ? 'bg-[#24243B] text-[#F3F4F6] font-semibold border border-[rgba(168,85,247,0.40)]'
                      : 'text-[#A1A1B8] font-medium border border-transparent hover:text-[#F3F4F6] hover:bg-[#24243B]/55'
                  }`}
                >
                  <span className={isActive ? 'text-[#06B6D4]' : 'text-[#A855F7]/80'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-[rgba(168,85,247,0.15)] bg-[#11121F]/40 space-y-3">
        <button
          type="button"
          onClick={() => handleSelect('profile')}
          className="w-full flex items-center gap-3 text-left rounded-[10px] p-1.5 -m-1.5 hover:bg-[#24243B]/60 transition-colors cursor-pointer"
        >
          <div className="w-9 h-9 rounded-[10px] bg-[#24243B] border border-[rgba(6,182,212,0.3)] flex items-center justify-center text-xs font-semibold text-[#06B6D4] shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#F3F4F6] truncate">{user.fullName}</p>
            <p className="text-xs text-[#A1A1B8] truncate">{user.role}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-[#A1A1B8] hover:text-[#D946EF] hover:bg-[#24243B]/60 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#11121F]/80 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}