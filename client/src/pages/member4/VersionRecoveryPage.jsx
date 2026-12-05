import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function VersionRecoveryPage() {
    const [versions, setVersions] = useState([]);
    const [msg, setMsg] = useState('');

    const loadVersions = () => {
        member4Api.getVersions().then((d) => setVersions(d.versions || [])).catch(() => { });
    };

    useEffect(() => {
        loadVersions();
    }, []);

    const handleRestore = async (id) => {
        const res = await member4Api.restoreVersion(id);
        setMsg(res.message);
        loadVersions();
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">File Version History & Recovery</h1>
                <p className="text-sm text-[#A1A1B8]">Encrypted recovery copies maintained in Google Drive hidden AppData folder.</p>
            </div>

            {msg && <p className="text-sm text-emerald-400 font-semibold">{msg}</p>}

            <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-[rgba(168,85,247,0.2)] text-[#A1A1B8]">
                        <tr>
                            <th className="p-4">File</th>
                            <th className="p-4">Version</th>
                            <th className="p-4">AppData Ref</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Recovery Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(168,85,247,0.12)]">
                        {versions.map((v) => (
                            <tr key={v.id}>
                                <td className="p-4 font-medium">{v.fileName}</td>
                                <td className="p-4">v{v.versionNumber}</td>
                                <td className="p-4 font-mono text-xs text-[#06B6D4]">{v.appDataRef}</td>
                                <td className="p-4">
                                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-400">
                                        {v.status}
                                    </span>
                                </td>
                                <td className="p-4">
                                    <button
                                        type="button"
                                        onClick={() => handleRestore(v.id)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#24243B] hover:bg-[#A855F7]/30 border border-[rgba(168,85,247,0.35)] text-xs font-semibold cursor-pointer"
                                    >
                                        <History className="w-3.5 h-3.5" /> Restore
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}