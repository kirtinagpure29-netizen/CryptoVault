import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Database,
  Download,
  FileCheck2,
  FileKey2,
  KeyRound,
  Lock,
  ShieldCheck,
  Upload,
  UserX,
} from 'lucide-react';

const TRUST_STRIP = [
  {
    icon: Lock,
    title: 'AES-256-GCM Encryption',
    subtitle: 'Authenticated file protection',
  },
  {
    icon: Database,
    title: 'Persistent Cloud Vault',
    subtitle: 'Stored in MongoDB GridFS',
  },
  {
    icon: ShieldCheck,
    title: 'SHA-256 Verification',
    subtitle: 'Tamper-evident file integrity',
  },
  {
    icon: KeyRound,
    title: 'Separate Share Passkey',
    subtitle: 'Out-of-band recipient unlock',
  },
];

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Upload & Encrypt',
    description: 'Upload files securely to your vault with automatic SHA-256 fingerprinting and optional passkey encryption.',
    icon: Upload,
  },
  {
    number: '02',
    title: 'Set Policy & Passkey',
    description: 'Assign View Only or View & Download, choose an expiry timer, and set a separate Share Passkey.',
    icon: FileKey2,
  },
  {
    number: '03',
    title: 'Verify Integrity',
    description: 'Confirm file authenticity against its recorded SHA-256 digest before previewing or downloading.',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Access or Revoke',
    description: 'Recipients unlock with the Share Passkey while active. Revoke access instantly at any time.',
    icon: Download,
  },
];

const CAPABILITIES = [
  {
    index: '01',
    title: 'Encrypted File Vault',
    description:
      'Store documents, images, and archives permanently in MongoDB GridFS with AES-256-GCM encryption, fragmented recovery options, and fast inline previews.',
    meta: 'AES-256-GCM &middot; MongoDB GridFS &middot; Inline Preview',
    span: 'lg:col-span-2',
    icon: Lock,
  },
  {
    index: '02',
    title: 'Out-of-Band Share Passkeys',
    description:
      'Issue a unique, scrypt-hashed passkey per share without exposing your main account password or sending passkeys inside emails.',
    meta: 'Salted scrypt &middot; Private channel delivery',
    span: 'lg:col-span-1',
    icon: KeyRound,
  },
  {
    index: '03',
    title: 'Instant Revocation',
    description:
      'Invalidate any share grant with one click. Once revoked, the server wipes the passkey hash and blocks every future request immediately.',
    meta: 'Single-click kill-switch &middot; Server enforced',
    span: 'lg:col-span-1',
    icon: UserX,
  },
  {
    index: '04',
    title: 'Integrity Verification & Audit History',
    description:
      'Every upload, unlock, download, and blocked passkey attempt is recorded with timestamps so you always know who accessed your files.',
    meta: 'SHA-256 digests &middot; Full activity trail',
    span: 'lg:col-span-2',
    icon: FileCheck2,
  },
];

const WHY_PILLARS = [
  {
    title: 'Complete Privacy',
    text: 'Your main login password and personal encryption keys never leave your control.',
  },
  {
    title: 'Data Integrity',
    text: 'Verify any stored or shared file against its SHA-256 hash on demand.',
  },
  {
    title: 'Controlled Sharing',
    text: 'Decide who opens a file, whether they can download it, and when access expires.',
  },
  {
    title: 'Instant Revocation',
    text: 'Shut down access anytime, even if the recipient still holds the Share Passkey.',
  },
];

const ABOUT_PRINCIPLES = [
  {
    title: 'Verified Accounts',
    text: 'Onboarding uses 6-digit email OTP verification, PBKDF2-SHA256 hashing (100,000 rounds), and revocable server-side sessions.',
  },
  {
    title: 'Two-Channel Security',
    text: 'Email delivers only the notification and link. Share Passkeys stay out-of-band so compromising an inbox alone never exposes a file.',
  },
  {
    title: 'Server-Enforced Policies',
    text: 'View Only restrictions, expiry timers, download limits, and revocations are verified on the backend before streaming any file.',
  },
  {
    title: 'Built for Everyday Clarity',
    text: 'Strong security should not require a manual. CryptoVault keeps every control direct, readable, and free of clutter.',
  },
];

