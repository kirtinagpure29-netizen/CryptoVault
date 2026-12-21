import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldCheck,
  UserX,
} from 'lucide-react';

const CAPABILITIES = [
  {
    index: '01',
    title: 'Encrypted File Storage',
    description:
      'Upload documents, images, and archives into persistent MongoDB GridFS storage protected with AES-256-GCM encryption and real-time integrity roots.',
    detail: 'AES-256-GCM · MongoDB GridFS · Inline Preview',
    span: 'lg:col-span-2',
    icon: Lock,
  },
  {
    index: '02',
    title: 'Separate Share Passkeys',
    description:
      'Protect every shared file with its own out-of-band passkey so recipients never see your account password or vault master key.',
    detail: 'Scrypt-hashed · Never emailed',
    span: 'lg:col-span-1',
    icon: KeyRound,
  },
  {
    index: '03',
    title: 'Instant Revocation',
    description:
      'Cut off access to any shared file in a single click. Once revoked, even someone holding the Share Passkey is blocked immediately.',
    detail: 'Real-time kill-switch · Zero cache delay',
    span: 'lg:col-span-1',
    icon: UserX,
  },
  {
    index: '04',
    title: 'Integrity Verification & Audit History',
    description:
      'Every upload, unlock, download, and failed passkey attempt is recorded alongside SHA-256 hash checks, OTP-verified sign-in, and active session controls.',
    detail: 'SHA-256 · PBKDF2 Auth · Session Control',
    span: 'lg:col-span-2',
    icon: FileCheck2,
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Upload & Encrypt',
    description:
      'Store files in your private vault with automatic SHA-256 fingerprinting and optional AES-256-GCM passkey protection.',
  },
  {
    number: '02',
    title: 'Set Policy & Share',
    description:
      'Choose a recipient, set View Only or View & Download permissions, pick an expiry duration, and assign a separate Share Passkey.',
  },
  {
    number: '03',
    title: 'Verify or Revoke Anytime',
    description:
      'Track opens, downloads, and blocked attempts from your audit log — and revoke access instantly whenever needed.',
  },
];

const PRINCIPLES = [
  {
    title: 'Zero-Trust Access',
    text: 'Every account is verified with a 6-digit email OTP, PBKDF2-SHA256 password hashing (100,000 iterations), and revocable server-side sessions.',
  },
  {
    title: 'Out-of-Band Passkeys',
    text: 'Share Passkeys are stored only as salted scrypt hashes and are never included inside notification emails, keeping delivery and unlock channels separate.',
  },
  {
    title: 'Owner-First Control',
    text: 'Permissions, expiry windows, and instant revocation are enforced directly on the backend before any preview stream or file download is allowed.',
  },
  {
    title: 'Transparent Integrity',
    text: 'Real SHA-256 digests let senders and recipients verify stored payloads at any time without exposing sensitive cryptographic internals.',
  },
];

