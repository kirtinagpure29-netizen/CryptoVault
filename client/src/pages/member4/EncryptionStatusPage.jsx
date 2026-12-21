import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, KeyRound, Trash2 } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function EncryptionStatusPage() {
    const [files, setFiles] = useState([]);
    const [stats, setStats] = useState({ encryptedCount: 0, securityAlerts: 0 });
    const [isLoading, setIsLoading] = useState(true);

    const [selectedIds, setSelectedIds] = useState([]);
    const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);

    const [confirmDeleteId, setConfirmDeleteId] = useState('');
    const [deletingId, setDeletingId] = useState('');
    const [statusMsg, setStatusMsg] = useState('');
    const [error, setError] = useState('');

    const loadFiles = async () => {
        setIsLoading(true);
        try {
            const data = await member4Api.getEncryptionStatus();
            setFiles(data.files || []);
            if (data.stats) setStats(data.stats);
        } catch (err) {
            setError(err.message || 'Failed to load encryption status.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadFiles();
    }, []);

    const allSelected = files.length > 0 && selectedIds.length === files.length;

    const toggleSelectAll = () => {
        setConfirmBulkDelete(false);
        setSelectedIds(allSelected ? [] : files.map((f) => f.fileId));
    };

    const toggleSelectOne = (fileId) => {
        setConfirmBulkDelete(false);
        setSelectedIds((prev) =>
            prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]
        );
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
                    Live AES-256-GCM & PBKDF2 encryption status of your uploaded vault files.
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
                        {isLoading ? (
                            <tr>
                                <td colSpan={8} className="p-6 text-center text-[#9CA3AF]">
                                    Loading encryption status...
                                </td>
                            </tr>
                        ) : files.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="p-6 text-center text-[#9CA3AF]">
                                    No files uploaded yet. Upload a file from Upload Files to view its encryption status.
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
                                        {confirmDeleteId === f.fileId ? (
                                            <div className="inline-flex items-center gap-2">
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
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteId(f.fileId)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" /> Delete
                                            </button>
                                        )}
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