import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Search,
  Upload,
  Settings,
  LogOut,
  User,
  ChevronRight,
  ChevronDown,
  X,
  Sun,
  Moon,
} from 'lucide-react';

const PAGE_META = {
  dashboard: { hub: 'Workspace', title: 'Dashboard' },
  files: { hub: 'My Files', title: 'All Files' },
  upload: { hub: 'My Files', title: 'Upload File' },
  'select-manual': { hub: 'My Files', title: 'Manual Selection' },
  'select-all': { hub: 'My Files', title: 'Bulk Actions' },
  'file-details': { hub: 'My Files', title: 'File Details' },
  'file-preview': { hub: 'My Files', title: 'File Preview' },
  'download-confirm': { hub: 'My Files', title: 'Download File' },
  'delete-confirm': { hub: 'My Files', title: 'Delete File' },
  'share-file': { hub: 'Shared', title: 'Share File' },
  'share-with-email': { hub: 'Shared', title: 'Share via Email' },
  'access-permissions': { hub: 'Shared', title: 'Permissions' },
  'shared-by-me': { hub: 'Shared', title: 'Shared by Me' },
  'shared-with-me': { hub: 'Shared', title: 'Shared with Me' },
  'access-history': { hub: 'Shared', title: 'Access History' },
  'revoke-access': { hub: 'Shared', title: 'Revoke Access' },
  'encryption-status': { hub: 'Security & Audit', title: 'Encryption Status' },
  decryption: { hub: 'Security & Audit', title: 'Decrypt File' },
  'passkey-verify': { hub: 'Security & Audit', title: 'Passkey Check' },
  'integrity-verify': { hub: 'Security & Audit', title: 'Integrity Verification' },
  'blockchain-history': { hub: 'Security & Audit', title: 'Verification Ledger' },
  'security-logs': { hub: 'Security & Audit', title: 'Security Logs' },
  'version-recovery': { hub: 'Security & Audit', title: 'Version Recovery' },
  'passkey-vault': { hub: 'Workspace', title: 'Passkey Vault' },
  profile: { hub: 'Account', title: 'Profile' },
  settings: { hub: 'Account', title: 'Settings' },
};

const QUICK_PAGES = Object.entries(PAGE_META).map(([id, meta]) => ({
  id,
  hub: meta.hub,
  title: meta.title,
}));

function getInitials(user) {
  const name = user?.fullName || user?.name || user?.email || 'U';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

export function Navbar({
  activePage,
  currentPage,
  onNavigate,
  user,
  onLogout,
  onToggleSidebar,
  onMenuClick,
  onOpenSidebar,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
}) {
  const page = activePage || currentPage || 'dashboard';
  const openMobileMenu =
    onToggleSidebar || onMenuClick || onOpenSidebar || onOpenMobileMenu || (() => {});
  const currentMeta = PAGE_META[page] || { hub: 'Workspace', title: 'Dashboard' };

  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cryptovault-theme') || 'dark';
    }
    return 'dark';
  });

  const [localQuery, setLocalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const searchBoxRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('cryptovault-theme', theme);
  }, [theme]);

  const queryValue = searchQuery !== undefined ? searchQuery : localQuery;

  const updateQuery = (val) => {
    setLocalQuery(val);
    onSearchChange?.(val);
  };

  const filteredPages = useMemo(() => {
    const q = queryValue.trim().toLowerCase();
    if (!q) return [];
    return QUICK_PAGES.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.hub.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [queryValue]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleQuickJump = (targetId) => {
    onNavigate?.(targetId);
    updateQuery('');
    setSearchFocused(false);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && filteredPages.length > 0) {
      e.preventDefault();
      handleQuickJump(filteredPages[0].id);
    } else if (e.key === 'Escape') {
      setSearchFocused(false);
    }
  };

  const displayName = user?.fullName || user?.name || 'Vault User';

  return (
    <header className="sticky top-0 z-30 h-[68px] px-4 sm:px-6 bg-[#0E1117]/90 backdrop-blur-md border-b border-white/[0.08] flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={openMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-[10px] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06] border border-white/[0.08] cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 text-sm min-w-0 truncate">
          <span className="hidden sm:inline text-[#6B7280] font-medium">
            {currentMeta.hub}
          </span>
          <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-[#4B5563] shrink-0" />
          <span className="text-[#F3F4F6] font-semibold truncate">
            {currentMeta.title}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <div ref={searchBoxRef} className="relative hidden md:block w-64 lg:w-72">
          <div className="relative flex items-center">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cryptovault-quick-search"
              name="cryptovault-quick-search"
              type="search"
              value={queryValue}
              readOnly={!searchFocused}
              autoComplete="off"
              spellCheck={false}
              placeholder="Jump to page..."
              onFocus={(e) => {
                setSearchFocused(true);
                e.target.removeAttribute('readonly');
              }}
              onChange={(e) => updateQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-[#131720] text-sm text-[#F3F4F6] placeholder-[#6B7280] border border-white/[0.08] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25 transition-colors"
            />
            {queryValue && (
              <button
                type="button"
                onClick={() => updateQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 text-[#6B7280] hover:text-[#F3F4F6] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchFocused && filteredPages.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 py-1.5 rounded-[12px] bg-[#131720] border border-white/[0.10] shadow-xl z-50">
              {filteredPages.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleQuickJump(item.id)}
                  className="w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 hover:bg-white/[0.05] cursor-pointer"
                >
                  <span className="text-xs font-medium text-[#F3F4F6] truncate">
                    {item.title}
                  </span>
                  <span className="text-[11px] text-[#6B7280] shrink-0">
                    {item.hub}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Upload Button */}
        <button
          type="button"
          onClick={() => onNavigate?.('upload')}
          className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload</span>
        </button>

        {/* Dark / Light Mode Toggle */}
        <button
          type="button"
          onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-[10px] border border-white/[0.08] bg-transparent text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.04] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        {/* Settings Shortcut */}
        <button
          type="button"
          onClick={() => onNavigate?.('settings')}
          title="Settings"
          aria-label="Settings"
          className={`p-2 rounded-[10px] border transition-colors cursor-pointer ${
            page === 'settings'
              ? 'bg-[#131720] text-[#F3F4F6] border-white/[0.15]'
              : 'bg-transparent text-[#9CA3AF] border-white/[0.08] hover:text-[#F3F4F6] hover:bg-white/[0.04]'
          }`}
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* User Dropdown */}
        <div ref={userMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-[10px] bg-[#131720] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer"
          >
            <span className="w-6 h-6 rounded-md bg-[#2563EB]/20 text-[#60A5FA] text-[11px] font-semibold flex items-center justify-center">
              {getInitials(user)}
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#F3F4F6] max-w-[110px] truncate">
              {displayName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 py-1.5 rounded-[12px] bg-[#131720] border border-white/[0.10] shadow-xl z-50">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate?.('profile');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#F3F4F6] hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#9CA3AF]" />
                <span>Profile</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate?.('settings');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#F3F4F6] hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#9CA3AF]" />
                <span>Settings</span>
              </button>
              {onLogout && (
                <>
                  <div className="my-1 border-t border-white/[0.08]" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;