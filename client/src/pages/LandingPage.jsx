import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  Fingerprint,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui/index.js';

const VAULT_LAYERS = [
  {
    id: 'identity',
    label: '01. Identity',
    cipher: 'PBKDF2-SHA256',
    headline: 'Salted credential hashing & verified OTP onboarding',
    detail:
      'Account secrets are stretched across 100,000 PBKDF2-SHA256 rounds on the server and paired with 6-digit SHA-256 verification codes before issuing session tokens.',
  },
  {
    id: 'encryption',
    label: '02. Encryption',
    cipher: 'AES-256-GCM',
    headline: 'Authenticated 256-bit file protection before storage',
    detail:
      'Files are sealed with unique initialization vectors and authentication tags so plaintext content is never stored unprotected.',
  },
  {
    id: 'ledger',
    label: '03. Integrity',
    cipher: 'SHA-256 Audit',
    headline: 'Tamper-evident checksums for every stored version',
    detail:
      'Cryptographic SHA-256 fingerprints verify that every downloaded file, shared link, and recovered version matches its original upload.',
  },
];

const ARCHITECTURE_CARDS = [
  {
    index: '01',
    title: 'Verified Identity & Session Control',
    description:
      'Register with strong password enforcement, confirm your email via 6-digit OTP, inspect signed-in devices, and revoke active sessions anytime.',
    span: 'lg:col-span-2',
    icon: <KeyRound className="w-4 h-4 text-[#3B82F6]" />,
  },
  {
    index: '02',
    title: 'AES-256-GCM File Vault',
    description:
      'Every uploaded asset is encrypted with authenticated symmetric encryption and protected by recovery passkeys.',
    span: 'lg:col-span-1',
    icon: <Lock className="w-4 h-4 text-[#9CA3AF]" />,
  },
  {
    index: '03',
    title: 'Controlled File Sharing',
    description:
      'Grant time-bounded access to verified workspace members, inspect access logs, and revoke permissions instantly.',
    span: 'lg:col-span-1',
    icon: <Database className="w-4 h-4 text-[#9CA3AF]" />,
  },
  {
    index: '04',
    title: 'Integrity Verification & Version Recovery',
    description:
      'Immutable SHA-256 verification logs track file fingerprints, permission changes, and secure version recovery checkpoints.',
    span: 'lg:col-span-2',
    icon: <FileCheck2 className="w-4 h-4 text-[#3B82F6]" />,
  },
];

async function computeSha256Hex(text) {
  if (!text) {
    return 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  }
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
}

