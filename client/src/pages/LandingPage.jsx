import React from 'react';
import {
  ArrowRight,
  Database,
  FileCheck2,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { Button, Card } from '../components/ui/index.js';

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Zero-Trust Identity & PBKDF2 Authentication',
    description:
      'Every workspace starts with salted 100,000-round PBKDF2-SHA256 credential hashing, cryptographic 6-digit email verification, and server-verified Bearer sessions.',
    span: 'lg:col-span-2',
    icon: <KeyRound className="w-5 h-5 text-[#A855F7]" />,
    active: true,
  },
  {
    index: '02.',
    title: 'AES-256-GCM Encryption',
    description:
      'Files are sealed with authenticated 256-bit encryption keys and SHA-256 integrity digests before leaving your browser.',
    span: 'lg:col-span-1',
    icon: <Lock className="w-5 h-5 text-[#06B6D4]" />,
    active: false,
  },
  {
    index: '03.',
    title: 'Private Cloud Storage',
    description:
      'Encrypted payloads persist inside isolated Google Drive App Data folders so raw plaintext never touches shared storage.',
    span: 'lg:col-span-1',
    icon: <Database className="w-5 h-5 text-[#06B6D4]" />,
    active: false,
  },
  {
    index: '04.',
    title: 'Blockchain Integrity & Audit Trail',
    description:
      'Ethereum-compatible smart contracts anchor file checksums, access permission changes, and version recovery events in an immutable ledger.',
    span: 'lg:col-span-2',
    icon: <FileCheck2 className="w-5 h-5 text-[#D946EF]" />,
    active: false,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01. Create & Verify Account',
    detail:
      'Register your identity with PBKDF2-SHA256 credentials and confirm ownership via a time-limited 6-digit OTP.',
  },
  {
    step: '02. Unlock Your Workspace',
    detail:
      'Access your authenticated sidebar, active device sessions, and security controls from one unified dashboard.',
  },
  {
    step: '03. Encrypt, Share & Verify',
    detail:
      'Protect sensitive documents with AES-256-GCM encryption, granular sharing permissions, and smart-contract proofs.',
  },
];

