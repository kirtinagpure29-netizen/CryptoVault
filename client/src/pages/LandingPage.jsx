import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  Fingerprint,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui/index.js';

const VAULT_LAYERS = [
  {
    id: 'identity',
    label: '01. Identity Shield',
    cipher: 'PBKDF2-SHA256',
    accent: '#A855F7',
    headline: 'Salted credential derivation & verified OTP onboarding',
    detail:
      'User secrets are stretched across 100,000 PBKDF2-SHA256 rounds on the server and paired with SHA-256 verification codes before issuing Bearer sessions.',
  },
  {
    id: 'encryption',
    label: '02. Cipher Core',
    cipher: 'AES-256-GCM',
    accent: '#06B6D4',
    headline: 'Authenticated 256-bit confidentiality before cloud upload',
    detail:
      'Sensitive files are encrypted with unique initialization vectors and authentication tags so plaintext never leaves your trusted workspace boundary.',
  },
  {
    id: 'ledger',
    label: '03. Integrity Proof',
    cipher: 'SHA-256 + Chain',
    accent: '#D946EF',
    headline: 'Tamper-evident checksums anchored for auditability',
    detail:
      'Cryptographic SHA-256 fingerprints verify that every downloaded file, shared grant, and version snapshot remains bit-for-bit authentic.',
  },
];

const ARCHITECTURE_CARDS = [
  {
    index: '01.',
    title: 'Zero-Trust Identity & Session Control',
    description:
      'Register with strong password rules, confirm your inbox via 6-digit OTP, inspect active device sessions, and rotate credentials anytime.',
    span: 'lg:col-span-2',
    icon: <KeyRound className="w-5 h-5 text-[#A855F7]" />,
    active: true,
  },
  {
    index: '02.',
    title: 'AES-256-GCM Vault',
    description:
      'Every stored asset is sealed with authenticated symmetric encryption and verified against tampering.',
    span: 'lg:col-span-1',
    icon: <Lock className="w-5 h-5 text-[#06B6D4]" />,
    active: false,
  },
  {
    index: '03.',
    title: 'Isolated Cloud Storage',
    description:
      'Encrypted blobs map cleanly to private cloud App Data folders with zero plaintext exposure.',
    span: 'lg:col-span-1',
    icon: <Database className="w-5 h-5 text-[#06B6D4]" />,
    active: false,
  },
  {
    index: '04.',
    title: 'Blockchain Verification & Recovery',
    description:
      'Smart-contract audit logs record immutable SHA-256 hashes, sharing permissions, and version recovery checkpoints.',
    span: 'lg:col-span-2',
    icon: <FileCheck2 className="w-5 h-5 text-[#D946EF]" />,
    active: false,
  },
];

