import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Copy,
  FileKey2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Upload,
  UserX,
  X,
} from 'lucide-react';

const TRUST_STRIP = [
  { icon: Lock, title: 'Private Encryption', subtitle: 'Your files stay protected' },
  { icon: KeyRound, title: 'Separate Passkey', subtitle: 'Safe sharing without risk' },
  { icon: ShieldCheck, title: 'Tamper Check', subtitle: 'Verify files anytime' },
  { icon: UserX, title: 'Instant Revoke', subtitle: 'Remove access in one click' },
];

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Upload',
    description: 'Add your documents, images, or archives to your private vault.',
    icon: Upload,
  },
  {
    number: '02',
    title: 'Set Permissions',
    description: 'Pick View Only or View & Download, choose a time limit, and add an optional share passkey.',
    icon: FileKey2,
  },
  {
    number: '03',
    title: 'Share Safely',
    description: 'Share directly by @username or via email without sharing your login password.',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Manage or Revoke',
    description: 'Track opens and remove access anytime with a single click.',
    icon: UserX,
  },
];

const WHY_PILLARS = [
  { title: 'Complete Privacy', text: 'Your main password is never shared with anyone.' },
  { title: 'Full Control', text: 'Choose who views, downloads, and for how long.' },
  { title: 'Easy Verification', text: 'Confirm files have not been altered or tampered with.' },
  { title: 'Simple to Use', text: 'Clean security tools anyone can understand immediately.' },
];

const TEAM_MEMBERS = [
  {
    initials: 'KN',
    name: 'Kirti Nagpure',
    role: 'Project, Auth & Platform Lead',
    summary: 'Authentication, @username identity & sharing, OTP-locked Passkey Vault, UI/UX, security hardening, and live deployment.',
  },
  {
    initials: 'MM',
    name: 'Mansi More',
    role: 'Encrypted Storage Lead',
    summary: 'File encryption, uploads, vault management, and Google Drive backup.',
  },
  {
    initials: 'VM',
    name: 'Varsha Mhais',
    role: 'File Sharing Lead',
    summary: 'Email access links, sharing permissions, link expiration, access history, and instant revocation.',
  },
  {
    initials: 'VL',
    name: 'Vaibhavi Lokhande',
    role: 'Security & Integrity Lead',
    summary: 'Audit tracking, tamper verification, and blockchain-backed integrity checks.',
  },
];

const FAQS = [
  {
    question: 'How does file sharing work in CryptoVault?',
    answer:
      'Pick a file, choose a recipient by @username or email, set View Only or View & Download permissions, and choose how long access lasts. Direct @username shares open inside the recipient account, and email shares use a separate temporary passkey.',
  },
  {
    question: 'Does the recipient ever see my main account password?',
    answer:
      'No. Shared files never expose your personal login credentials. Email shares use their own separate temporary passkey.',
  },
  {
    question: 'What is the difference between View Only and View & Download?',
    answer:
      'View Only lets the recipient preview the file inside CryptoVault while downloads stay blocked. View & Download allows both previewing and saving a copy.',
  },
  {
    question: 'Can I stop someone from accessing a file after sharing it?',
    answer:
      'Yes. Click Revoke anytime and access stops immediately — even if the recipient still knows the share passkey.',
  },
  {
    question: 'What if I forget my account password?',
    answer:
      'Click "Forgot password?" on the Sign In page and enter your email. We send a one-time reset link straight to your inbox.',
  },
];

const CONTACT_EMAIL = 'cryptovaultteam4@gmail.com';

