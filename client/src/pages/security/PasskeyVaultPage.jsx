import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Plus,
  Search,
  Eye,
  EyeOff,
  Copy,
  Check,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  FileText,
  Clock,
  Sparkles,
} from 'lucide-react';
import { passkeyVaultApi } from '../../services/api.js';

const CATEGORIES = ['File Passkey', 'Shared Passkey', 'Recovery Key', 'Other'];

function generateStrongPasskey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const bytes = new Uint8Array(18);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function PasskeyVaultPage({ files = [] }) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [entryCount, setEntryCount] = useState(0);
  const [emailMasked, setEmailMasked] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  // Unlock state (memory only - clears on leave or refresh)
  const [unlockToken, setUnlockToken] = useState('');
  const [expiresAt, setExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Entries state
  const [entries, setEntries] = useState([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [revealedIds, setRevealedIds] = useState({});
  const [copiedId, setCopiedId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [formLabel, setFormLabel] = useState('');
  const [formCategory, setFormCategory] = useState('File Passkey');
  const [formFileId, setFormFileId] = useState('');
  const [formPasskey, setFormPasskey] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [showFormPasskey, setShowFormPasskey] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const lockVault = async (callServer = false, message = '') => {
    setUnlockToken('');
    setExpiresAt(null);
    setSecondsLeft(0);
    setEntries([]);
    setRevealedIds({});
    setConfirmDeleteId('');
    setModalOpen(false);
    setOtpInput('');
    if (message) setNotice(message);
    if (callServer) {
      try {
        await passkeyVaultApi.lock();
      } catch {
        // ignore network errors on lock
      }
    }
    try {
      const st = await passkeyVaultApi.getStatus('');
      setEntryCount(st.entryCount ?? 0);
      setEmailMasked(st.emailMasked || '');
      setCooldown(st.cooldownSeconds || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const st = await passkeyVaultApi.getStatus('');
        if (!active) return;
        setEntryCount(st.entryCount ?? 0);
        setEmailMasked(st.emailMasked || '');
        setCooldown(st.cooldownSeconds || 0);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load Passkey Vault status.');
      } finally {
        if (active) setStatusLoading(false);
      }
    })();

    // Always re-lock when leaving the Passkey Vault module
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (!unlockToken || !expiresAt) return undefined;
    const tick = () => {
      const remaining = Math.ceil((expiresAt - Date.now()) / 1000);
      if (remaining <= 0) {
        lockVault(false, 'Passkey Vault locked automatically after 10 minutes.');
      } else {
        setSecondsLeft(remaining);
      }
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [unlockToken, expiresAt]);

  const loadEntries = async (token) => {
    setLoadingEntries(true);
    setError('');
    try {
      const data = await passkeyVaultApi.listEntries(token);
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setEntryCount(Array.isArray(data.entries) ? data.entries.length : 0);
      if (data.expiresAt) setExpiresAt(data.expiresAt);
    } catch (err) {
      if (err.code === 'VAULT_LOCKED' || /locked/i.test(err.message || '')) {
        await lockVault(false, 'Session expired. Verify a new OTP to unlock.');
      } else {
        setError(err.message || 'Failed to load saved passkeys.');
      }
    } finally {
      setLoadingEntries(false);
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setNotice('');
    setSendingOtp(true);
    try {
      const res = await passkeyVaultApi.sendOtp();
      setOtpSent(true);
      setCooldown(res.cooldownSeconds || 45);
      if (res.emailMasked) setEmailMasked(res.emailMasked);
      setNotice('6-digit OTP sent. Check your inbox (and Spam/Junk folder).');
    } catch (err) {
      setError(err.message || 'Could not send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const clean = otpInput.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      setError('Enter all 6 digits of the OTP.');
      return;
    }
    setError('');
    setNotice('');
    setVerifyingOtp(true);
    try {
      const res = await passkeyVaultApi.verifyOtp(clean);
      setUnlockToken(res.unlockToken);
      setExpiresAt(res.expiresAt);
      setOtpInput('');
      setOtpSent(false);
      await loadEntries(res.unlockToken);
    } catch (err) {
      setError(err.message || 'Invalid OTP code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const openAddModal = () => {
    setEditingEntry(null);
    setFormLabel('');
    setFormCategory('File Passkey');
    setFormFileId('');
    setFormPasskey('');
    setFormNotes('');
    setShowFormPasskey(true);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setFormLabel(entry.label || '');
    setFormCategory(entry.category || 'File Passkey');
    setFormFileId(entry.fileId || '');
    setFormPasskey(entry.passkey || '');
    setFormNotes(entry.notes || '');
    setShowFormPasskey(false);
    setError('');
    setModalOpen(true);
  };

  const handleFileSelect = (selectedId) => {
    setFormFileId(selectedId);
    const matched = files.find((f) => String(f._id || f.id) === String(selectedId));
    if (matched && !formLabel.trim()) {
      setFormLabel(matched.originalName || matched.name || matched.filename || '');
    }
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    if (!formLabel.trim()) {
      setError('Please enter a label.');
      return;
    }
    if (!formPasskey.trim()) {
      setError('Please enter the passkey to save.');
      return;
    }
    const matchedFile = files.find((f) => String(f._id || f.id) === String(formFileId));
    const payload = {
      label: formLabel.trim(),
      category: formCategory,
      fileId: formFileId,
      fileName: matchedFile
        ? matchedFile.originalName || matchedFile.name || matchedFile.filename || ''
        : editingEntry?.fileName || '',
      passkey: formPasskey,
      notes: formNotes.trim(),
    };

    setSaving(true);
    setError('');
    try {
      if (editingEntry) {
        const res = await passkeyVaultApi.updateEntry(unlockToken, editingEntry.id, payload);
        setEntries((prev) => prev.map((it) => (it.id === editingEntry.id ? res.entry : it)));
        setNotice('Saved passkey updated.');
      } else {
        const res = await passkeyVaultApi.createEntry(unlockToken, payload);
        setEntries((prev) => [res.entry, ...prev]);
        setEntryCount((c) => c + 1);
        setNotice('Passkey saved securely.');
      }
      setModalOpen(false);
    } catch (err) {
      if (/locked/i.test(err.message || '')) {
        await lockVault(false, 'Session expired. Verify a new OTP to unlock.');
      } else {
        setError(err.message || 'Unable to save passkey.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id) => {
    setError('');
    try {
      await passkeyVaultApi.deleteEntry(unlockToken, id);
      setEntries((prev) => prev.filter((it) => it.id !== id));
      setEntryCount((c) => Math.max(0, c - 1));
      setConfirmDeleteId('');
      setNotice('Saved passkey deleted.');
    } catch (err) {
      if (/locked/i.test(err.message || '')) {
        await lockVault(false, 'Session expired. Verify a new OTP to unlock.');
      } else {
        setError(err.message || 'Unable to delete passkey.');
      }
    }
  };

  const handleCopy = async (id, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? '' : prev)), 1800);
    } catch {
      setError('Clipboard copy failed. Use the eye icon to view and copy manually.');
    }
  };

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(item.label || '').toLowerCase().includes(q) ||
        String(item.fileName || '').toLowerCase().includes(q) ||
        String(item.notes || '').toLowerCase().includes(q)
      );
    });
  }, [entries, search, categoryFilter]);

  if (statusLoading) {
    return (
      <div className="min-h-[420px] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#9CA3AF]">
          <RefreshCw className="w-4 h-4 animate-spin text-[#3B82F6]" />
          Checking Passkey Vault status...
        </div>
      </div>
    );
  }

  // LOCKED VIEW (Default)
  if (!unlockToken) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="bg-[#0E1117] border border-white/[0.08] rounded-2xl p-7 sm:p-8">
          <div className="flex items-center gap-3.5 mb-5">
            <div className="w-12 h-12 rounded-xl bg-[#2563EB]/15 border border-[#2563EB]/30 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6 text-[#3B82F6]" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#F3F4F6]">Passkey Vault</h1>
              <p className="text-sm text-[#9CA3AF]">
                {entryCount} saved {entryCount === 1 ? 'passkey' : 'passkeys'} &middot; Protected by email OTP
              </p>
            </div>
          </div>

          <p className="text-sm text-[#9CA3AF] leading-relaxed mb-6">
            This vault stores your encrypted file passwords. To view, add, or copy any passkey,
            verify a one-time 6-digit code sent to{' '}
            <span className="text-[#F3F4F6] font-medium">{emailMasked || 'your email'}</span>.
            The vault locks automatically after 10 minutes or whenever you leave this page.
          </p>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-blue-500/10 border border-blue-500/25 text-sm text-blue-300">
              {notice}
            </div>
          )}

          {!otpSent ? (
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={sendingOtp || cooldown > 0}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              <Mail className="w-4 h-4" />
              {sendingOtp
                ? 'Sending OTP...'
                : cooldown > 0
                ? `Resend OTP in ${cooldown}s`
                : 'Send OTP to Unlock'}
            </button>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-2">
                  Enter 6-digit verification code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-4 py-3.5 rounded-xl bg-[#131720] border border-white/[0.12] focus:border-[#3B82F6] focus:outline-none text-center text-2xl font-mono tracking-[0.45em] text-[#F3F4F6] placeholder:text-[#4B5563]"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={verifyingOtp || otpInput.length !== 6}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-medium transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                {verifyingOtp ? 'Verifying...' : 'Verify & Unlock Vault'}
              </button>

              <div className="flex items-center justify-between text-xs text-[#9CA3AF] pt-1">
                <span>Didn&apos;t get the email? Check Spam/Junk.</span>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={sendingOtp || cooldown > 0}
                  className="text-[#3B82F6] hover:text-[#60A5FA] disabled:text-[#6B7280] font-medium"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // UNLOCKED VIEW
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#0E1117] border border-white/[0.08] rounded-2xl p-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[#F3F4F6]">Passkey Vault</h1>
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF] mt-0.5">
              <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                Unlocked
              </span>
              <span>&middot;</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                Auto-locks in {formatTimer(secondsLeft)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => lockVault(true, 'Passkey Vault locked.')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#131720] hover:bg-[#1C2230] border border-white/[0.1] text-sm font-medium text-[#E5E7EB] transition-colors"
          >
            <Lock className="w-4 h-4" />
            Lock Now
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-medium text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Passkey
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-sm text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-blue-500/10 border border-blue-500/25 text-sm text-blue-300">
          {notice}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by label, file name, or note..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0E1117] border border-white/[0.08] focus:border-[#3B82F6] focus:outline-none text-sm text-[#F3F4F6] placeholder:text-[#6B7280]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#0E1117] border border-white/[0.08] focus:border-[#3B82F6] focus:outline-none text-sm text-[#F3F4F6]"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Entries */}
      {loadingEntries ? (
        <div className="bg-[#0E1117] border border-white/[0.08] rounded-2xl p-10 text-center text-sm text-[#9CA3AF]">
          Loading saved passkeys...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="bg-[#0E1117] border border-white/[0.08] rounded-2xl p-10 text-center">
          <KeyRound className="w-8 h-8 text-[#4B5563] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#E5E7EB]">
            {entries.length === 0 ? 'No passkeys saved yet' : 'No matching passkeys'}
          </p>
          <p className="text-xs text-[#9CA3AF] mt-1 mb-4">
            {entries.length === 0
              ? 'Save your encrypted file passwords here so you never forget them.'
              : 'Try a different search term or category.'}
          </p>
          {entries.length === 0 && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Save Your First Passkey
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const isRevealed = Boolean(revealedIds[entry.id]);
            const isCopied = copiedId === entry.id;
            const isConfirmDelete = confirmDeleteId === entry.id;

            return (
              <div
                key={entry.id}
                className="bg-[#0E1117] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#F3F4F6] truncate">{entry.label}</h3>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#131720] border border-white/[0.08] text-[#9CA3AF]">
                      {entry.category}
                    </span>
                  </div>
                  {entry.fileName && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                      <FileText className="w-3.5 h-3.5 text-[#3B82F6]" />
                      {entry.fileName}
                    </p>
                  )}
                  {entry.notes && (
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">{entry.notes}</p>
                  )}
                </div>

                {/* Secret Field */}
                <div className="flex items-center gap-2 bg-[#131720] border border-white/[0.08] rounded-xl px-3.5 py-2.5 lg:min-w-[270px]">
                  <span className="flex-1 font-mono text-sm text-[#F3F4F6] truncate select-all">
                    {entry.undecryptable ? 'Key changed - re-save' : isRevealed ? entry.passkey : '\u2022'.repeat(12)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                    }
                    title={isRevealed ? 'Hide passkey' : 'Show passkey'}
                    className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    {isRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(entry.id, entry.passkey)}
                    title="Copy passkey"
                    className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    {isCopied ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {isConfirmDelete ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-medium text-white"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId('')}
                        className="px-3 py-2 rounded-lg bg-[#131720] border border-white/[0.08] text-xs font-medium text-[#D1D5DB]"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        title="Edit"
                        className="p-2 rounded-lg bg-[#131720] hover:bg-[#1C2230] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F3F4F6]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        title="Delete"
                        className="p-2 rounded-lg bg-[#131720] hover:bg-red-500/15 border border-white/[0.08] text-[#9CA3AF] hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0E1117] border border-white/[0.1] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F3F4F6]">
                {editingEntry ? 'Edit Saved Passkey' : 'Save New Passkey'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[#9CA3AF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="space-y-4">
              {files.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                    Link to uploaded file (optional)
                  </label>
                  <select
                    value={formFileId}
                    onChange={(e) => handleFileSelect(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/[0.1] focus:border-[#3B82F6] focus:outline-none text-sm text-[#F3F4F6]"
                  >
                    <option value="">None</option>
                    {files.map((f) => {
                      const id = String(f._id || f.id);
                      const name = f.originalName || f.name || f.filename || 'Untitled File';
                      return (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                  Label *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="e.g., Passport PDF"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/[0.1] focus:border-[#3B82F6] focus:outline-none text-sm text-[#F3F4F6] placeholder:text-[#6B7280]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                  Category
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/[0.1] focus:border-[#3B82F6] focus:outline-none text-sm text-[#F3F4F6]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    File Password / Passkey *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setFormPasskey(generateStrongPasskey());
                      setShowFormPasskey(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#3B82F6] hover:text-[#60A5FA] font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showFormPasskey ? 'text' : 'password'}
                    required
                    value={formPasskey}
                    onChange={(e) => setFormPasskey(e.target.value)}
                    placeholder="Enter passkey to store"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#131720] border border-white/[0.1] focus:border-[#3B82F6] focus:outline-none font-mono text-sm text-[#F3F4F6] placeholder:text-[#6B7280]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFormPasskey((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    {showFormPasskey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Optional hint or reminder..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131720] border border-white/[0.1] focus:border-[#3B82F6] focus:outline-none text-sm text-[#F3F4F6] placeholder:text-[#6B7280] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#131720] border border-white/[0.1] text-sm font-medium text-[#D1D5DB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-sm font-medium text-white"
                >
                  {saving ? 'Saving...' : editingEntry ? 'Save Changes' : 'Save Passkey'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
