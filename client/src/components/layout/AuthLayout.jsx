import React from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';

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
    <div className="min-h-screen bg-[#090B10] text-[#F3F4F6] flex flex-col">
      {/* Top Bar */}
      <header className="h-[68px] bg-[#090B10]/90 backdrop-blur-md border-b border-white/[0.08] shrink-0">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-[8px]"
          >
            <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-[#F3F4F6]">
              CryptoVault
            </span>
          </button>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Overview</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Centered Split Stage */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Security Summary */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6 cv-animate-in">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#3B82F6]">
                Encrypted Workspace Access
              </p>
              <h2 className="text-3xl font-semibold text-[#F3F4F6] tracking-tight leading-[1.18] text-balance">
                {isRegister
                  ? 'Create your encrypted CryptoVault account.'
                  : 'Sign in to your encrypted workspace.'}
              </h2>
              <p className="text-sm text-[#9CA3AF] max-w-md leading-relaxed">
                {isRegister
                  ? 'Protect your files with salted PBKDF2-SHA256 credentials and verify ownership with a 6-digit email OTP.'
                  : 'Access your encrypted files, manage active device sessions, and control sharing permissions.'}
              </p>
            </div>

            <div className="rounded-[14px] bg-[#131720] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-[#3B82F6]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F3F4F6]">
                    PBKDF2-SHA256 Hashing
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    100,000 salted iterations per account password
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-[#10B981]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F3F4F6]">
                    Email OTP Verification
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Time-limited 6-digit verification before access
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#9CA3AF]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F3F4F6]">
                    Active Session Control
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Inspect signed-in devices and revoke sessions anytime
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-[#6B7280]">
              <span>AES-256-GCM</span>
              <span aria-hidden="true">·</span>
              <span>PBKDF2-SHA256</span>
              <span aria-hidden="true">·</span>
              <span>SHA-256 Integrity</span>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6 cv-animate-in-delay-1">
            <div className="w-full max-w-md mx-auto rounded-[14px] bg-[#131720] border border-white/[0.08] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.45)] overflow-hidden">
              <div className="p-7 sm:p-8">
                {onNavigateAuth &&
                  (activeTab === 'login' || activeTab === 'register') && (
                    <div
                      className="grid grid-cols-2 border-b border-white/[0.08] mb-6"
                      role="tablist"
                      aria-label="Authentication mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'login'}
                        onClick={() => onNavigateAuth('login')}
                        className={`pb-3 text-sm font-medium transition-colors cursor-pointer border-b-2 -mb-[1px] ${
                          activeTab === 'login'
                            ? 'text-[#F3F4F6] border-[#2563EB]'
                            : 'text-[#9CA3AF] border-transparent hover:text-[#F3F4F6]'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'register'}
                        onClick={() => onNavigateAuth('register')}
                        className={`pb-3 text-sm font-medium transition-colors cursor-pointer border-b-2 -mb-[1px] ${
                          activeTab === 'register'
                            ? 'text-[#F3F4F6] border-[#2563EB]'
                            : 'text-[#9CA3AF] border-transparent hover:text-[#F3F4F6]'
                        }`}
                      >
                        Create Account
                      </button>
                    </div>
                  )}

                <div className="mb-6">
                  <h1 className="text-xl font-semibold text-[#F3F4F6] tracking-tight">
                    {title}
                  </h1>
                  <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                    {subtitle}
                  </p>
                </div>

                {children}

                {footer && (
                  <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#9CA3AF]">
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

export default AuthLayout;