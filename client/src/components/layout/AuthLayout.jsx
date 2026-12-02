import React from 'react';
import { KeyRound, Lock, Shield, ShieldCheck } from 'lucide-react';
import { Card } from '../ui/Card.jsx';

const SECURITY_PILLARS = [
  {
    icon: <Lock className="w-4 h-4 text-[#06B6D4]" />,
    title: 'PBKDF2-SHA256 Identity',
    detail: '100,000-iteration salted credential derivation with constant-time verification.',
  },
  {
    icon: <KeyRound className="w-4 h-4 text-[#A855F7]" />,
    title: 'Cryptographic Session Guard',
    detail: 'Server-verified Bearer tokens paired with SHA-256 OTP email verification.',
  },
  {
    icon: <ShieldCheck className="w-4 h-4 text-[#D946EF]" />,
    title: 'Zero-Trust Access Ready',
    detail: 'Unified authentication layer designed for encrypted cloud storage and sharing.',
  },
];

export function AuthLayout({
  title,
  subtitle,
  activeTab,
  onNavigateAuth,
  onBackHome,
  children,
  footer,
}) {
  return (
    <div className="min-h-screen app-canvas-bg text-[#F3F4F6] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-[18px] overflow-hidden border border-[rgba(168,85,247,0.28)] bg-[#1B1C2E]/85 shadow-[0_24px_60px_-15px_rgba(6,7,15,0.85),0_0_40px_-12px_rgba(168,85,247,0.22)]">
        {/* Left Futuristic Brand & Architecture Panel */}
        <div className="lg:col-span-5 relative p-7 sm:p-9 flex flex-col justify-between bg-[#11121F] border-b lg:border-b-0 lg:border-r border-[rgba(168,85,247,0.20)] overflow-hidden">
          {/* Subtle Architectural Grid Overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(168,85,247,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(6,182,212,0.12) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[1px] shadow-[0_0_20px_-4px_rgba(168,85,247,0.55)]">
                  <div className="w-full h-full rounded-[11px] bg-[#11121F] flex items-center justify-center">
                    <Shield className="w-5 h-5 text-[#A855F7]" />
                  </div>
                </div>
                <span className="text-lg font-bold tracking-tight text-[#F3F4F6]">
                  CryptoVault
                </span>
              </div>
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="text-xs font-medium text-[#A1A1B8] hover:text-[#06B6D4] transition-colors cursor-pointer"
                >
                  Home
                </button>
              )}
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight leading-snug text-balance">
                Encrypted storage starts with verified identity.
              </h2>
              <p className="text-sm text-[#A1A1B8] mt-3 leading-relaxed">
                Access your workspace, audit active device sessions, and manage cryptographic security policies from one command console.
              </p>
            </div>
          </div>

          {/* Security Pillars */}
          <div className="relative z-10 mt-8 pt-6 border-t border-[rgba(168,85,247,0.18)] space-y-4">
            {SECURITY_PILLARS.map((pillar) => (
              <div key={pillar.title} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-[9px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] flex items-center justify-center shrink-0 mt-0.5">
                  {pillar.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F3F4F6]">
                    {pillar.title}
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5 leading-relaxed">
                    {pillar.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Interactive Auth Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-[#1B1C2E]/60">
          <div className="w-full max-w-md mx-auto">
            {onNavigateAuth && (activeTab === 'login' || activeTab === 'register') && (
              <div
                className="grid grid-cols-2 gap-1.5 p-1 mb-6 rounded-[12px] bg-[#11121F] border border-[rgba(168,85,247,0.22)]"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'login'}
                  onClick={() => onNavigateAuth('login')}
                  className={`py-2 px-3 rounded-[9px] text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'login'
                      ? 'bg-[#24243B] text-[#F3F4F6] border border-[rgba(168,85,247,0.45)] shadow-[0_0_16px_-4px_rgba(168,85,247,0.45)]'
                      : 'text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'register'}
                  onClick={() => onNavigateAuth('register')}
                  className={`py-2 px-3 rounded-[9px] text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'register'
                      ? 'bg-[#24243B] text-[#F3F4F6] border border-[rgba(168,85,247,0.45)] shadow-[0_0_16px_-4px_rgba(168,85,247,0.45)]'
                      : 'text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            <Card padding="lg" active>
              <div className="mb-6">
                <h1 className="text-xl font-bold text-[#F3F4F6] tracking-tight">
                  {title}
                </h1>
                <p className="text-xs text-[#A1A1B8] mt-1.5 leading-relaxed">
                  {subtitle}
                </p>
              </div>

              {children}

              {footer && (
                <div className="mt-6 pt-5 border-t border-[rgba(168,85,247,0.16)] text-center text-xs text-[#A1A1B8]">
                  {footer}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
