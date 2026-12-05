import React, { useState } from 'react';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export function AppLayout({
  activeNav,
  onSelectNav,
  breadcrumb,
  onRefreshAction,
  refreshing,
  children,
}) {
  const [isOpenMobile, setIsOpenMobile] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#11121F] text-[#F3F4F6]">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={onSelectNav}
        isOpenMobile={isOpenMobile}
        onCloseMobile={() => setIsOpenMobile(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb={breadcrumb}
          onOpenMobileMenu={() => setIsOpenMobile(true)}
          onRefreshAction={onRefreshAction}
          refreshing={refreshing}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}