import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, KeyRound, Upload, Trash2 } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function EncryptionStatusPage() {
    const [files, setFiles] = useState([]);
    const [stats, setStats] = useState({ encryptedCount: 0, securityAlerts: 0 });
    const [selectedFile, setSelectedFile] = useState(null);
    const [selectedExistingId, setSelectedExistingId] = useState('');
    const [passkey, setPasskey] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [selectedIds, setSelectedIds] = useState([]);
    const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);

    const [confirmDeleteId, setConfirmDeleteId] = useState('');
    const [deletingId, setDeletingId] = useState('');
    const [statusMsg, setStatusMsg] = useState('');
    const [error, setError] = useState('');
    const passkeyInputRef = useRef(null);

    const loadFiles = async () => {
        try {
            const data = await member4Api.getEncryptionStatus();
            setFiles(data.files || []);
            if (data.stats) setStats(data.stats);
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        loadFiles();
    }, []);

    const unencryptedUploads = files.filter((f) => f.canLockFromDisk);
    const allSelected = files.length > 0 && selectedIds.length === files.length;

    const toggleSelectAll = () => {
        setConfirmBulkDelete(false);
        if (allSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(files.map((f) => f.fileId));
        }
    };

    const toggleSelectOne = (fileId) => {
        setConfirmBulkDelete(false);
        setSelectedIds((prev) =>
            prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]
        );
    };

    const handleEncrypt = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setError('');
        setStatusMsg('');

        if (passkey.length < 4) {
            return setError('Passkey must be at least 4 characters.');
        }

        if (selectedExistingId) {
            setIsSubmitting(true);
            try {
                const res = await member4Api.encryptFile({
                    existingVaultFileId: selectedExistingId,
                    passkey,
                });
                setStatusMsg(`Encrypted ${res.fileName} (${res.fileId}) & anchored at Block #${res.blockNumber}`);
                setPasskey('');
                setSelectedExistingId('');
                await loadFiles();
            } catch (err) {
                setError(err.message || 'Encryption failed.');
            } finally {
                setIsSubmitting(false);
            }
            return;
        }

        if (!selectedFile) {
            return setError('Please select a file or choose an uploaded file.');
        }

        setIsSubmitting(true);
        const reader = new FileReader();
        reader.onerror = () => {
            setIsSubmitting(false);
            setError('Could not read the selected file.');
        };
        reader.onload = async () => {
            try {
                const base64 = String(reader.result || '').split(',')[1] || '';
                const res = await member4Api.encryptFile({
                    fileName: selectedFile.name,
                    fileContentBase64: base64,
                    passkey,
                });
                setStatusMsg(`Encrypted ${res.fileName} (${res.fileId}) & anchored at Block #${res.blockNumber}`);
                setPasskey('');
                setSelectedFile(null);
                await loadFiles();
            } catch (err) {
                setError(err.message || 'Encryption failed.');
            } finally {
                setIsSubmitting(false);
            }
        };
        reader.readAsDataURL(selectedFile);
    };

    const handleDelete = async (fileId, fileName) => {
        setError('');
        setStatusMsg('');
        setDeletingId(fileId);
        try {
            const res = await member4Api.deleteFile(fileId);
            setStatusMsg(res.message || `${fileName} deleted.`);
            setConfirmDeleteId('');
            setSelectedIds((prev) => prev.filter((id) => id !== fileId));
            await loadFiles();
        } catch (err) {
            setError(err.message || 'Delete failed.');
        } finally {
            setDeletingId('');
        }
    };

    const handleBulkDelete = async () => {
        if (selectedIds.length === 0 || isBulkDeleting) return;
        setError('');
        setStatusMsg('');
        setIsBulkDeleting(true);
        try {
            const res = await member4Api.bulkDeleteFiles(selectedIds);
            setStatusMsg(res.message || `${selectedIds.length} file(s) deleted.`);
            setSelectedIds([]);
            setConfirmBulkDelete(false);
            await loadFiles();
        } catch (err) {
            setError(err.message || 'Bulk delete failed.');
        } finally {
            setIsBulkDeleting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Encryption Status</h1>
                <p className="text-sm text-[#9CA3AF]">
                    AES-256-GCM authenticated encryption & PBKDF2 key derivation backed by MongoDB.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#131720] border border-white/[0.08] rounded-[14px] p-5">
                    <div className="flex items-center gap-2 text-[#3B82F6] text-sm font-medium">
                        <Lock className="w-4 h-4" /> AES-256-GCM Encrypted
                    </div>
                    <p className="text-3xl font-bold mt-2">{stats.encryptedCount}</p>
                </div>
                <div className="bg-[#131720] border border-white/[0.08] rounded-[14px] p-5">
                    <div className="flex items-center gap-2 text-[#3B82F6] text-sm font-medium">
                        <ShieldCheck className="w-4 h-4" /> Total Tracked Files
                    </div>
                    <p className="text-3xl font-bold mt-2">{files.length}</p>
                </div>
                <div className="bg-[#131720] border border-white/[0.08] rounded-[14px] p-5">
                    <div className="flex items-center gap-2 text-[#10B981] text-sm font-medium">
                        <KeyRound className="w-4 h-4" /> Security Alerts
                    </div>
                    <p className="text-3xl font-bold mt-2">{stats.securityAlerts}</p>
                </div>
            </div>

            <form onSubmit={handleEncrypt} autoComplete="off" className="bg-[#131720] border border-white/[0.08] rounded-[14px] p-5 space-y-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#3B82F6]" /> Encrypt New or Uploaded File & Register Hash
                </h2>

                {unencryptedUploads.length > 0 && (
                    <div>
                        <label className="block text-xs text-[#9CA3AF] mb-1">Optional: Lock an already uploaded MongoDB file</label>
                        <select
                            value={selectedExistingId}
                            onChange={(e) => {
                                setSelectedExistingId(e.target.value);
                                if (e.target.value) setSelectedFile(null);
                            }}
                            className="w-full bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2 text-sm text-[#F3F4F6]"
                        >
                            <option value="">-- Or upload a new file below --</option>
                            {unencryptedUploads.map((f) => (
                                <option key={f.fileId} value={f.fileId}>
                                    {f.fileName} ({f.fileId})
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                        type="file"
                        disabled={Boolean(selectedExistingId) || isSubmitting}
                        onChange={(e) => setSelectedFile(e.target.files[0] || null)}
                        className="bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2 text-sm text-[#F3F4F6] disabled:opacity-50"
                    />
                    <input
                        ref={passkeyInputRef}
                        type="password"
                        name="vault-file-passkey"
                        autoComplete="new-password"
                        placeholder="Enter File Passkey (min 4 chars)"
                        value={passkey}
                        onChange={(e) => setPasskey(e.target.value)}
                        className="bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2 text-sm text-[#F3F4F6]"
                        required
                    />
                </div>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                    {isSubmitting ? 'Encrypting & Anchoring...' : 'Encrypt & Anchor on Blockchain'}
                </button>
            </form>

            {statusMsg && (
                <div className="p-3 rounded-[10px] bg-emerald-500/15 border border-emerald-500/30 text-sm text-emerald-300 font-medium">
                    {statusMsg}
                </div>
            )}
            {error && (
                <div className="p-3 rounded-[10px] bg-rose-500/15 border border-rose-500/30 text-sm text-rose-300 font-medium">
                    {error}
                </div>
            )}

            {files.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131720] border border-white/[0.08] rounded-[12px] px-4 py-3">
                    <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#F3F4F6] cursor-pointer">
                        <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={toggleSelectAll}
                            className="w-4 h-4 accent-[#3B82F6] cursor-pointer"
                        />
                        <span>Select All ({selectedIds.length} / {files.length} selected)</span>
                    </label>

                    {selectedIds.length > 0 && (
                        confirmBulkDelete ? (
                            <div className="inline-flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={isBulkDeleting}
                                    onClick={handleBulkDelete}
                                    className="px-3 py-1.5 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                    {isBulkDeleting ? 'Deleting...' : `Confirm Delete (${selectedIds.length})`}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConfirmBulkDelete(false)}
                                    className="px-3 py-1.5 rounded-[8px] bg-[#1A202C] text-[#9CA3AF] text-xs font-semibold cursor-pointer"
                                >
                                    Cancel
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setConfirmBulkDelete(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-semibold cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Delete Selected ({selectedIds.length})
                            </button>
                        )
                    )}
                </div>
            )}

            <div className="bg-[#131720] border border-white/[0.08] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.08] text-[#9CA3AF]">
                        <tr>
                            <th className="p-4 w-10">
                                <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={toggleSelectAll}
                                    aria-label="Select all files"
                                    className="w-4 h-4 accent-[#3B82F6] cursor-pointer"
                                />
                            </th>
                            <th className="p-4">File ID</th>
                            <th className="p-4">File Name</th>
                            <th className="p-4">Owner</th>
                            <th className="p-4">Algorithm</th>
                            <th className="p-4">Nonce (Hex)</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                        {files.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="p-6 text-center text-[#9CA3AF]">
                                    No files found yet. Encrypt a file above or upload one in File Management.
                                </td>
                            </tr>
                        ) : (
                            files.map((f) => (
                                <tr key={f.fileId} className={selectedIds.includes(f.fileId) ? 'bg-[#3B82F6]/10' : ''}>
                                    <td className="p-4">
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.includes(f.fileId)}
                                            onChange={() => toggleSelectOne(f.fileId)}
                                            aria-label={`Select ${f.fileName}`}
                                            className="w-4 h-4 accent-[#3B82F6] cursor-pointer"
                                        />
                                    </td>
                                    <td className="p-4 font-mono text-xs text-[#3B82F6]">{f.fileId}</td>
                                    <td className="p-4 font-medium">{f.fileName}</td>
                                    <td className="p-4 text-xs text-[#9CA3AF]">{f.ownerEmail}</td>
                                    <td className="p-4">{f.algorithm}</td>
                                    <td className="p-4 font-mono text-xs text-[#9CA3AF]">{f.nonceHex}</td>
                                    <td className="p-4">
                                        <span
                                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${f.status === 'Encrypted'
                                                ? 'bg-emerald-500/15 text-emerald-400'
                                                : 'bg-amber-500/15 text-amber-400'
                                                }`}
                                        >
                                            {f.status}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="inline-flex items-center gap-2">
                                            {f.canLockFromDisk && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedExistingId(f.fileId);
                                                        setSelectedFile(null);
                                                        passkeyInputRef.current?.focus();
                                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                                    }}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 text-[#3B82F6] border border-[#3B82F6]/35 text-xs font-semibold cursor-pointer"
                                                >
                                                    <Lock className="w-3.5 h-3.5" /> Encrypt
                                                </button>
                                            )}

                                            {confirmDeleteId === f.fileId ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={deletingId === f.fileId}
                                                        onClick={() => handleDelete(f.fileId, f.fileName)}
                                                        className="px-2.5 py-1 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                                    >
                                                        {deletingId === f.fileId ? 'Deleting...' : 'Confirm'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmDeleteId('')}
                                                        className="px-2.5 py-1 rounded-[8px] bg-[#1A202C] text-[#9CA3AF] text-xs font-semibold cursor-pointer"
                                                    >
                                                        Cancel
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDeleteId(f.fileId)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}