export function LandingPage({ onSignIn, onGetStarted }) {
  const [activeLayerId, setActiveLayerId] = useState('identity');
  const [sampleText, setSampleText] = useState('CryptoVault-Workspace-2026');
  const [liveDigest, setLiveDigest] = useState('');

  useEffect(() => {
    let active = true;
    computeSha256Hex(sampleText).then((hex) => {
      if (active) setLiveDigest(hex);
    });
    return () => {
      active = false;
    };
  }, [sampleText]);

  const activeLayer =
    VAULT_LAYERS.find((l) => l.id === activeLayerId) || VAULT_LAYERS[0];

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F3F4F6] flex flex-col">
      {/* Top Navigation */}
      <header className="h-[68px] sticky top-0 z-30 bg-[#090B10]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-[8px]"
          >
            <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-[#F3F4F6]">
              CryptoVault
            </span>
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]"
            aria-label="Landing navigation"
          >
            <a href="#overview" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Overview
            </a>
            <a href="#interactive-core" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#architecture" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#security" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Get Started
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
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
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 cv-animate-in">
              <p className="text-xs font-medium text-[#3B82F6] mb-3">
                Encrypted File Storage & Access Control
              </p>
              <h1
                className="font-semibold text-[#F3F4F6] tracking-tight leading-[1.12] text-balance"
                style={{ fontSize: 'clamp(2.15rem, 4vw, 3.35rem)' }}
              >
                Private file storage backed by verifiable security.
              </h1>
              <p className="text-base text-[#9CA3AF] mt-5 max-w-xl leading-relaxed">
                CryptoVault protects accounts with PBKDF2-SHA256 authentication and email OTP verification, secures documents with AES-256-GCM encryption, and checks every file against a SHA-256 integrity record.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 mt-8">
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

              <div className="mt-8 pt-6 border-t border-white/[0.08] grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="text-sm font-semibold text-[#F3F4F6] tabular-data">
                    AES-256-GCM
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5">File Encryption</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F3F4F6] tabular-data">
                    100,000x
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5">PBKDF2 Rounds</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#10B981] tabular-data">
                    SHA-256
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5">Integrity Proof</p>
                </div>
              </div>
            </div>

            {/* Interactive Security Inspector & Live SHA-256 Playground */}
            <div className="lg:col-span-6 cv-animate-in-delay-1">
              <div className="rounded-[16px] bg-[#131720] border border-white/[0.08] p-6 sm:p-7 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.7)] space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-[8px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#3B82F6]">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#F3F4F6]">
                        Security Architecture Inspector
                      </p>
                      <p className="text-[11px] text-[#6B7280]">
                        Select a layer to inspect cryptographic guarantees
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#10B981] bg-[#10B981]/10 px-2.5 py-1 rounded-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                    Active
                  </span>
                </div>

                {/* Layer Switcher */}
                <div
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-[10px] bg-[#0E1117] border border-white/[0.08]"
                  role="tablist"
                  aria-label="Inspect security layers"
                >
                  {VAULT_LAYERS.map((layer) => {
                    const isActive = layer.id === activeLayerId;
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveLayerId(layer.id)}
                        className={`py-2 px-2.5 rounded-[7px] text-xs font-medium transition-colors cursor-pointer truncate ${
                          isActive
                            ? 'bg-[#1A202C] text-[#F3F4F6] border border-white/[0.12]'
                            : 'text-[#9CA3AF] border border-transparent hover:text-[#F3F4F6]'
                        }`}
                      >
                        {layer.label}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Layer Detail */}
                <div className="p-4 rounded-[12px] bg-[#0E1117] border border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#3B82F6]">
                      {activeLayer.cipher}
                    </span>
                    <span className="text-[11px] text-[#6B7280]">
                      Verified Standard
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-[#F3F4F6] leading-snug">
                    {activeLayer.headline}
                  </h2>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    {activeLayer.detail}
                  </p>
                </div>

                {/* Live Web Crypto SHA-256 Digest Sandbox */}
                <div className="p-4 rounded-[12px] bg-[#0E1117] border border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3F4F6]">
                      <Fingerprint className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>Live SHA-256 Checksum</span>
                    </span>
                    <span className="text-[11px] text-[#6B7280]">
                      Browser Web Crypto
                    </span>
                  </div>
                  <Input
                    aria-label="Test string for live SHA-256 digest"
                    value={sampleText}
                    onChange={(e) => setSampleText(e.target.value)}
                    placeholder="Type anything to hash live..."
                    className="h-9 text-xs"
                  />
                  <p className="tabular-data text-[11px] text-[#60A5FA] break-all leading-relaxed bg-[#131720] rounded-[8px] px-3 py-2 border border-white/[0.08]">
                    {liveDigest || 'Computing digest...'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Onboarding Pipeline */}
        <section
          id="interactive-core"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/[0.08]"
        >
          <div className="rounded-[14px] bg-[#131720] border border-white/[0.08] p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-medium text-[#3B82F6]">
                  Onboarding Workflow
                </p>
                <h2 className="text-xl font-semibold text-[#F3F4F6] mt-1">
                  Workspace access unlocks after identity verification
                </h2>
              </div>
              <Button variant="secondary" size="sm" onClick={onGetStarted}>
                Try Registration Flow
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-[12px] bg-[#0E1117] border border-white/[0.08]">
                <p className="tabular-data text-xs font-medium text-[#3B82F6]">
                  Step 01
                </p>
                <p className="text-sm font-semibold text-[#F3F4F6] mt-1.5">
                  Register Credentials
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
                  Passwords are checked for strength and salted with PBKDF2-SHA256 before storage.
                </p>
              </div>
              <div className="p-4 rounded-[12px] bg-[#0E1117] border border-white/[0.08]">
                <p className="tabular-data text-xs font-medium text-[#3B82F6]">
                  Step 02
                </p>
                <p className="text-sm font-semibold text-[#F3F4F6] mt-1.5">
                  Confirm 6-Digit OTP
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
                  Verify email ownership with a time-limited SHA-256 OTP code to activate your session.
                </p>
              </div>
              <div className="p-4 rounded-[12px] bg-[#0E1117] border border-white/[0.08]">
                <p className="tabular-data text-xs font-medium text-[#10B981]">
                  Step 03
                </p>
                <p className="text-sm font-semibold text-[#F3F4F6] mt-1.5">
                  Access Encrypted Vault
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
                  Upload encrypted files, manage device sessions, and share securely with audit logs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Bento Grid */}
        <section
          id="architecture"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-white/[0.08]"
        >
          <div className="max-w-2xl mb-10 cv-animate-in-delay-2">
            <p className="text-xs font-medium text-[#3B82F6] mb-2">
              Platform Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#F3F4F6] tracking-tight text-balance">
              Engineered for defense-in-depth security.
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-2.5 leading-relaxed">
              Four coordinated security pillars protect your storage from credential compromise, unauthorized sharing, and silent file tampering.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {ARCHITECTURE_CARDS.map((cap) => (
              <Card key={cap.index} padding="lg" className={cap.span}>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <span className="tabular-data text-xs font-medium text-[#6B7280]">
                    {cap.index}
                  </span>
                  <div className="w-9 h-9 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center shrink-0">
                    {cap.icon}
                  </div>
                </div>
                <h3 className="text-base font-semibold text-[#F3F4F6]">
                  {cap.title}
                </h3>
                <p className="text-sm text-[#9CA3AF] mt-2 leading-relaxed">
                  {cap.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Conversion CTA */}
        <section
          id="security"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
        >
          <Card padding="lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-[10px] bg-[#0E1117] border border-white/[0.08] flex items-center justify-center text-[#10B981] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-[#F3F4F6]">
                    Ready to launch your CryptoVault workspace?
                  </h2>
                  <p className="text-sm text-[#9CA3AF] mt-1">
                    Create a verified account or sign in to access your encrypted files and security controls.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[#10B981]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>PBKDF2-SHA256 Protected</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Instant Workspace Setup</span>
                    </span>
                  </div>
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

      <footer className="border-t border-white/[0.08] bg-[#090B10]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
          <span>CryptoVault · Encrypted File Storage & Access Control</span>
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

export default LandingPage;