const FAQS = [
  {
    question: 'How does CryptoVault protect files when I share them?',
    answer:
      'When sharing a file, you pick View Only or View & Download permissions, set an optional duration (1 hour, 24 hours, 7 days, or custom), and assign a separate Share Passkey. Recipients must sign in to their verified account and enter that passkey before the server unlocks the file.',
  },
  {
    question: 'Does the recipient ever see my main account or encryption password?',
    answer:
      'No. Every share grant uses its own independent Share Passkey stored as a salted scrypt hash. Your account password and personal encryption passkeys are never shown to recipients or sent by email.',
  },
  {
    question: 'What is the difference between View Only and View & Download?',
    answer:
      'View Only allows recipients to preview images, PDFs, and text inside the CryptoVault viewer and run integrity checks while downloads are blocked by the server. View & Download permits both in-vault preview and downloading while the grant is active.',
  },
  {
    question: 'What happens when I revoke a shared file?',
    answer:
      'Revoking immediately disables the grant and removes its stored passkey hash. After revocation, preview and download requests are rejected even if the recipient still knows the old Share Passkey.',
  },
  {
    question: 'Are uploaded files saved permanently?',
    answer:
      'Yes. Uploaded files are stored in MongoDB GridFS so they stay intact across refreshes, server restarts, and sign-ins from any device.',
  },
  {
    question: 'Why did my OTP or share email go to Spam?',
    answer:
      'When hosted without a custom verified domain, Gmail may filter automated messages into Spam. Open the message once and select "Report not spam" so future codes and share alerts go straight to your Inbox.',
  },
  {
    question: 'How does Forgot Password work?',
    answer:
      'Click "Forgot password?" on Sign In and enter your email. You will receive a single-use link valid for 15 minutes that opens directly to Create a New Password without requiring your old password. All previous sessions are signed out automatically afterward.',
  },
];

