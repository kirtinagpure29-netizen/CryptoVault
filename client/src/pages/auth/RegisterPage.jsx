import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout.jsx';
import { Button, Input } from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function RegisterPage({ onNavigateAuth, onBackHome, onRegisterSuccess }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const checks = useMemo(
    () => [
      { label: 'At least 8 characters', passed: password.length >= 8 },
      { label: 'Contains uppercase letter', passed: /[A-Z]/.test(password) },
      { label: 'Contains number or symbol', passed: /[\d\W]/.test(password) },
    ],
    [password]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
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
      title="Create your CryptoVault account"
      subtitle="Credentials are hashed server-side using PBKDF2-SHA256 before verification."
      footer={
        <span>
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="font-semibold text-[#06B6D4] hover:text-[#A855F7] transition-colors cursor-pointer"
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
          placeholder="Kirti Nagpure"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          leftIcon={<User className="w-4 h-4" />}
        />

        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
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
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-[31px] text-[#A1A1B8] hover:text-[#F3F4F6] transition-colors cursor-pointer p-1"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>

        <ul className="space-y-1.5 pt-0.5">
          {checks.map((item) => (
            <li
              key={item.label}
              className={`flex items-center gap-2 text-xs transition-colors ${
                item.passed ? 'text-[#06B6D4]' : 'text-[#A1A1B8]'
              }`}
            >
              <Check
                className={`w-3.5 h-3.5 shrink-0 ${
                  item.passed ? 'text-[#06B6D4]' : 'text-[#767693]'
                }`}
              />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>

        <Input
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          leftIcon={<Lock className="w-4 h-4" />}
        />

        <label className="flex items-start gap-2.5 text-xs text-[#A1A1B8] cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded border-[rgba(168,85,247,0.35)] bg-[#1B1C2E] accent-[#A855F7] cursor-pointer shrink-0"
          />
          <span className="leading-relaxed">
            I agree to the CryptoVault zero-trust security policy and encrypted data terms.
          </span>
        </label>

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
          iconRight={<ArrowRight className="w-4 h-4" />}
          className="w-full mt-2"
        >
          Create Account
        </Button>
      </form>
    </AuthLayout>
  );
}
