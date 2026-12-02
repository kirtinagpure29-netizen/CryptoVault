import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout.jsx';
import { Button, Input } from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function ForgotPasswordPage({ onNavigateAuth, onBackHome }) {
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewToken, setPreviewToken] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState('request'); // 'request' | 'reset' | 'done'

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter the email address associated with your account.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const result = await member1Api.forgotPassword({ email: email.trim() });
      setPreviewToken(result.previewResetToken || '');
      if (result.previewResetToken) {
        setResetToken(result.previewResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(err.message || 'Unable to process recovery request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetToken.trim() || newPassword.length < 8) {
      setError('Valid recovery token and 8+ character password are required.');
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
      setError(err.message || 'Password reset failed.');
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
          ? 'Set a new password'
          : 'Reset your password'
      }
      subtitle={
        step === 'done'
          ? 'Your PBKDF2-SHA256 credentials have been rotated. You can now sign in.'
          : step === 'reset'
          ? `Enter the recovery token issued for ${email} along with your new password.`
          : 'Enter your registered email address to generate a time-limited recovery token.'
      }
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
            Request Recovery Token
          </Button>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          {previewToken && (
            <div className="p-3.5 rounded-[12px] bg-[#11121F]/70 border border-[rgba(6,182,212,0.28)] text-xs text-[#A1A1B8]">
              Local preview recovery token pre-filled for verification.
            </div>
          )}

          <Input
            label="Recovery Token"
            value={resetToken}
            onChange={(e) => setResetToken(e.target.value)}
            leftIcon={<KeyRound className="w-4 h-4" />}
            placeholder="Paste recovery token"
          />

          <Input
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
            placeholder="8+ chars, uppercase & number/symbol"
          />

          {error && (
            <p className="text-xs text-[#D946EF]" role="alert">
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
            Update Password
          </Button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-5">
          <div className="p-4 rounded-[12px] bg-[#11121F]/70 border border-[rgba(6,182,212,0.28)] flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#06B6D4] shrink-0 mt-0.5" />
            <p className="text-xs text-[#A1A1B8] leading-relaxed">
              All previous active sessions have been revoked for security. Sign in with your new password.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => onNavigateAuth('login')}
          >
            Return to Sign In
          </Button>
        </div>
      )}
    </AuthLayout>
  );
}
