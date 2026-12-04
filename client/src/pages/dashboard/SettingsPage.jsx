import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Lock } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
} from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

function ToggleSwitch({ checked, onToggle, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] ${
        checked
          ? 'bg-gradient-to-r from-[#A855F7] to-[#D946EF] border-transparent shadow-[0_0_14px_-2px_rgba(168,85,247,0.6)]'
          : 'bg-[#11121F] border-[rgba(168,85,247,0.32)]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-[#F3F4F6] transition-transform duration-200 mt-[3px] ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function SettingsPage({
  settings,
  onSettingsUpdated,
  onPasswordChanged,
  onAccountDeleted,
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [prefsSaved, setPrefsSaved] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setPasswordError('');
    setIsUpdatingPassword(true);
    try {
      await member1Api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
      onPasswordChanged();
      setTimeout(() => setPasswordSaved(false), 3000);
    } catch (err) {
      setPasswordError(err.message || 'Unable to update password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleToggleSetting = async (patch) => {
    try {
      const result = await member1Api.updateSettings(patch);
      onSettingsUpdated(result);
    } catch {
      // handled silently if offline
    }
  };

  const handleSavePreferences = async () => {
    setIsSavingPrefs(true);
    try {
      const result = await member1Api.updateSettings(settings);
      onSettingsUpdated(result);
      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 2500);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleDeleteConfirm = async () => {
    await member1Api.deleteAccount();
    setDeleteModalOpen(false);
    onAccountDeleted();
  };

  return (
    <div className="space-y-6 cv-animate-in">
      <PageHeader
        kicker="Account Security & Preferences"
        title="Settings"
        description="Update your PBKDF2-SHA256 password, configure two-factor authentication, and manage notification rules."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card
          title="Change Password"
          subtitle="Use a strong passphrase with uppercase letters and numbers or symbols."
        >
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              placeholder="Enter current password"
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              leftIcon={<KeyRound className="w-4 h-4" />}
              placeholder="Minimum 8 characters"
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              leftIcon={<KeyRound className="w-4 h-4" />}
              placeholder="Repeat new password"
            />

            {passwordError && (
              <p className="text-xs text-[#D946EF]">{passwordError}</p>
            )}

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="text-xs text-[#06B6D4] flex items-center gap-1.5 min-h-[20px]">
                {passwordSaved && (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Password updated.</span>
                  </>
                )}
              </div>
              <Button
                type="submit"
                variant="primary"
                loading={isUpdatingPassword}
              >
                Update Password
              </Button>
            </div>
          </form>
        </Card>

        <Card
          title="Security & Notifications"
          subtitle="Control multi-factor verification and session timeout preferences."
          footer={
            <>
              <div className="text-xs text-[#06B6D4] flex items-center gap-1.5 min-h-[20px]">
                {prefsSaved && (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Preferences saved.</span>
                  </>
                )}
              </div>
              <Button
                variant="primary"
                loading={isSavingPrefs}
                onClick={handleSavePreferences}
              >
                Save Preferences
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Two-Factor Authentication (2FA)
                </p>
                <p className="text-xs text-[#A1A1B8] mt-0.5">
                  Require a verification code on every new device login.
                </p>
              </div>
              <ToggleSwitch
                label="Toggle Two-Factor Authentication"
                checked={settings.twoFactorEnabled}
                onToggle={() =>
                  handleToggleSetting({
                    twoFactorEnabled: !settings.twoFactorEnabled,
                  })
                }
              />
            </div>

            <div className="pt-4 border-t border-[rgba(168,85,247,0.14)] flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Login Alert Emails
                </p>
                <p className="text-xs text-[#A1A1B8] mt-0.5">
                  Receive an email alert when a new IP address signs in.
                </p>
              </div>
              <ToggleSwitch
                label="Toggle Login Alert Emails"
                checked={settings.loginAlerts}
                onToggle={() =>
                  handleToggleSetting({ loginAlerts: !settings.loginAlerts })
                }
              />
            </div>

            <div className="pt-4 border-t border-[rgba(168,85,247,0.14)] flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Weekly Security Digest
                </p>
                <p className="text-xs text-[#A1A1B8] mt-0.5">
                  Summary of account sign-ins and active session hygiene.
                </p>
              </div>
              <ToggleSwitch
                label="Toggle Weekly Security Digest"
                checked={settings.weeklySecurityDigest}
                onToggle={() =>
                  handleToggleSetting({
                    weeklySecurityDigest: !settings.weeklySecurityDigest,
                  })
                }
              />
            </div>

            <div className="pt-4 border-t border-[rgba(168,85,247,0.14)]">
              <Select
                label="Idle Session Timeout"
                value={settings.sessionTimeoutMinutes}
                onChange={(e) =>
                  handleToggleSetting({ sessionTimeoutMinutes: e.target.value })
                }
                options={[
                  { label: '15 minutes', value: '15' },
                  { label: '30 minutes', value: '30' },
                  { label: '60 minutes', value: '60' },
                  { label: '4 hours', value: '240' },
                ]}
              />
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Account Deactivation"
        subtitle="Permanently close your CryptoVault account and revoke all active sessions."
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#D946EF] shrink-0 mt-0.5" />
            <p className="text-xs text-[#A1A1B8] leading-relaxed max-w-xl">
              Closing your account immediately signs out all connected devices and removes your authentication record.
            </p>
          </div>
          <Button variant="danger" onClick={() => setDeleteModalOpen(true)}>
            Delete Account
          </Button>
        </div>
      </Card>

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Confirm Account Deletion"
        subtitle="This action permanently deletes your account and revokes active sessions."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deleteConfirmText !== 'DELETE'}
              onClick={handleDeleteConfirm}
            >
              Confirm Delete
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-[#A1A1B8] leading-relaxed">
            Type <strong className="text-[#F3F4F6]">DELETE</strong> below to confirm account deactivation.
          </p>
          <Input
            label="Confirmation"
            placeholder="Type DELETE"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