async function computeSha256Hex(text) {
  if (!text) return 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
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
    <div className="min-h-screen app-canvas-bg text-[#F3F4F6] flex flex-col">
      {/* 3-Zone Top Navigation Bar (No Sidebar Until Authenticated) */}
      <header className="h-[72px] sticky top-0 z-30 glass-surface border-b border-[rgba(168,85,247,0.20)]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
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

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1A1B8]"
            aria-label="Landing navigation"
          >
            <a href="#overview" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Overview
            </a>
            <a href="#interactive-core" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Vault Core
            </a>
            <a href="#architecture" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#security" className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0">
              Get Started
            </a>
          </nav>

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
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 cv-animate-in">
              <p className="text-xs font-semibold text-[#06B6D4] mb-3">
                Encrypted Cloud Storage & Zero-Trust Identity
              </p>
              <h1
                className="font-bold text-[#F3F4F6] tracking-tight leading-[1.12] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
              >
                Your files, locked behind cryptographic proof.
              </h1>
              <p className="text-base text-[#A1A1B8] mt-5 max-w-xl leading-relaxed">
                CryptoVault protects user identities with salted PBKDF2-SHA256 authentication, secures files with AES-256-GCM encryption, and verifies integrity on an immutable ledger.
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

              <div className="mt-8 pt-6 border-t border-[rgba(168,85,247,0.18)] grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="text-sm font-bold text-[#F3F4F6] tabular-data">
                    AES-256-GCM
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5">Payload Cipher</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-[#06B6D4] tabular-data">
                    100,000x
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5">PBKDF2 Rounds</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-[#D946EF] tabular-data">
                    SHA-256
                  </p>
                  <p className="text-xs text-[#A1A1B8] mt-0.5">Integrity Hash</p>
                </div>
              </div>
            </div>

            {/* Interactive Live Vault Core & Real SHA-256 Playground */}
            <div className="lg:col-span-6 cv-animate-in-delay-1">
              <div className="relative rounded-[18px] bg-[#1B1C2E]/90 border border-[rgba(168,85,247,0.34)] p-6 sm:p-8 shadow-[0_24px_60px_-15px_rgba(6,7,15,0.85),0_0_40px_-12px_rgba(168,85,247,0.30)] overflow-hidden cyber-grid-surface">
                <div className="relative z-10 space-y-6">
                  {/* Animated Multi-Ring Orbital Vault Graphic */}
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <div className="cv-float shrink-0">
                      <svg
                        viewBox="0 0 220 220"
                        className="w-44 h-44"
                        role="img"
                        aria-label="Animated CryptoVault security core"
                      >
                        <defs>
                          <linearGradient id="cvCoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#A855F7" />
                            <stop offset="50%" stopColor="#D946EF" />
                            <stop offset="100%" stopColor="#06B6D4" />
                          </linearGradient>
                        </defs>

                        <circle
                          cx="110"
                          cy="110"
                          r="96"
                          fill="none"
                          stroke="rgba(168, 85, 247, 0.28)"
                          strokeWidth="1.5"
                          strokeDasharray="6 8"
                          className="cv-orbit-slow"
                        />
                        <circle
                          cx="110"
                          cy="110"
                          r="74"
                          fill="none"
                          stroke="url(#cvCoreGrad)"
                          strokeWidth="2.5"
                          strokeDasharray="42 18 12 18"
                          strokeLinecap="round"
                          className="cv-orbit-reverse"
                        />
                        <circle
                          cx="110"
                          cy="110"
                          r="50"
                          fill="#11121F"
                          stroke={activeLayer.accent}
                          strokeWidth="1.8"
                        />

                        {/* Hexagon Vault Shield */}
                        <path
                          d="M110 80 L134 90 V110 C134 125 123 136 110 142 C97 136 86 125 86 110 V90 L110 80 Z"
                          fill="#24243B"
                          stroke={activeLayer.accent}
                          strokeWidth="2.2"
                        />
                        <path
                          d="M102 111 L108 117 L120 104"
                          fill="none"
                          stroke="#06B6D4"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    <div className="flex-1 min-w-0 space-y-3">
                      <p className="text-xs font-semibold text-[#06B6D4]">
                        {activeLayer.cipher}
                      </p>
                      <h2 className="text-base font-bold text-[#F3F4F6] leading-snug">
                        {activeLayer.headline}
                      </h2>
                      <p className="text-xs text-[#A1A1B8] leading-relaxed">
                        {activeLayer.detail}
                      </p>
                    </div>
                  </div>

                  {/* Interactive Layer Switcher */}
                  <div
                    className="grid grid-cols-3 gap-1.5 p-1 rounded-[12px] bg-[#11121F] border border-[rgba(168,85,247,0.22)]"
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
                          className={`py-2 px-2.5 rounded-[9px] text-xs font-medium transition-all cursor-pointer truncate ${
                            isActive
                              ? 'bg-[#24243B] text-[#F3F4F6] border border-[rgba(168,85,247,0.45)] shadow-[0_0_14px_-4px_rgba(168,85,247,0.45)]'
                              : 'text-[#A1A1B8] border border-transparent hover:text-[#F3F4F6]'
                          }`}
                        >
                          {layer.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Web Crypto SHA-256 Digest Sandbox */}
                  <div className="p-4 rounded-[12px] bg-[#11121F]/90 border border-[rgba(6,182,212,0.25)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4]">
                        <Fingerprint className="w-3.5 h-3.5" />
                        <span>Live SHA-256 Integrity Fingerprint</span>
                      </span>
                      <span className="text-[11px] text-[#A1A1B8]">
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
                    <p className="tabular-data text-[11px] text-[#A855F7] break-all leading-relaxed bg-[#1B1C2E] rounded-[8px] px-3 py-2 border border-[rgba(168,85,247,0.16)]">
                      {liveDigest || 'Computing digest...'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Pipeline Strip */}
        <section
          id="interactive-core"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[rgba(168,85,247,0.16)]"
        >
          <div className="rounded-[16px] bg-[#1B1C2E]/75 border border-[rgba(168,85,247,0.22)] p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#A855F7]">
                  Authentication Flow
                </p>
                <h2 className="text-xl font-bold text-[#F3F4F6] mt-1">
                  Sidebar & workspace unlock only after identity verification
                </h2>
              </div>
              <Button variant="secondary" size="sm" onClick={onGetStarted}>
                Try Registration Flow
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="p-4 rounded-[12px] bg-[#24243B]/80 border border-[rgba(168,85,247,0.22)]">
                <p className="tabular-data text-xs font-semibold text-[#06B6D4]">
                  Step 01
                </p>
                <p className="text-sm font-semibold text-[#F3F4F6] mt-1.5">
                  Register Credentials
                </p>
                <p className="text-xs text-[#A1A1B8] mt-1 leading-relaxed">
                  Passwords are validated for strength and salted with PBKDF2-SHA256 before storage.
                </p>
              </div>
              <div className="p-4 rounded-[12px] bg-[#24243B]/80 border border-[rgba(168,85,247,0.22)]">
                <p className="tabular-data text-xs font-semibold text-[#A855F7]">
                  Step 02
                </p>
                <p className="text-sm font-semibold text-[#F3F4F6] mt-1.5">
                  Confirm 6-Digit OTP
                </p>
                <p className="text-xs text-[#A1A1B8] mt-1 leading-relaxed">
                  Verify email ownership with a time-limited SHA-256 OTP code to activate your session.
                </p>
              </div>
              <div className="p-4 rounded-[12px] bg-[#24243B]/80 border border-[rgba(6,182,212,0.28)]">
                <p className="tabular-data text-xs font-semibold text-[#D946EF]">
                  Step 03
                </p>
                <p className="text-sm font-semibold text-[#F3F4F6] mt-1.5">
                  Enter Command Dashboard
                </p>
                <p className="text-xs text-[#A1A1B8] mt-1 leading-relaxed">
                  Sidebar navigation, profile management, device revocation, and security settings unlock immediately.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Bento Grid */}
        <section
          id="architecture"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[rgba(168,85,247,0.16)]"
        >
          <div className="max-w-2xl mb-10 cv-animate-in-delay-2">
            <p className="text-xs font-semibold text-[#06B6D4] mb-2">
              Platform Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight text-balance">
              Engineered for defense-in-depth security.
            </h2>
            <p className="text-sm text-[#A1A1B8] mt-2.5 leading-relaxed">
              Four coordinated security pillars designed to protect cloud storage from credential compromise, unauthorized sharing, and silent tampering.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {ARCHITECTURE_CARDS.map((cap) => (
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

        {/* Conversion CTA */}
        <section
          id="security"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
        >
          <Card padding="lg" active>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-[12px] bg-[#1B1C2E] border border-[rgba(6,182,212,0.3)] flex items-center justify-center text-[#06B6D4] shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#F3F4F6]">
                    Ready to launch your CryptoVault workspace?
                  </h2>
                  <p className="text-sm text-[#A1A1B8] mt-1">
                    Create a verified account or sign in to access your dashboard, profile, and security controls.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[#06B6D4]">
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
