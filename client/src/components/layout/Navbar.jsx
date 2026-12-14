import React from 'react';
import { Menu, Search, UserCircle, X } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { NAV_ITEMS, PRIMARY_SIDEBAR_ITEMS } from './Sidebar.jsx';

const EXTRA_TITLES = {
  'file-details': 'File Details',
  'file-preview': 'File Preview',
  'download-confirm': 'Download Confirmation',
  'delete-confirm': 'Delete Confirmation',
};

export function Navbar({
  activePage,
  user,
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  onNavigate,
}) {
  const currentHub = PRIMARY_SIDEBAR_ITEMS.find((hub) =>
    hub.matchPages.includes(activePage)
  );
  const currentItem = NAV_ITEMS.find((item) => item.id === activePage);
  const pageTitle =
    currentItem?.label || EXTRA_TITLES[activePage] || 'Dashboard';

  return (
    <header className="h-[64px] sticky top-0 z-20 glass-surface border-b border-[rgba(168,85,247,0.18)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden w-9 h-9 rounded-[10px] bg-[#24243B] border border-[rgba(168,85,247,0.25)] flex items-center justify-center text-[#F3F4F6] hover:border-[#A855F7] transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-[#A1A1B8] hidden sm:inline whitespace-nowrap">
            {currentHub?.label || 'CryptoVault'}
          </span>
          {currentHub?.label !== pageTitle && (
            <>
              <span className="text-[#767693] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#F3F4F6] truncate">
                {pageTitle}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="relative hidden md:flex items-center w-64">
          <Search
            className="w-4 h-4 text-[#A1A1B8] absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            name="cv_activity_filter"
            autoComplete="off"
            data-lpignore="true"
            data-form-type="other"
            readOnly
            onFocus={(e) => e.target.removeAttribute('readonly')}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search activity..."
            aria-label="Search account activity"
            className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-[#11121F]/90 text-xs text-[#F3F4F6] placeholder-[#A1A1B8]/60 border border-[rgba(168,85,247,0.22)] focus:outline-none focus:ring-2 focus:ring-[#A855F7]/40 focus:border-[#A855F7] transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 text-[#A1A1B8] hover:text-[#F3F4F6] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => onNavigate('profile')}
          icon={<UserCircle className="w-4 h-4 text-[#06B6D4]" />}
        >
          <span className="hidden sm:inline">{user.fullName.split(' ')[0]}</span>
          <span className="sm:hidden">Profile</span>
        </Button>
      </div>
    </header>
  );
}