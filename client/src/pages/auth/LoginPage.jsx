import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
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
    const isHandle = /^[a-z0-9._]{3,24}$/i.test(cleanEmail.replace(/^@+/, ''));
    if (!EMAIL_REGEX.test(cleanEmail) && !isHandle) {
      setError('Enter a valid email address or @username.');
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
      subtitle="Sign in to your CryptoVault account."
      footer={
        <span>
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('register')}
            className="font-medium text-[#3B82F6] hover:text-[#2563EB] transition-colors cursor-pointer"
          >
            Create an account
          </button>
        </span>
      }
    >
      {!hasUsers && (
        <div className="mb-4 rounded-[10px] bg-[#2563EB]/10 border border-[#2563EB]/25 px-3.5 py-2.5 text-xs text-[#60A5FA] leading-relaxed">
          No account registered yet.{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('register')}
            className="underline underline-offset-2 font-medium hover:opacity-80 transition-opacity cursor-pointer"
          >
            Create the first account
          </button>{' '}
          to get started.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email or @username"
          type="text"
          autoComplete="username"
          placeholder="name@company.com or @username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
          className="h-11"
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
            className="h-11 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-[33px] text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors cursor-pointer p-1"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(e) => setRememberDevice(e.target.checked)}
              className="w-4 h-4 rounded border-white/20 bg-[#0E1117] accent-[#2563EB] cursor-pointer"
            />
            <span>Remember this device</span>
          </label>

          <button
            type="button"
            onClick={() => onNavigateAuth('forgot-password')}
            className="text-xs font-medium text-[#3B82F6] hover:text-[#2563EB] transition-colors cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        {error && (
          <div
            className="flex items-start gap-2 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/25 px-3.5 py-2.5 text-xs text-[#EF4444]"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSubmitting}
          iconRight={<ArrowRight className="w-4 h-4" />}
          className="w-full mt-2"
        >
          Sign In
        </Button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;