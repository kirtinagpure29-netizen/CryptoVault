import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout.jsx';
import { Button } from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function EmailVerificationPage({
  email,
  initialPreviewOtp = '',
  onNavigateAuth,
  onBackHome,
  onVerified,
}) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [previewOtp, setPreviewOtp] = useState(initialPreviewOtp);
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resentNotice, setResentNotice] = useState(false);

  useEffect(() => {
    setPreviewOtp(initialPreviewOtp);
  }, [initialPreviewOtp]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleDigitChange = (index, value) => {
    const cleaned = value.replace(/\D/g, '').slice(-1);
    const updated = [...digits];
    updated[index] = cleaned;
    setDigits(updated);
    setError('');

    if (cleaned && index < 5) {
      const nextEl = document.getElementById(`otp-digit-${index + 1}`);
      nextEl?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      const prevEl = document.getElementById(`otp-digit-${index - 1}`);
      prevEl?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const nextDigits = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    setDigits(nextDigits);
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < 6) {
      setError('Enter the complete 6-digit verification code.');
      return;
    }

    setError('');
    setIsVerifying(true);
    try {
      const result = await member1Api.verifyEmail({ email, code });
      onVerified(result);
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    try {
      const result = await member1Api.resendOtp({ email });
      setPreviewOtp(result.previewOtp || '');
      setCooldown(30);
      setResentNotice(true);
      setTimeout(() => setResentNotice(false), 3000);
    } catch (err) {
      setError(err.message || 'Unable to resend code.');
    }
  };

  return (
    <AuthLayout
      onBackHome={onBackHome}
      title="Verify your email address"
      subtitle={`Enter the 6-digit verification code issued for ${email} to activate your account.`}
      footer={
        <button
          type="button"
          onClick={() => onNavigateAuth('login')}
          className="inline-flex items-center gap-1.5 font-medium text-[#A1A1B8] hover:text-[#F3F4F6] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </button>
      }
    >
      <form onSubmit={handleVerify} className="space-y-5">
        <div className="p-3.5 rounded-[12px] bg-[#11121F]/70 border border-[rgba(168,85,247,0.22)] space-y-1.5">
          <div className="flex items-center gap-3">
            <MailCheck className="w-5 h-5 text-[#06B6D4] shrink-0" />
            <span className="text-xs text-[#A1A1B8] truncate">
              Target inbox:{' '}
              <strong className="text-[#F3F4F6] font-medium">{email}</strong>
            </span>
          </div>
          {previewOtp && (
            <p className="text-xs text-[#06B6D4] pl-8 tabular-data">
              Dev preview code: <strong>{previewOtp}</strong>
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#F3F4F6] mb-2">
            Verification Code
          </label>
          <div className="grid grid-cols-6 gap-2.5">
            {digits.map((digit, index) => (
              <input
                key={index}
                id={`otp-digit-${index}`}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                aria-label={`Verification digit ${index + 1}`}
                className="h-12 w-full rounded-[10px] bg-[#1B1C2E] border border-[rgba(168,85,247,0.28)] text-center text-lg font-semibold tabular-data text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#A855F7]/45 focus:border-[#A855F7] transition-all"
              />
            ))}
          </div>
          {error && (
            <p className="mt-2 text-xs text-[#D946EF]" role="alert">
              {error}
            </p>
          )}
        </div>

        {resentNotice && (
          <div className="flex items-center gap-2 text-xs text-[#06B6D4]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>A fresh 6-digit code has been issued.</span>
          </div>
        )}

        <div className="space-y-3">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isVerifying}
            className="w-full"
          >
            Verify & Continue
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={cooldown > 0}
            onClick={handleResend}
            icon={<RefreshCw className="w-3.5 h-3.5 text-[#06B6D4]" />}
            className="w-full"
          >
            {cooldown > 0
              ? `Resend Code in ${cooldown}s`
              : 'Resend Verification Code'}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