const TRUST_CONTENT = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Information We Store',
        body: 'When you create an account, we store your full name, @username, email address, hashed password (PBKDF2-SHA256), and optional profile details. Files you upload are encrypted with AES-256-GCM before storage.',
      },
      {
        heading: 'Passkey Vault & Security',
        body: 'Entries stored in your Passkey Vault are encrypted with AES-256-GCM and locked behind a one-time email verification code (OTP). Session cookies are HttpOnly and protected with HTTPS security headers.',
      },
      {
        heading: 'Third-Party Services',
        body: 'Verification codes, login alerts, and share emails are delivered via Brevo. If you voluntarily connect Google Drive, encrypted copies of your chosen files are uploaded to your own Drive account. Integrity hashes can be recorded on the Ethereum Sepolia test network when configured (no file contents are ever placed on-chain).',
      },
      {
        heading: 'Your Control & Deletion',
        body: 'You can revoke any shared file link immediately and permanently delete your account from Settings. Deleting your account removes your authentication record and active sessions.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Acceptable Use',
        body: 'You agree to use CryptoVault only for lawful purposes and only upload or share files you own or have permission to distribute.',
      },
      {
        heading: 'Account Responsibility',
        body: 'Keep your login password and email account secure. You are responsible for access granted through your account, including any @username or email share links you create.',
      },
      {
        heading: 'Access Control & Availability',
        body: 'CryptoVault is provided as an academic software prototype without uptime or data-loss warranties. Please maintain independent backups of critical files.',
      },
      {
        heading: 'Changes to These Terms',
        body: 'We may update these terms as the platform evolves. Continued use of CryptoVault after updates indicates acceptance of the revised terms.',
      },
    ],
  },
};

