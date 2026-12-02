import React, { useState } from 'react';
import { CheckCircle2, Laptop, Save, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  PageHeader,
  Table,
  Textarea,
} from '../../components/ui/index.js';
import { member1Api } from '../../services/api.js';

export function ProfilePage({ user, sessions, onProfileUpdated, onSessionRevoked }) {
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

  const handleRevoke = async (sessionId) => {
    try {
      await member1Api.revokeSession(sessionId);
      onSessionRevoked(sessionId);
    } catch (err) {
      setError(err.message || 'Unable to revoke session.');
    }
  };

  const sessionColumns = [
    {
      key: 'device',
      header: 'Device & Browser',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Laptop className="w-4 h-4 text-[#06B6D4] shrink-0" />
          <div>
            <p className="text-sm font-medium text-[#F3F4F6]">{row.device}</p>
            <p className="text-xs text-[#A1A1B8]">{row.location}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'ipAddress',
      header: 'IP Address',
      render: (row) => (
        <span className="tabular-data text-xs text-[#A1A1B8]">
          {row.ipAddress}
        </span>
      ),
    },
    {
      key: 'lastActive',
      header: 'Last Active',
      render: (row) => (
        <span className="text-xs text-[#F3F4F6]">
          {row.current ? 'Current session' : row.lastActive}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (row) =>
        row.current ? (
          <span className="text-xs font-medium text-[#06B6D4]">Active</span>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleRevoke(row.id)}
            icon={<Trash2 className="w-3.5 h-3.5 text-[#D946EF]" />}
          >
            Revoke
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Identity Management"
        title="User Profile"
        description="Manage your CryptoVault profile, verified email details, and active device sessions."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card padding="lg" active>
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-[18px] bg-gradient-to-br from-[#A855F7] to-[#06B6D4] p-[2px] shadow-[0_0_24px_-4px_rgba(168,85,247,0.45)]">
              <div className="w-full h-full rounded-[16px] bg-[#11121F] flex items-center justify-center text-xl font-bold text-[#F3F4F6]">
                {initials || 'CV'}
              </div>
            </div>

            <h2 className="text-lg font-bold text-[#F3F4F6] mt-4">
              {user.fullName}
            </h2>
            <p className="text-xs text-[#06B6D4] tabular-data mt-0.5">
              @{user.handle}
            </p>
            <p className="text-xs text-[#A1A1B8] mt-1">
              {user.role} · {user.department}
            </p>
          </div>

          <dl className="mt-6 pt-5 border-t border-[rgba(168,85,247,0.16)] space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#A1A1B8]">Email</dt>
              <dd className="text-[#F3F4F6] truncate">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#A1A1B8]">Verification</dt>
              <dd className="text-[#06B6D4] font-semibold">
                {user.emailVerified ? 'Verified' : 'Unverified'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#A1A1B8]">Member Since</dt>
              <dd className="tabular-data text-[#F3F4F6]">{user.createdAt}</dd>
            </div>
          </dl>
        </Card>

        <Card
          className="lg:col-span-2"
          title="Profile Details"
          subtitle="Update your display name, workspace handle, and team bio via PUT /api/profile."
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

            {error && <p className="text-xs text-[#D946EF]">{error}</p>}

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="text-xs text-[#06B6D4] flex items-center gap-1.5 min-h-[20px]">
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

      <Card
        title="Active Device Sessions"
        subtitle="Review browsers currently authenticated with your Bearer session."
      >
        <Table
          columns={sessionColumns}
          data={sessions}
          rowKey={(row) => row.id}
        />
      </Card>
    </div>
  );
}