async function computeSha256Hex(text) {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return 'Web Crypto unavailable in this browser';
  }
  const encoded = new TextEncoder().encode(text);
  const buffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function VaultShieldVisual() {
  return (
    <div className="relative w-full max-w-[460px] mx-auto flex items-center justify-center select-none">
      {/* Restrained cobalt ambient halo matching app theme */}
      <div
        aria-hidden="true"
        className="absolute inset-8 rounded-full opacity-25 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #2563EB 0%, transparent 70%)' }}
      />

      <svg
        viewBox="0 0 460 400"
        className="relative w-full h-auto"
        role="img"
        aria-label="CryptoVault layered encryption shield illustration"
      >
        <defs>
          <linearGradient id="cv-shield-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#161C29" />
            <stop offset="100%" stopColor="#0C1018" />
          </linearGradient>
          <linearGradient id="cv-shield-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#2563EB" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="cv-lock-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <radialGradient id="cv-platform" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#2563EB" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#090B10" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle geometric circuit connector lines */}
        <g stroke="#3B82F6" strokeOpacity="0.22" strokeWidth="1" fill="none">
          <path d="M 90 120 H 138 L 160 142" />
          <path d="M 370 112 H 322 L 300 134" />
          <path d="M 96 248 H 136 L 154 230" />
          <path d="M 366 242 H 324 L 306 224" />
          <circle cx="90" cy="120" r="2.5" fill="#3B82F6" fillOpacity="0.65" />
          <circle cx="370" cy="112" r="2.5" fill="#3B82F6" fillOpacity="0.65" />
          <circle cx="96" cy="248" r="2.5" fill="#3B82F6" fillOpacity="0.65" />
          <circle cx="366" cy="242" r="2.5" fill="#3B82F6" fillOpacity="0.65" />
        </g>

        {/* Architectural base pedestal rings */}
        <ellipse cx="230" cy="332" rx="152" ry="30" fill="url(#cv-platform)" />
        <ellipse cx="230" cy="332" rx="126" ry="21" fill="none" stroke="#3B82F6" strokeOpacity="0.28" strokeWidth="1" />
        <ellipse cx="230" cy="332" rx="86" ry="13" fill="none" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="1" />

        {/* Outer concentric orbital frame */}
        <circle cx="230" cy="176" r="132" fill="none" stroke="#FFFFFF" strokeOpacity="0.05" strokeWidth="1" strokeDasharray="3 7" />

        {/* Outer shield silhouette */}
        <path
          d="M 230 56 L 320 92 V 176 C 320 236 281 278 230 302 C 179 278 140 236 140 176 V 92 Z"
          fill="url(#cv-shield-body)"
          stroke="url(#cv-shield-rim)"
          strokeWidth="2"
        />

        {/* Inner machined hairline bevel */}
        <path
          d="M 230 74 L 304 104 V 174 C 304 224 272 260 230 282 C 188 260 156 224 156 174 V 104 Z"
          fill="#0E131D"
          stroke="#FFFFFF"
          strokeOpacity="0.09"
          strokeWidth="1"
        />

        {/* Subtle vertical center facet */}
        <path
          d="M 230 74 V 282"
          stroke="#FFFFFF"
          strokeOpacity="0.04"
          strokeWidth="1"
        />

        {/* Recessed padlock core */}
        <path
          d="M 206 164 V 146 C 206 132 216 122 230 122 C 244 122 254 132 254 146 V 164"
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <rect
          x="194"
          y="162"
          width="72"
          height="58"
          rx="11"
          fill="url(#cv-lock-grad)"
          stroke="#60A5FA"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        <circle cx="230" cy="186" r="7" fill="#090B10" />
        <path d="M 227 190 H 233 L 234.5 204 H 225.5 Z" fill="#090B10" />

        {/* Subtle module corner tiles */}
        <g transform="translate(46, 98)">
          <rect width="46" height="46" rx="10" fill="#131720" stroke="#FFFFFF" strokeOpacity="0.12" />
          <path d="M16 15h9l6 6v10H16V15z" fill="none" stroke="#60A5FA" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M25 15v6h6" fill="none" stroke="#60A5FA" strokeWidth="1.7" strokeLinejoin="round" />
        </g>

        <g transform="translate(368, 90)">
          <rect width="46" height="46" rx="10" fill="#131720" stroke="#FFFFFF" strokeOpacity="0.12" />
          <circle cx="20" cy="24" r="5" fill="none" stroke="#60A5FA" strokeWidth="1.7" />
          <path d="M25 24h8M30 24v4" fill="none" stroke="#60A5FA" strokeWidth="1.7" strokeLinecap="round" />
        </g>

        <g transform="translate(52, 224)">
          <rect width="46" height="46" rx="10" fill="#131720" stroke="#FFFFFF" strokeOpacity="0.12" />
          <path d="M23 14l8 3.5v6c0 5-3.4 8.7-8 10.5-4.6-1.8-8-5.5-8-10.5v-6L23 14z" fill="none" stroke="#60A5FA" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M19.5 23.5l2.5 2.5 5-5" fill="none" stroke="#60A5FA" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        <g transform="translate(364, 218)">
          <rect width="46" height="46" rx="10" fill="#131720" stroke="#FFFFFF" strokeOpacity="0.12" />
          <rect x="14" y="16" width="18" height="14" rx="2.5" fill="none" stroke="#60A5FA" strokeWidth="1.7" />
          <circle cx="19.5" cy="21.5" r="1.5" fill="#60A5FA" />
          <path d="M16 28l4.5-4 3.5 3 2.5-2.5 3.5 3.5" fill="none" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

export function LandingPage({ onSignIn, onGetStarted }) {
  const [sampleInput, setSampleInput] = useState('Q4_Security_Review.pdf');
  const [digest, setDigest] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    let active = true;
    computeSha256Hex(sampleInput || 'empty').then((hex) => {
      if (active) setDigest(hex);
    });
    return () => {
      active = false;
    };
  }, [sampleInput]);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F3F4F6] flex flex-col">
      {/* Top Bar: 3 clean zones, single-line controls */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090B10]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-[8px] bg-[#2563EB] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-white" strokeWidth={2.2} />
            </span>
            <span>CryptoVault</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faqs')}
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              FAQs
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-2 text-sm font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2 rounded-[8px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-medium text-[#9CA3AF]">
                Encrypted File Storage &middot; Controlled Sharing &middot; Integrity Verification
              </p>

              <h1
                className="font-semibold tracking-tight text-[#F3F4F6] leading-[1.1]"
                style={{
                  fontSize: 'clamp(2.35rem, 4.4vw, 3.75rem)',
                  textWrap: 'balance',
                }}
              >
                Encrypt. Secure.
                <br />
                Share with <span className="text-[#3B82F6]">Control.</span>
              </h1>

              <p className="text-base leading-relaxed text-[#9CA3AF] max-w-[52ch]">
                Store sensitive files in a persistent encrypted vault, share them with
                time-limited permissions and a separate Share Passkey, and revoke access
                the moment you decide.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('how-it-works')}
                  className="px-5 py-3 rounded-[10px] border border-white/[0.12] hover:border-white/[0.22] text-sm font-medium text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore How It Works
                </button>
              </div>

              {/* Grounded 3-item security summary box (matches reference proportion, zero fake vanity metrics) */}
              <div className="pt-4">
                <div className="inline-grid grid-cols-3 divide-x divide-white/[0.08] rounded-[12px] bg-[#0E1117] border border-white/[0.08]">
                  <div className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-[#F3F4F6] font-mono tabular-nums">AES-256</p>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">File Encryption</p>
                  </div>
                  <div className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-[#F3F4F6] font-mono tabular-nums">SHA-256</p>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">Integrity Hash</p>
                  </div>
                  <div className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-[#F3F4F6]">Instant</p>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">Access Revoke</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <VaultShieldVisual />
            </div>
          </div>
        </section>

        {/* 4-Column Capability Strip */}
        <section className="border-y border-white/[0.08] bg-[#0E1117]/60">
          <div className="max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x lg:divide-white/[0.08]">
            {TRUST_STRIP.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`flex items-center gap-3.5 ${idx > 0 ? 'lg:pl-6' : ''}`}
                >
                  <span className="w-9 h-9 rounded-[9px] bg-[#131720] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#3B82F6]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">{item.title}</p>
                    <p className="text-xs text-[#9CA3AF] truncate">{item.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works — 4-Step Flow with Connectors */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-20 lg:py-24">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-medium text-[#3B82F6] mb-2">Workflow</p>
            <h2
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
              style={{ textWrap: 'balance' }}
            >
              How It Works
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#9CA3AF]">
              Four straightforward steps from uploading a private document to sharing and revoking access.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
            {WORKFLOW_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="relative flex flex-col items-center text-center">
                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden md:block w-4 h-4 text-[#3B82F6]/60 absolute -right-6 top-5"
                    />
                  )}
                  <span className="w-12 h-12 rounded-full bg-[#0E1117] border border-white/[0.12] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-[#3B82F6]" />
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#3B82F6] mb-1">
                    Step {step.number}
                  </span>
                  <h3 className="text-base font-semibold text-[#F3F4F6]">{step.title}</h3>
                  <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Features — Asymmetric Bento Grid + Live SHA-256 Check */}
        <section id="features" className="border-t border-white/[0.08] py-20 lg:py-24">
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">Platform Architecture</p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                style={{ textWrap: 'balance' }}
              >
                Practical security across every module.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                Identity verification, encrypted storage, controlled sharing, and audit logs
                work together inside one unified workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.index}
                    className={`${item.span} rounded-[14px] bg-[#0E1117] border border-white/[0.08] p-7 flex flex-col justify-between gap-6`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
                        {item.index}
                      </span>
                      <Icon className="w-5 h-5 text-[#3B82F6] shrink-0" />
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-[#F3F4F6]">{item.title}</h3>
                      <p className="mt-2.5 text-sm text-[#9CA3AF] leading-relaxed max-w-[60ch]">
                        {item.description}
                      </p>
                    </div>

                    <p
                      className="text-xs text-[#9CA3AF] pt-4 border-t border-white/[0.06]"
                      dangerouslySetInnerHTML={{ __html: item.meta }}
                    />
                  </article>
                );
              })}
            </div>

            {/* Compact interactive SHA-256 verification demo */}
            <div className="mt-5 rounded-[14px] bg-[#0E1117] border border-white/[0.08] p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-4">
                <h3 className="text-sm font-semibold text-[#F3F4F6]">Try SHA-256 Checksum</h3>
                <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
                  Type any filename or message to compute a real browser-side SHA-256 fingerprint.
                </p>
              </div>
              <div className="lg:col-span-3">
                <input
                  type="text"
                  aria-label="Sample text for SHA-256 checksum"
                  value={sampleInput}
                  onChange={(e) => setSampleInput(e.target.value)}
                  placeholder="Enter text or filename"
                  className="w-full h-10 px-3 rounded-[8px] bg-[#131720] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="lg:col-span-5">
                <div className="px-3.5 py-2.5 rounded-[8px] bg-[#131720] border border-white/[0.08] font-mono text-xs text-[#60A5FA] break-all tabular-nums">
                  {digest || 'Computing...'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Why Choose CryptoVault Strip + About Us */}
        <section id="about" className="border-t border-white/[0.08] py-20 lg:py-24">
          <div className="max-w-6xl mx-auto px-6 space-y-16">
            {/* Horizontal strip inspired by reference 2 */}
            <div className="rounded-[14px] bg-[#0E1117] border border-white/[0.08] p-7 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-3">
                <p className="text-xs font-medium text-[#3B82F6] mb-1.5">Why Choose CryptoVault</p>
                <h2 className="text-2xl font-semibold tracking-tight text-[#F3F4F6] leading-tight">
                  Your Privacy,
                  <br />
                  Our Priority
                </h2>
              </div>
              <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 xl:divide-x xl:divide-white/[0.08]">
                {WHY_PILLARS.map((pillar, idx) => (
                  <div key={pillar.title} className={idx > 0 ? 'xl:pl-6' : ''}>
                    <h3 className="text-sm font-semibold text-[#F3F4F6]">{pillar.title}</h3>
                    <p className="mt-1.5 text-xs text-[#9CA3AF] leading-relaxed">
                      {pillar.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* About Us Editorial Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#3B82F6] mb-2">About Us</p>
                <h2
                  className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                  style={{ textWrap: 'balance' }}
                >
                  Built so private sharing stays simple and accountable.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                  Conventional file sharing often forces users to choose between
                  convenience and control: once a link leaves your inbox, you can no
                  longer tell who opens it or revoke it cleanly.
                </p>
                <p className="mt-4 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                  CryptoVault brings verified identity onboarding, encrypted cloud
                  storage, out-of-band Share Passkeys, and tamper-evident activity logs
                  together into one focused workspace for individuals and teams.
                </p>
              </div>

              <div className="lg:col-span-7 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {ABOUT_PRINCIPLES.map((item) => (
                  <div
                    key={item.title}
                    className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6"
                  >
                    <h3 className="sm:col-span-4 text-sm font-semibold text-[#F3F4F6]">
                      {item.title}
                    </h3>
                    <p className="sm:col-span-8 text-sm text-[#9CA3AF] leading-relaxed">
                      {item.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section id="faqs" className="border-t border-white/[0.08] py-20 lg:py-24">
          <div className="max-w-4xl mx-auto px-6">
            <div className="mb-10">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">FAQs</p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                style={{ textWrap: 'balance' }}
              >
                Frequently asked questions
              </h2>
              <p className="mt-2 text-sm text-[#9CA3AF]">
                Clear answers about encryption, sharing permissions, and account recovery.
              </p>
            </div>

            <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full py-5 flex items-center justify-between gap-6 text-left cursor-pointer group"
                    >
                      <span className="text-sm sm:text-base font-medium text-[#F3F4F6] group-hover:text-[#60A5FA] transition-colors">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#9CA3AF] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#3B82F6]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 pr-8 text-sm text-[#9CA3AF] leading-relaxed">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="border-t border-white/[0.08] py-16 lg:py-20">
          <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F3F4F6]">
                Ready to protect your files?
              </h2>
              <p className="mt-1.5 text-sm text-[#9CA3AF]">
                Create your verified CryptoVault account in under a minute.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 rounded-[8px] border border-white/[0.12] text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="px-5 py-2.5 rounded-[8px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <div className="flex items-center gap-2 font-medium text-[#F3F4F6]">
            <Lock className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>CryptoVault</span>
            <span className="text-[#6B7280]">&middot; Encrypt. Secure. Share.</span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faqs')}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              FAQs
            </button>
          </div>

          <p>&copy; {new Date().getFullYear()} CryptoVault. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