const FAQS = [
  {
    question: 'How does CryptoVault protect files when I share them?',
    answer:
      'When you share a file, you assign a permission policy (View Only or View & Download), set an optional expiry timer (such as 1 hour, 24 hours, 7 days, or a custom date), and protect it with a separate Share Passkey. The recipient must sign in to their verified account and enter that passkey before the backend streams the file.',
  },
  {
    question: 'Does the recipient ever see my main login or file encryption password?',
    answer:
      'No. Each share uses its own independent Share Passkey that is hashed with scrypt and a random salt before being stored. Your account password and personal file encryption passkeys are never shared with recipients or sent in emails.',
  },
  {
    question: 'What is the difference between View Only and View & Download?',
    answer:
      'View Only lets the recipient preview images, PDFs, and text files inside the CryptoVault viewer and verify file integrity, while the server strictly blocks downloads. View & Download permits both in-vault preview and downloading a copy while the grant remains active.',
  },
  {
    question: 'What happens when I revoke a shared file?',
    answer:
      'Revoking a grant immediately marks it inactive and invalidates its stored passkey hash on the server. From that moment onward, preview and download requests are rejected even if the recipient still knows the previous Share Passkey.',
  },
  {
    question: 'Do my uploaded files stay saved if I refresh or switch devices?',
    answer:
      'Yes. Uploaded files are stored permanently in MongoDB GridFS rather than temporary local memory, so your vault files remain accessible after page refreshes, server restarts, and sign-ins from any device.',
  },
  {
    question: 'Why did my OTP or share notification email arrive in Spam?',
    answer:
      'During beta hosting without a custom sending domain, mail providers like Gmail may filter automated messages to Spam. Open the email once and choose "Report not spam" so future verification codes and share alerts arrive directly in your Inbox.',
  },
  {
    question: 'What should I do if I forget my account password?',
    answer:
      'Click "Forgot password?" on the Sign In screen and enter your registered email. You will receive a single-use reset link valid for 15 minutes that opens directly to the Create a New Password screen — no old password needed. All prior sessions are signed out automatically after a reset.',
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

export function LandingPage({ onSignIn, onGetStarted }) {
  const [sampleInput, setSampleInput] = useState('Q4_Security_Review.pdf');
  const [digest, setDigest] = useState('');
  const [previewPolicy, setPreviewPolicy] = useState('view_verify');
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
      {/* Top Bar Contract: 3 zones, single-line controls */}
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
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Security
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

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="text-sm font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#9CA3AF] mb-4">
                Encrypted Storage · Out-of-Band Sharing · SHA-256 Verification
              </p>
              <h1
                className="font-semibold tracking-tight text-[#F3F4F6] leading-[1.12]"
                style={{
                  fontSize: 'clamp(2.25rem, 4.1vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Secure file storage with sharing you actually control.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[#9CA3AF] max-w-[54ch]">
                Encrypt sensitive files in a persistent cloud vault, share them with
                time-limited permissions and a separate Share Passkey, and revoke
                access instantly from one clean workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Create Vault Account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('how-it-works')}
                  className="px-4 py-3 text-sm font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  See how it works
                </button>
              </div>
            </div>

            {/* Interactive SHA-256 & Share Policy Inspector */}
            <div className="lg:col-span-6 flex items-stretch">
              <div className="w-full rounded-[14px] bg-[#0E1117] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[#F3F4F6]">
                      Live Integrity &amp; Policy Preview
                    </h2>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">
                      Real SHA-256 digest computed locally in your browser
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#3B82F6] shrink-0" />
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="cv-hero-sample"
                      className="block text-xs font-medium text-[#9CA3AF] mb-1.5"
                    >
                      Document Name or Text
                    </label>
                    <input
                      id="cv-hero-sample"
                      type="text"
                      value={sampleInput}
                      onChange={(e) => setSampleInput(e.target.value)}
                      placeholder="Type any filename or text..."
                      className="w-full h-10 px-3 rounded-[8px] bg-[#131720] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#9CA3AF] mb-1.5">
                      Computed SHA-256 Fingerprint
                    </p>
                    <div className="px-3 py-2.5 rounded-[8px] bg-[#131720] border border-white/[0.08] font-mono text-xs text-[#E5E7EB] break-all leading-relaxed tabular-nums">
                      {digest || 'Computing...'}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#9CA3AF] mb-2">
                      Recipient Permission Preset
                    </p>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#131720] border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setPreviewPolicy('view_verify')}
                        className={`px-3 py-2 text-xs font-medium rounded-[6px] transition-colors whitespace-nowrap cursor-pointer ${
                          previewPolicy === 'view_verify'
                            ? 'bg-[#2563EB] text-white'
                            : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        View Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPolicy('download_decrypt')}
                        className={`px-3 py-2 text-xs font-medium rounded-[6px] transition-colors whitespace-nowrap cursor-pointer ${
                          previewPolicy === 'download_decrypt'
                            ? 'bg-[#2563EB] text-white'
                            : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        View &amp; Download
                      </button>
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/[0.08] pt-4 grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-[#9CA3AF]">In-Vault Preview</p>
                    <p className="mt-1 font-medium text-[#F3F4F6]">Allowed</p>
                  </div>
                  <div>
                    <p className="text-[#9CA3AF]">File Download</p>
                    <p className="mt-1 font-medium text-[#F3F4F6]">
                      {previewPolicy === 'download_decrypt' ? 'Allowed' : 'Blocked'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#9CA3AF]">Revocation</p>
                    <p className="mt-1 font-medium text-[#F3F4F6]">Instant</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities — Asymmetric Bento Grid */}
        <section
          id="capabilities"
          className="border-t border-white/[0.08] py-20 lg:py-24"
        >
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">Platform Security</p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                style={{ textWrap: 'balance' }}
              >
                Four integrated modules built around practical security.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                From verified sign-in to encrypted storage, controlled sharing, and
                post-share auditing, every step is enforced server-side.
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
                      <h3 className="text-lg font-semibold text-[#F3F4F6]">
                        {item.title}
                      </h3>
                      <p className="mt-2.5 text-sm text-[#9CA3AF] leading-relaxed max-w-[60ch]">
                        {item.description}
                      </p>
                    </div>
                    <p className="text-xs text-[#9CA3AF] pt-4 border-t border-white/[0.06]">
                      {item.detail}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-t border-white/[0.08] py-20 lg:py-24"
        >
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">Workflow</p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                style={{ textWrap: 'balance' }}
              >
                Simple to share. Impossible to lose control over.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="pt-5 border-t border-white/[0.12] flex flex-col gap-3"
                >
                  <span className="text-xs font-mono tabular-nums text-[#3B82F6]">
                    {step.number}
                  </span>
                  <h3 className="text-base font-semibold text-[#F3F4F6]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#9CA3AF] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About Us */}
        <section
          id="about"
          className="border-t border-white/[0.08] py-20 lg:py-24"
        >
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#3B82F6] mb-2">About Us</p>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F4F6]"
                style={{ textWrap: 'balance' }}
              >
                Built to make strong file security effortless for everyday teams.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                Most file-sharing platforms force an uncomfortable choice: share a link
                and lose control forever, or wrestle with confusing encryption tools.
                CryptoVault was designed to remove that trade-off.
              </p>
              <p className="mt-4 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                Combining verified identity management, permanent cloud storage,
                out-of-band Share Passkeys, and tamper-evident audit logs, our platform
                gives students, professionals, and teams complete ownership over who
                sees their files and for how long.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {PRINCIPLES.map((item) => (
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
        </section>

        {/* FAQs */}
        <section
          id="faqs"
          className="border-t border-white/[0.08] py-20 lg:py-24"
        >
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
                Straightforward answers about encryption, sharing permissions, and account recovery.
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
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              Security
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

          <p>© {new Date().getFullYear()} CryptoVault. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
