import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout.jsx';
import { Button, Input } from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function LoginPage({
  hasUsers,
  onNavigateAuth,
  onBackHome,
  onLoginSuccess,
  onRequireVerification,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError('Enter a valid email address (e.g., name@domain.com).');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const result = await member1Api.login({
        email: cleanEmail,
        password,
      });
      onLoginSuccess(result);
    } catch (err) {
      if (err.payload?.requiresVerification) {
        onRequireVerification(err.payload.email, '');
        return;
      }
      setError(err.message || 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      activeTab="login"
      onNavigateAuth={onNavigateAuth}
      onBackHome={onBackHome}
      title="Welcome back"
      subtitle="Enter your registered credentials to unlock your CryptoVault dashboard."
      footer={
        <span>
          New to CryptoVault?{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('register')}
            className="font-semibold text-[#06B6D4] hover:text-[#A855F7] transition-colors cursor-pointer"
          >
            Create an account
          </button>
        </span>
      }
    >
      {!hasUsers && (
        <p className="mb-4 text-xs text-[#06B6D4] leading-relaxed">
          No workspace account registered yet.{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('register')}
            className="underline underline-offset-2 font-semibold hover:text-[#A855F7] transition-colors cursor-pointer"
          >
            Create the first account
          </button>{' '}
          to initialize access.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
          className="h-11 bg-[#11121F]/80"
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
            className="h-11 bg-[#11121F]/80 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-[33px] text-[#A1A1B8] hover:text-[#F3F4F6] transition-colors cursor-pointer p-1"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#A1A1B8] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(e) => setRememberDevice(e.target.checked)}
              className="w-4 h-4 rounded border-[rgba(168,85,247,0.35)] bg-[#11121F] accent-[#A855F7] cursor-pointer"
            />
            <span>Remember this device</span>
          </label>

          <button
            type="button"
            onClick={() => onNavigateAuth('forgot-password')}
            className="text-xs font-medium text-[#A855F7] hover:text-[#D946EF] transition-colors cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        {error && (
          <p className="text-xs text-[#D946EF] pt-1" role="alert">
            {error}
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSubmitting}
          iconRight={<ArrowRight className="w-4 h-4" />}
          className="w-full mt-2"
        >
          Sign In to Workspace
        </Button>
      </form>
    </AuthLayout>
  );
}