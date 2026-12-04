import React from 'react';
import { ArrowLeft, KeyRound, Lock, Shield, ShieldCheck } from 'lucide-react';

export function AuthLayout({
  title,
  subtitle,
  activeTab,
  onNavigateAuth,
  onBackHome,
  children,
  footer,
}) {
  const isRegister = activeTab === 'register';

  return (
    <div className="min-h-screen app-canvas-bg text-[#F3F4F6] flex flex-col">
      {/* Unified Top Bar matching Landing Page */}
      <header className="h-[72px] glass-surface border-b border-[rgba(168,85,247,0.18)] shrink-0">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded-[8px]"
          >
            <div className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[1px] shadow-[0_0_16px_-4px_rgba(168,85,247,0.55)]">
              <div className="w-full h-full rounded-[9px] bg-[#11121F] flex items-center justify-center">
                <Shield className="w-4 h-4 text-[#A855F7]" />
              </div>
            </div>
            <span className="text-lg font-bold tracking-tight text-[#F3F4F6]">
              CryptoVault
            </span>
          </button>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A1B8] hover:text-[#06B6D4] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Overview</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Open-Canvas Split Stage */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Visual Cryptography Stage */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-8 cv-animate-in">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#06B6D4]">
                Zero-Trust Identity Portal
              </p>
              <h2 className="text-3xl xl:text-4xl font-bold text-[#F3F4F6] tracking-tight leading-[1.15] text-balance">
                {isRegister
                  ? 'Initialize your encrypted vault identity.'
                  : 'Unlock your encrypted workspace.'}
              </h2>
              <p className="text-sm text-[#A1A1B8] max-w-md leading-relaxed">
                {isRegister
                  ? 'Create a salted PBKDF2-SHA256 credential profile and verify ownership with a 6-digit cryptographic OTP.'
                  : 'Sign in with your verified credentials to access your dashboard, active device sessions, and security controls.'}
              </p>
            </div>

            {/* Animated Orbital Keyhole & Pipeline Diagram */}
            <div className="relative rounded-[18px] bg-[#1B1C2E]/75 border border-[rgba(168,85,247,0.26)] p-7 cyber-grid-surface shadow-[0_24px_60px_-15px_rgba(6,7,15,0.85),0_0_36px_-12px_rgba(168,85,247,0.24)]">
              <div className="flex items-center gap-7">
                <div className="cv-float shrink-0">
                  <svg
                    viewBox="0 0 180 180"
                    className="w-36 h-36"
                    role="img"
                    aria-label="Animated CryptoVault identity lock"
                  >
                    <defs>
                      <linearGradient id="authStageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#A855F7" />
                        <stop offset="50%" stopColor="#D946EF" />
                        <stop offset="100%" stopColor="#06B6D4" />
                      </linearGradient>
                    </defs>

                    <circle
                      cx="90"
                      cy="90"
                      r="78"
                      fill="none"
                      stroke="rgba(168,85,247,0.26)"
                      strokeWidth="1.5"
                      strokeDasharray="6 8"
                      className="cv-orbit-slow"
                    />
                    <circle
                      cx="90"
                      cy="90"
                      r="60"
                      fill="none"
                      stroke="url(#authStageGrad)"
                      strokeWidth="2.4"
                      strokeDasharray="34 16 10 16"
                      strokeLinecap="round"
                      className="cv-orbit-reverse"
                    />
                    <circle
                      cx="90"
                      cy="90"
                      r="40"
                      fill="#11121F"
                      stroke="rgba(6,182,212,0.45)"
                      strokeWidth="1.5"
                    />

                    {/* Keyhole Lock Icon */}
                    <rect
                      x="76"
                      y="84"
                      width="28"
                      height="22"
                      rx="5"
                      fill="#24243B"
                      stroke="url(#authStageGrad)"
                      strokeWidth="2"
                    />
                    <path
                      d="M81 84 V77 A9 9 0 0 1 99 77 V84"
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <circle cx="90" cy="95" r="3" fill="#06B6D4" />
                  </svg>
                </div>

                {/* Live Authentication Pipeline Steps */}
                <div className="flex-1 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-[8px] bg-[#11121F] border border-[rgba(168,85,247,0.3)] flex items-center justify-center shrink-0 mt-0.5">
                      <Lock className="w-3.5 h-3.5 text-[#A855F7]" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#F3F4F6]">
                        PBKDF2-SHA256 Derivation
                      </p>
                      <p className="text-[11px] text-[#A1A1B8] mt-0.5">
                        100,000 salted iterations per password
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-[8px] bg-[#11121F] border border-[rgba(6,182,212,0.3)] flex items-center justify-center shrink-0 mt-0.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#06B6D4]" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#F3F4F6]">
                        SHA-256 OTP Gate
                      </p>
                      <p className="text-[11px] text-[#A1A1B8] mt-0.5">
                        Time-limited 6-digit email verification
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-[8px] bg-[#11121F] border border-[rgba(217,70,239,0.3)] flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#D946EF]" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#F3F4F6]">
                        Memory-Bound Sessions
                      </p>
                      <p className="text-[11px] text-[#A1A1B8] mt-0.5">
                        Revocable Bearer tokens with live audit trail
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-5 text-xs text-[#A1A1B8]">
              <span>AES-256-GCM Ready</span>
              <span aria-hidden="true">·</span>
              <span>PBKDF2-SHA256</span>
              <span aria-hidden="true">·</span>
              <span>Zero Plaintext Storage</span>
            </div>
          </div>

          {/* Right Single-Elevation Glassmorphic Auth Card */}
          <div className="lg:col-span-6 cv-animate-in-delay-1">
            <div className="w-full max-w-md mx-auto rounded-[18px] bg-[#1B1C2E]/90 glass-surface border border-[rgba(168,85,247,0.34)] shadow-[0_24px_64px_-14px_rgba(6,7,15,0.88),0_0_36px_-10px_rgba(168,85,247,0.28)] overflow-hidden">
              {/* Top Accent Bar */}
              <div className="h-[2px] w-full bg-gradient-to-r from-[#A855F7] via-[#D946EF] to-[#06B6D4]" />

              <div className="p-7 sm:p-9">
                {/* Clean Underline Tab Switcher for Login / Register */}
                {onNavigateAuth && (activeTab === 'login' || activeTab === 'register') && (
                  <div
                    className="grid grid-cols-2 border-b border-[rgba(168,85,247,0.18)] mb-6"
                    role="tablist"
                    aria-label="Authentication mode"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'login'}
                      onClick={() => onNavigateAuth('login')}
                      className={`pb-3 text-sm font-semibold transition-all cursor-pointer border-b-2 -mb-[1px] ${
                        activeTab === 'login'
                          ? 'text-[#F3F4F6] border-[#A855F7]'
                          : 'text-[#A1A1B8] border-transparent hover:text-[#F3F4F6]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'register'}
                      onClick={() => onNavigateAuth('register')}
                      className={`pb-3 text-sm font-semibold transition-all cursor-pointer border-b-2 -mb-[1px] ${
                        activeTab === 'register'
                          ? 'text-[#F3F4F6] border-[#06B6D4]'
                          : 'text-[#A1A1B8] border-transparent hover:text-[#F3F4F6]'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                )}

                <div className="mb-6">
                  <h1 className="text-2xl font-bold text-[#F3F4F6] tracking-tight">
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
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