function TrustModal({ activeDoc, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!activeDoc) return null;

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-[14px] bg-[#131720] border border-white/[0.10] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#131720]">
          <div>
            <h3 className="text-base font-semibold text-[#F3F4F6]">
              {activeDoc === 'contact' ? 'Contact CryptoVault' : TRUST_CONTENT[activeDoc].title}
            </h3>
            {activeDoc !== 'contact' && (
              <p className="text-xs text-[#9CA3AF] mt-0.5">{TRUST_CONTENT[activeDoc].updated}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5 text-sm leading-relaxed text-[#9CA3AF]">
          {activeDoc === 'contact' ? (
            <>
              <p>
                Have a question about CryptoVault, found a bug, or need help with your account?
                Reach out to our team directly.
              </p>
              <div className="rounded-[10px] bg-[#0E1117] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-[#3B82F6] shrink-0" />
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-sm font-medium text-[#F3F4F6] hover:text-[#60A5FA] truncate"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={copyEmail}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#131720] border border-white/[0.10] text-xs font-medium text-[#F3F4F6] hover:bg-white/[0.06] cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-xs text-[#6B7280]">
                Built by Kirti Nagpure, Mansi More, Varsha Mhais, and Vaibhavi Lokhande.
              </p>
            </>
          ) : (
            TRUST_CONTENT[activeDoc].sections.map((section) => (
              <div key={section.heading} className="space-y-1.5">
                <h4 className="text-sm font-semibold text-[#F3F4F6]">{section.heading}</h4>
                <p>{section.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function VaultShieldVisual() {
  return (
    <div className="relative w-full max-w-[440px] mx-auto flex items-center justify-center select-none">
      <div
        aria-hidden="true"
        className="absolute inset-8 rounded-full opacity-25 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #2563EB 0%, transparent 70%)' }}
      />

      <svg
        viewBox="0 0 460 400"
        className="relative w-full h-auto"
        role="img"
        aria-label="CryptoVault security shield illustration"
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

        <ellipse cx="230" cy="332" rx="152" ry="30" fill="url(#cv-platform)" />
        <ellipse cx="230" cy="332" rx="126" ry="21" fill="none" stroke="#3B82F6" strokeOpacity="0.28" strokeWidth="1" />
        <ellipse cx="230" cy="332" rx="86" ry="13" fill="none" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="1" />

        <circle cx="230" cy="176" r="132" fill="none" stroke="#FFFFFF" strokeOpacity="0.05" strokeWidth="1" strokeDasharray="3 7" />

        <path
          d="M 230 56 L 320 92 V 176 C 320 236 281 278 230 302 C 179 278 140 236 140 176 V 92 Z"
          fill="url(#cv-shield-body)"
          stroke="url(#cv-shield-rim)"
          strokeWidth="2"
        />
        <path
          d="M 230 74 L 304 104 V 174 C 304 224 272 260 230 282 C 188 260 156 224 156 174 V 104 Z"
          fill="#0E131D"
          stroke="#FFFFFF"
          strokeOpacity="0.09"
          strokeWidth="1"
        />
        <path d="M 230 74 V 282" stroke="#FFFFFF" strokeOpacity="0.04" strokeWidth="1" />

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
  const [openFaq, setOpenFaq] = useState(0);
  const [trustDoc, setTrustDoc] = useState(null);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F3F4F6] flex flex-col">
      {/* Header */}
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
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1
                className="font-semibold tracking-tight text-[#F3F4F6] leading-[1.1]"
                style={{
                  fontSize: 'clamp(2.4rem, 4.5vw, 3.75rem)',
                  textWrap: 'balance',
                }}
              >
                Encrypt. Secure.
                <br />
                Share with <span className="text-[#3B82F6]">Control.</span>
              </h1>

              <p className="text-base leading-relaxed text-[#9CA3AF] max-w-[48ch]">
                Keep your private files locked safely, share directly by @username or
                via email with a separate passkey, and revoke access anytime.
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
                  How It Works
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <VaultShieldVisual />
            </div>
          </div>
        </section>

        {/* Feature Strip */}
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

        {/* How It Works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-20 lg:py-24">
          <div className="text-center max-w-xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]">
              How It Works
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#9CA3AF]">
              Simple steps to store, share, and protect your files.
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
                    {step.number}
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

        {/* About Us */}
        <section id="about" className="border-t border-white/[0.08] py-20 lg:py-24">
          <div className="max-w-6xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">About Us</p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                style={{ textWrap: 'balance' }}
              >
                Your privacy, your control.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                CryptoVault was built to make private file storage and sharing simple.
                Instead of losing track of files once you send them, you always decide
                who can open them, what they can do, and when access ends.
              </p>
            </div>

            <div className="rounded-[14px] bg-[#0E1117] border border-white/[0.08] p-7 lg:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x lg:divide-white/[0.08]">
              {WHY_PILLARS.map((pillar, idx) => (
                <div key={pillar.title} className={idx > 0 ? 'lg:pl-6' : ''}>
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">{pillar.title}</h3>
                  <p className="mt-1.5 text-xs text-[#9CA3AF] leading-relaxed">
                    {pillar.text}
                  </p>
                </div>
              ))}
            </div>

            {/* Meet the Team */}
            <div className="space-y-6">
              <div>
                <p className="text-xs font-medium text-[#3B82F6] mb-1.5">Built By</p>
                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F3F4F6]">
                  Meet the Team
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {TEAM_MEMBERS.map((member) => (
                  <div
                    key={member.name}
                    className="rounded-[12px] bg-[#0E1117] border border-white/[0.08] p-5 flex flex-col gap-3"
                  >
                    <div className="w-10 h-10 rounded-[10px] bg-[#2563EB]/15 border border-[#2563EB]/30 flex items-center justify-center text-xs font-semibold text-[#60A5FA]">
                      {member.initials}
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#F3F4F6]">{member.name}</p>
                      <p className="text-xs font-medium text-[#60A5FA]">{member.role}</p>
                      <p className="text-xs text-[#9CA3AF] leading-relaxed pt-1">{member.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section id="faqs" className="border-t border-white/[0.08] py-20 lg:py-24">
          <div className="max-w-3xl mx-auto px-6">
            <div className="mb-10">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">FAQs</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]">
                Frequently asked questions
              </h2>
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
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <div className="flex items-center gap-2 font-medium text-[#F3F4F6]">
            <Lock className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>CryptoVault</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
              How It Works
            </button>
            <button type="button" onClick={() => scrollToSection('about')} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
              About Us
            </button>
            <button type="button" onClick={() => scrollToSection('faqs')} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
              FAQs
            </button>
            <button type="button" onClick={() => setTrustDoc('privacy')} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setTrustDoc('terms')} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
              Terms
            </button>
            <button type="button" onClick={() => setTrustDoc('contact')} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
              Contact
            </button>
          </div>

          <p>&copy; {new Date().getFullYear()} CryptoVault</p>
        </div>
      </footer>

      <TrustModal activeDoc={trustDoc} onClose={() => setTrustDoc(null)} />
    </div>
  );
}

export default LandingPage;
