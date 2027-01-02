import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  PageHeader,
  Textarea,
} from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function ProfilePage({ user, onProfileUpdated }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [handle, setHandle] = useState(user.handle);
  const [department, setDepartment] = useState(user.department);
  const [bio, setBio] = useState(user.bio);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const initials = fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSave = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !handle.trim()) {
      setError('Full Name and Handle are required.');
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const result = await member1Api.updateProfile({
        fullName: fullName.trim(),
        handle: handle.trim().replace(/^@/, ''),
        department: department.trim(),
        bio: bio.trim(),
      });
      onProfileUpdated(result.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.message || 'Unable to save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 cv-animate-in">
      <PageHeader
        kicker="Identity Management"
        title="User Profile"
        description="Manage your CryptoVault profile, verified email details, and workspace identity."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card padding="lg" active>
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-[18px] bg-[#2563EB] hover:bg-[#1D4ED8] p-[2px] shadow-sm">
              <div className="w-full h-full rounded-[16px] bg-[#0E1117] flex items-center justify-center text-xl font-bold text-[#F3F4F6]">
                {initials || 'CV'}
              </div>
            </div>

            <h2 className="text-lg font-bold text-[#F3F4F6] mt-4">
              {user.fullName}
            </h2>
            <p className="text-xs text-[#3B82F6] tabular-data mt-0.5">
              @{user.handle}
            </p>
            <p className="text-xs text-[#9CA3AF] mt-1">
              {user.role} ? {user.department}
            </p>
          </div>

          <dl className="mt-6 pt-5 border-t border-white/[0.08] space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#9CA3AF]">Email</dt>
              <dd className="text-[#F3F4F6] truncate">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#9CA3AF]">Verification</dt>
              <dd className="text-[#3B82F6] font-semibold">
                {user.emailVerified ? 'Verified' : 'Unverified'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#9CA3AF]">Member Since</dt>
              <dd className="tabular-data text-[#F3F4F6]">{user.createdAt}</dd>
            </div>
          </dl>
        </Card>

        <Card
          className="lg:col-span-2"
          title="Profile Details"
          subtitle="Update your display name, workspace handle, and team bio."
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Workspace Handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Email Address"
                value={user.email}
                disabled
                helperText="Verified primary email cannot be changed directly."
              />
              <Input
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            <Textarea
              label="Bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
            />

            {error && <p className="text-xs text-[#EF4444]">{error}</p>}

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="text-xs text-[#3B82F6] flex items-center gap-1.5 min-h-[20px]">
                {saved && (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Profile changes saved.</span>
                  </>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={isSaving}
                icon={<Save className="w-4 h-4" />}
              >
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
