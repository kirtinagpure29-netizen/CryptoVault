import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout.jsx';
import { Button, Input } from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function ForgotPasswordPage({ onNavigateAuth, onBackHome, initialResetToken = '' }) {
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [step, setStep] = useState(initialResetToken ? 'reset' : 'request'); // 'request' | 'sent' | 'reset' | 'done'

  useEffect(() => {
    if (initialResetToken) {
      setResetToken(initialResetToken);
      setStep('reset');
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [initialResetToken]);

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter the email address associated with your account.');
      return;
    }

    setError('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      await member1Api.forgotPassword({ email: cleanEmail });
      setStep('sent');
    } catch (err) {
      setError(err.message || 'Unable to send reset link. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) return;
    setError('');
    setInfoMsg('');
    setIsResending(true);
    try {
      await member1Api.forgotPassword({ email: cleanEmail });
      setInfoMsg('A fresh reset link has been sent. Please check your inbox and spam folder.');
    } catch (err) {
      setError(err.message || 'Could not resend reset link.');
    } finally {
      setIsResending(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetToken.trim()) {
      setError('This reset link is invalid or incomplete. Request a new link.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await member1Api.resetPassword({
        token: resetToken.trim(),
        newPassword,
      });
      setStep('done');
    } catch (err) {
      setError(err.message || 'This reset link is invalid or has expired.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      onBackHome={onBackHome}
      title={
        step === 'done'
          ? 'Password updated'
          : step === 'reset'
          ? 'Create a new password'
          : step === 'sent'
          ? 'Check your email'
          : 'Forgot your password?'
      }
      subtitle={
        step === 'done'
          ? 'Your password has been changed successfully. You can now sign in.'
          : step === 'reset'
          ? 'Choose a strong password that you have not used before.'
          : step === 'sent'
          ? `If an account exists for ${email}, we sent a password reset link.`
          : 'Enter your registered email address and we will send you a secure reset link.'
      }
      footer={
        <button
          type="button"
          onClick={() => onNavigateAuth('login')}
          className="inline-flex items-center gap-1.5 font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </button>
      }
    >
      {step === 'request' && (
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="w-4 h-4" />}
            error={error}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSubmitting}
            className="w-full"
          >
            Send Reset Link
          </Button>
        </form>
      )}

      {step === 'sent' && (
        <div className="space-y-4">
          <div className="p-4 rounded-[12px] bg-[#0E1117]/70 border border-white/[0.10] flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-[#9CA3AF] leading-relaxed">
              <p className="font-medium text-[#F3F4F6]">Open the email and click Reset Password</p>
              <p>The link expires in 15 minutes for your security. Check your spam or junk folder if you do not see it.</p>
            </div>
          </div>

          {infoMsg && <p className="text-xs text-emerald-400">{infoMsg}</p>}
          {error && (
            <p className="text-xs text-[#EF4444]" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              loading={isResending}
              onClick={handleResend}
              className="w-full"
            >
              Resend Reset Link
            </Button>
            <button
              type="button"
              onClick={() => {
                setStep('request');
                setInfoMsg('');
                setError('');
              }}
              className="text-xs font-medium text-[#3B82F6] hover:underline py-1 cursor-pointer"
            >
              Use a different email address
            </button>
          </div>
        </div>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#9CA3AF]">New Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-11 pl-10 pr-10 rounded-[10px] bg-[#0E1117] border border-white/[0.10] text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Input
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
            placeholder="Re-enter your new password"
          />

          {error && (
            <p className="text-xs text-[#EF4444]" role="alert">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={isSubmitting}
            className="w-full"
          >
            Reset Password
          </Button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-5">
          <div className="p-4 rounded-[12px] bg-[#0E1117]/70 border border-white/[0.10] flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              For your security, all previous active sessions have been signed out. Please sign in with your new password.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => onNavigateAuth('login')}
          >
            Sign In
          </Button>
        </div>
      )}
    </AuthLayout>
  );
}
