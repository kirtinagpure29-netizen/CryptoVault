import React from 'react';
import {
  LayoutDashboard,
  UserCircle,
  Settings,
  Shield,
  LogOut,
  X,
  Lock,
  Unlock,
  KeyRound,
  ShieldCheck,
  Database,
  Activity,
  History,
  UploadCloud,
  FolderOpen,
  ListChecks,
  CheckSquare,
  Share2,
  Mail,
  UserCheck,
  Send,
  Inbox,
  Clock,
  Ban,
} from 'lucide-react';

export const WORKSPACE_ITEMS = [
  {
    id: 'dashboard',
    label: 'Main Dashboard',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    id: 'profile',
    label: 'User Profile',
    icon: <UserCircle className="w-4 h-4" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <Settings className="w-4 h-4" />,
  },
];

export const FILE_NAV_ITEMS = [
  {
    id: 'upload',
    label: 'File Upload',
    icon: <UploadCloud className="w-4 h-4" />,
  },
  {
    id: 'select-manual',
    label: 'Select Manually',
    icon: <ListChecks className="w-4 h-4" />,
  },
  {
    id: 'select-all',
    label: 'Select All Files',
    icon: <CheckSquare className="w-4 h-4" />,
  },
  {
    id: 'files',
    label: 'My Files',
    icon: <FolderOpen className="w-4 h-4" />,
    matchPages: ['files', 'file-details', 'file-preview', 'download-confirm', 'delete-confirm'],
  },
];

export const SHARING_ITEMS = [
  {
    id: 'share-file',
    label: 'Share File',
    icon: <Share2 className="w-4 h-4" />,
  },
  {
    id: 'share-with-email',
    label: 'Share with Email',
    icon: <Mail className="w-4 h-4" />,
  },
  {
    id: 'access-permissions',
    label: 'Access Permissions',
    icon: <UserCheck className="w-4 h-4" />,
  },
  {
    id: 'shared-by-me',
    label: 'Shared By Me',
    icon: <Send className="w-4 h-4" />,
  },
  {
    id: 'shared-with-me',
    label: 'Shared With Me',
    icon: <Inbox className="w-4 h-4" />,
  },
  {
    id: 'access-history',
    label: 'Access History',
    icon: <Clock className="w-4 h-4" />,
  },
  {
    id: 'revoke-access',
    label: 'Revoke Access',
    icon: <Ban className="w-4 h-4" />,
  },
];

export const SECURITY_ITEMS = [
  {
    id: 'encryption-status',
    label: 'Encryption Status',
    icon: <Lock className="w-4 h-4" />,
  },
  {
    id: 'decryption',
    label: 'File Decryption',
    icon: <Unlock className="w-4 h-4" />,
  },
  {
    id: 'passkey-verify',
    label: 'Passkey Verify',
    icon: <KeyRound className="w-4 h-4" />,
  },
  {
    id: 'integrity-verify',
    label: 'Integrity Check',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
  {
    id: 'blockchain-history',
    label: 'Blockchain History',
    icon: <Database className="w-4 h-4" />,
  },
  {
    id: 'security-logs',
    label: 'Security Logs',
    icon: <Activity className="w-4 h-4" />,
  },
  {
    id: 'version-recovery',
    label: 'Version Recovery',
    icon: <History className="w-4 h-4" />,
  },
];

export const NAV_ITEMS = [
  ...WORKSPACE_ITEMS,
  ...FILE_NAV_ITEMS,
  ...SHARING_ITEMS,
  ...SECURITY_ITEMS,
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

  const renderNavSection = (title, items) => (
    <div>
      <p className="px-3 mb-2 text-[11px] uppercase tracking-wider font-semibold text-[#767693]">
        {title}
      </p>
      <ul className="space-y-1">
        {items.map((item) => {
          const isActive = item.matchPages
            ? item.matchPages.includes(activePage)
            : activePage === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-[10px] text-sm transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] ${
                  isActive
                    ? 'bg-[#24243B] text-[#F3F4F6] font-semibold border border-[rgba(168,85,247,0.45)] shadow-[0_0_18px_-6px_rgba(168,85,247,0.45)]'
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
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1B1C2E] border-r border-[rgba(168,85,247,0.20)] w-[260px]">
      <div className="h-[68px] px-5 flex items-center justify-between border-b border-[rgba(168,85,247,0.18)] shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded-[8px]"
        >
          <div className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[1px] shadow-[0_0_16px_-4px_rgba(168,85,247,0.5)] shrink-0">
            <div className="w-full h-full rounded-[9px] bg-[#11121F] flex items-center justify-center">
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
        className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5"
        aria-label="Workspace navigation"
      >
        {renderNavSection('Workspace', WORKSPACE_ITEMS)}
        <div className="border-t border-[rgba(168,85,247,0.14)] pt-4">
          {renderNavSection('File Management', FILE_NAV_ITEMS)}
        </div>
        <div className="border-t border-[rgba(168,85,247,0.14)] pt-4">
          {renderNavSection('Secure File Sharing', SHARING_ITEMS)}
        </div>
        <div className="border-t border-[rgba(168,85,247,0.14)] pt-4">
          {renderNavSection('Security & Blockchain', SECURITY_ITEMS)}
        </div>
      </nav>

      <div className="p-4 border-t border-[rgba(168,85,247,0.18)] bg-[#11121F]/40 space-y-3">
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