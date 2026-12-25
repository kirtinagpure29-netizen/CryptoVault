import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout.jsx';
import { Button, Input } from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function RegisterPage({ onNavigateAuth, onBackHome, onRegisterSuccess }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const checks = useMemo(
    () => [
      { label: '8+ chars', passed: password.length >= 8 },
      { label: 'Uppercase', passed: /[A-Z]/.test(password) },
      { label: 'Number / symbol', passed: /[\d\W]/.test(password) },
    ],
    [password]
  );

  const passedCount = checks.filter((c) => c.passed).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();
    if (!/^[a-z0-9._]{3,24}$/.test(cleanUsername)) {
      setError('Username must be 3-24 characters (letters, numbers, dots, underscores).');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (checks.some((c) => !c.passed)) {
      setError('Please meet all password strength requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreedTerms) {
      setError('Accept the security policy to continue.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const result = await member1Api.register({
        fullName: fullName.trim(),
        username: cleanUsername,
        email: email.trim(),
        password,
      });
      onRegisterSuccess(result.email, result.previewOtp || '');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      activeTab="register"
      onNavigateAuth={onNavigateAuth}
      onBackHome={onBackHome}
      title="Create your account"
      subtitle="Your password is salted and hashed server-side using PBKDF2-SHA256."
      footer={
        <span>
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="font-semibold text-[#3B82F6] hover:text-[#3B82F6] transition-colors cursor-pointer"
          >
            Sign in
          </button>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full Name"
          type="text"
          autoComplete="name"
          placeholder="Enter your full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          leftIcon={<User className="w-4 h-4" />}
          className="h-11 bg-[#0E1117]/80"
        />
        <Input
          label="Username (for login & in-app sharing)"
          type="text"
          autoComplete="username"
          placeholder="e.g. kirti.nagpure"
          value={username}
          onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9._@]/g, '').toLowerCase())}
          required
        />

        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
          className="h-11 bg-[#0E1117]/80"
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
            className="h-11 bg-[#0E1117]/80 pr-10"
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

        {/* 3-Segment Neon Password Strength Meter */}
        <div className="space-y-2 pt-0.5">
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((idx) => {
              const filled = idx < passedCount;
              const barColor =
                passedCount === 3
                  ? 'bg-[#3B82F6]'
                  : passedCount === 2
                  ? 'bg-[#3B82F6]'
                  : 'bg-[#EF4444]';
              return (
                <div
                  key={idx}
                  className={`h-1.5 rounded-full transition-colors duration-200 ${
                    filled ? barColor : 'bg-[#0E1117]'
                  }`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {checks.map((item) => (
              <span
                key={item.label}
                className={`inline-flex items-center gap-1 text-[11px] transition-colors ${
                  item.passed ? 'text-[#3B82F6]' : 'text-[#9CA3AF]'
                }`}
              >
                <Check
                  className={`w-3 h-3 shrink-0 ${
                    item.passed ? 'text-[#3B82F6]' : 'text-[#767693]'
                  }`}
                />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        </div>

        <Input
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          leftIcon={<Lock className="w-4 h-4" />}
          className="h-11 bg-[#0E1117]/80"
        />

        <label className="flex items-start gap-2.5 text-xs text-[#9CA3AF] cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded border-white/[0.08] bg-[#0E1117] accent-[#3B82F6] cursor-pointer shrink-0"
          />
          <span className="leading-relaxed">
            I agree to the CryptoVault zero-trust security policy and encrypted data terms.
          </span>
        </label>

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
          iconRight={<ArrowRight className="w-4 h-4" />}
          className="w-full mt-2"
        >
          Create Account
        </Button>
      </form>
    </AuthLayout>
  );
}

