import React, { useEffect, useState } from 'react';
import { History, RefreshCw, Trash2 } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function VersionRecoveryPage() {
    const [versions, setVersions] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [busyId, setBusyId] = useState('');
    const [msg, setMsg] = useState('');
    const [error, setError] = useState('');

    const loadVersions = async () => {
        setIsLoading(true);
        setError('');
        try {
            const d = await member4Api.getVersions();
            setVersions(d.versions || []);
        } catch (err) {
            setError(err.message || 'Failed to load versions.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadVersions();
    }, []);

    const handleRestore = async (id) => {
        if (busyId) return;
        setMsg('');
        setError('');
        setBusyId(id);
        try {
            const res = await member4Api.restoreVersion(id);
            setMsg(res.message);
            await loadVersions();
        } catch (err) {
            setError(err.message || 'Restore failed.');
        } finally {
            setBusyId('');
        }
    };

    const handleDeleteVersion = async (id) => {
        if (busyId) return;
        setMsg('');
        setError('');
        setBusyId(id);
        try {
            const res = await member4Api.deleteVersion(id);
            setMsg(res.message);
            await loadVersions();
        } catch (err) {
            setError(err.message || 'Delete failed.');
        } finally {
            setBusyId('');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#F3F4F6]">File Version History & Recovery</h1>
                    <p className="text-sm text-[#A1A1B8]">
                        Encrypted recovery copies maintained in Google Drive hidden AppData folder.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadVersions}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-[10px] bg-[#24243B] border border-[rgba(168,85,247,0.3)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    {isLoading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {msg && <p className="text-sm text-emerald-400 font-semibold">{msg}</p>}
            {error && <p className="text-sm text-rose-400 font-semibold">{error}</p>}

            <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-[rgba(168,85,247,0.2)] text-[#A1A1B8]">
                        <tr>
                            <th className="p-4">File</th>
                            <th className="p-4">Version</th>
                            <th className="p-4">AppData Ref</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(168,85,247,0.12)]">
                        {isLoading ? (
                            <tr>
                                <td colSpan={5} className="p-6 text-center text-[#A1A1B8]">
                                    Loading file versions...
                                </td>
                            </tr>
                        ) : versions.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="p-6 text-center text-[#A1A1B8]">
                                    No file versions found yet. Encrypt a file first.
                                </td>
                            </tr>
                        ) : (
                            versions.map((v) => (
                                <tr key={v.id}>
                                    <td className="p-4 font-medium">{v.fileName}</td>
                                    <td className="p-4">v{v.versionNumber}</td>
                                    <td className="p-4 font-mono text-xs text-[#06B6D4]">{v.appDataRef}</td>
                                    <td className="p-4">
                                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-400">
                                            {v.status}
                                        </span>
                                    </td>
                                    <td className="p-4 flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={busyId === v.id}
                                            onClick={() => handleRestore(v.id)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#24243B] hover:bg-[#A855F7]/30 border border-[rgba(168,85,247,0.35)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                                        >
                                            <History className="w-3.5 h-3.5" /> Restore
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busyId === v.id}
                                            onClick={() => handleDeleteVersion(v.id)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Delete
                                        </button>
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