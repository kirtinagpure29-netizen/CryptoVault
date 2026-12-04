import React, { useEffect, useState } from 'react';
import { member4Api } from '../../services/api.js';

export function SecurityLogsPage() {
    const [logs, setLogs] = useState([]);

    useEffect(() => {
        member4Api.getSecurityLogs().then((d) => setLogs(d.logs || [])).catch(() => { });
    }, []);

    const badgeStyle = (sev) => {
        if (sev === 'SUCCESS') return 'bg-emerald-500/15 text-emerald-400';
        if (sev === 'ALERT') return 'bg-rose-500/15 text-rose-400';
        return 'bg-cyan-500/15 text-cyan-400';
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Security Activity Logs</h1>
                <p className="text-sm text-[#A1A1B8]">Audit trail of encryption, passkey checks, integrity verifications, and alerts.</p>
            </div>

            <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-[rgba(168,85,247,0.2)] text-[#A1A1B8]">
                        <tr>
                            <th className="p-4">Timestamp</th>
                            <th className="p-4">Action</th>
                            <th className="p-4">File</th>
                            <th className="p-4">Severity</th>
                            <th className="p-4">Details</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(168,85,247,0.12)]">
                        {logs.map((l) => (
                            <tr key={l.id}>
                                <td className="p-4 text-xs text-[#A1A1B8] whitespace-nowrap">{l.timestamp}</td>
                                <td className="p-4 font-semibold">{l.action}</td>
                                <td className="p-4">{l.fileName}</td>
                                <td className="p-4">
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badgeStyle(l.severity)}`}>
                                        {l.severity}
                                    </span>
                                </td>
                                <td className="p-4 text-xs text-[#A1A1B8]">{l.details}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}