export function LandingPage({ onSignIn, onGetStarted }) {
  return (
    <div className="min-h-screen app-canvas-bg text-[#F3F4F6] flex flex-col">
      {/* Top 3-Zone Navigation Bar (No Sidebar Before Sign-In) */}
      <header className="h-[72px] sticky top-0 z-30 glass-surface border-b border-[rgba(168,85,247,0.20)]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded-[8px]"
          >
            <div className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[1px] shadow-[0_0_16px_-4px_rgba(168,85,247,0.55)]">
              <div className="w-full h-full rounded-[9px] bg-[#11121F] flex items-center justify-center">
                <Shield className="w-4 h-4 text-[#A855F7]" />
              </div>
            </div>
            <span className="text-lg font-bold tracking-tight text-[#F3F4F6]">
              CryptoVault
            </span>
          </a>

          {/* Zone 2: Navigation Links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1A1B8]"
            aria-label="Landing navigation"
          >
            <a
              href="#overview"
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#architecture"
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#workflow"
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#security"
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
          </nav>

          {/* Zone 3: Corner Sign In / Get Started Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <Button variant="secondary" size="sm" onClick={onSignIn}>
              Sign In
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onGetStarted}
              iconRight={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Get Started
            </Button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section
          id="overview"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-7 cv-animate-in">
              <p className="text-xs font-semibold text-[#06B6D4] mb-3">
                Zero-Trust Encrypted Cloud & Blockchain Platform
              </p>
              <h1
                className="font-bold text-[#F3F4F6] tracking-tight leading-[1.12] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
              >
                Protect every file with cryptographic certainty.
              </h1>
              <p className="text-base text-[#A1A1B8] mt-5 max-w-xl leading-relaxed">
                CryptoVault combines PBKDF2-SHA256 identity verification, AES-256-GCM encryption, private cloud storage, and smart-contract integrity logs inside one unified workspace.
              </p>

              <div className="flex flex-wrap items-center gap-4 mt-8">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={onGetStarted}
                  iconRight={<ArrowRight className="w-4 h-4" />}
                >
                  Create Free Account
                </Button>
                <Button variant="secondary" size="lg" onClick={onSignIn}>
                  Sign In to Workspace
                </Button>
              </div>

              <div className="mt-8 pt-6 border-t border-[rgba(168,85,247,0.18)] flex flex-wrap items-center gap-6 text-xs text-[#A1A1B8]">
                <span>AES-256-GCM Cipher</span>
                <span aria-hidden="true">·</span>
                <span>PBKDF2-SHA256 Auth</span>
                <span aria-hidden="true">·</span>
                <span>Ethereum Integrity Logs</span>
              </div>
            </div>

            {/* Animated Cryptographic Vault Visual */}
            <div className="lg:col-span-5 cv-animate-in-delay-1">
              <div className="relative rounded-[18px] bg-[#1B1C2E]/90 border border-[rgba(168,85,247,0.32)] p-6 sm:p-8 shadow-[0_24px_60px_-15px_rgba(6,7,15,0.85),0_0_36px_-10px_rgba(168,85,247,0.28)] overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(168,85,247,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(6,182,212,0.14) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                  aria-hidden="true"
                />

                <div className="relative z-10 flex flex-col items-center">
                  <svg
                    viewBox="0 0 260 260"
                    className="w-56 h-56 sm:w-64 sm:h-64"
                    role="img"
                    aria-label="Animated CryptoVault encryption shield rings"
                  >
                    <defs>
                      <linearGradient id="vaultRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#A855F7" />
                        <stop offset="50%" stopColor="#D946EF" />
                        <stop offset="100%" stopColor="#06B6D4" />
                      </linearGradient>
                    </defs>

                    {/* Outer Orbit Ring */}
                    <circle
                      cx="130"
                      cy="130"
                      r="108"
                      fill="none"
                      stroke="rgba(168, 85, 247, 0.25)"
                      strokeWidth="1.5"
                      strokeDasharray="8 10"
                      className="cv-orbit-slow"
                    />

                    {/* Middle Counter-Orbit Ring */}
                    <circle
                      cx="130"
                      cy="130"
                      r="84"
                      fill="none"
                      stroke="url(#vaultRingGrad)"
                      strokeWidth="2.5"
                      strokeDasharray="44 18 14 18"
                      strokeLinecap="round"
                      className="cv-orbit-reverse"
                    />

                    {/* Inner Core Surface */}
                    <circle
                      cx="130"
                      cy="130"
                      r="56"
                      fill="#11121F"
                      stroke="rgba(6, 182, 212, 0.4)"
                      strokeWidth="1.5"
                    />

                    {/* Center Shield Emblem */}
                    <path
                      d="M130 98 L154 108 V129 C154 145 143 157 130 163 C117 157 106 145 106 129 V108 L130 98 Z"
                      fill="#24243B"
                      stroke="url(#vaultRingGrad)"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M122 130 L128 136 L140 123"
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>

                  {/* Pipeline Readout Strip */}
                  <div className="w-full grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-[rgba(168,85,247,0.18)] text-center">
                    <div>
                      <p className="text-xs font-semibold text-[#A855F7]">Identity</p>
                      <p className="text-[11px] text-[#A1A1B8] tabular-data mt-0.5">
                        PBKDF2
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#06B6D4]">Cipher</p>
                      <p className="text-[11px] text-[#A1A1B8] tabular-data mt-0.5">
                        AES-256
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#D946EF]">Audit</p>
                      <p className="text-[11px] text-[#A1A1B8] tabular-data mt-0.5">
                        SHA-256
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Architecture Bento Section */}
        <section
          id="architecture"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[rgba(168,85,247,0.16)]"
        >
          <div className="max-w-2xl mb-10 cv-animate-in-delay-2">
            <p className="text-xs font-semibold text-[#06B6D4] mb-2">
              Platform Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight text-balance">
              Built for end-to-end cryptographic security.
            </h2>
            <p className="text-sm text-[#A1A1B8] mt-2.5 leading-relaxed">
              Every module in CryptoVault enforces client-side confidentiality, verified access sessions, and tamper-evident audit logging.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {CAPABILITIES.map((cap) => (
              <Card
                key={cap.index}
                padding="lg"
                active={cap.active}
                className={cap.span}
              >
                <div className="flex items-start justify-between gap-4 mb-4">
                  <span className="tabular-data text-xs font-semibold text-[#06B6D4]">
                    {cap.index}
                  </span>
                  <div className="w-9 h-9 rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.25)] flex items-center justify-center shrink-0">
                    {cap.icon}
                  </div>
                </div>
                <h3 className="text-base font-semibold text-[#F3F4F6]">
                  {cap.title}
                </h3>
                <p className="text-sm text-[#A1A1B8] mt-2 leading-relaxed">
                  {cap.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="workflow"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[rgba(168,85,247,0.16)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold text-[#A855F7] mb-2">
                Getting Started
              </p>
              <h2 className="text-2xl font-bold text-[#F3F4F6] tracking-tight text-balance">
                From registration to verified workspace in seconds.
              </h2>
              <p className="text-sm text-[#A1A1B8] mt-3 leading-relaxed">
                Workspace navigation and dashboard tools unlock immediately after you create and verify your account.
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-5">
              {WORKFLOW_STEPS.map((item) => (
                <Card key={item.step} padding="md">
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">
                    {item.step}
                  </h3>
                  <p className="text-xs text-[#A1A1B8] mt-2 leading-relaxed">
                    {item.detail}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Final Conversion Callout */}
        <section
          id="security"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
        >
          <Card padding="lg" active>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.3)] flex items-center justify-center text-[#06B6D4] shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#F3F4F6]">
                    Ready to initialize your CryptoVault workspace?
                  </h2>
                  <p className="text-sm text-[#A1A1B8] mt-1">
                    Create your verified account to access the Member 1 dashboard, profile, and security settings.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Button variant="secondary" onClick={onSignIn}>
                  Sign In
                </Button>
                <Button
                  variant="primary"
                  onClick={onGetStarted}
                  iconRight={<ArrowRight className="w-4 h-4" />}
                >
                  Get Started
                </Button>
              </div>
            </div>
          </Card>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[rgba(168,85,247,0.16)] bg-[#11121F]/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A1A1B8]">
          <span>CryptoVault · Encrypted Storage & Zero-Trust Identity</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onSignIn}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
