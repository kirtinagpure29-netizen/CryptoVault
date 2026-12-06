import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function BlockchainHistoryPage() {
    const [records, setRecords] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const loadHistory = async () => {
        setIsLoading(true);
        setError('');
        try {
            const d = await member4Api.getBlockchainHistory();
            setRecords(d.records || []);
        } catch (err) {
            setError(err.message || 'Failed to load blockchain records.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadHistory();
    }, []);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#F3F4F6]">Blockchain Transaction History</h1>
                    <p className="text-sm text-[#A1A1B8]">
                        Immutable SHA-256 file hash ledger recorded via Solidity smart contract.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadHistory}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-[10px] bg-[#24243B] border border-[rgba(168,85,247,0.3)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    {isLoading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {error && <p className="text-sm text-rose-400 font-medium">{error}</p>}

            <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-[rgba(168,85,247,0.2)] text-[#A1A1B8]">
                        <tr>
                            <th className="p-4">File</th>
                            <th className="p-4">SHA-256 Hash</th>
                            <th className="p-4">Transaction Hash</th>
                            <th className="p-4">Block #</th>
                            <th className="p-4">Network</th>
                            <th className="p-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(168,85,247,0.12)]">
                        {isLoading ? (
                            <tr>
                                <td colSpan={6} className="p-6 text-center text-[#A1A1B8]">
                                    Loading blockchain transactions...
                                </td>
                            </tr>
                        ) : records.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="p-6 text-center text-[#A1A1B8]">
                                    No blockchain transactions recorded yet. Encrypt or upload a file first.
                                </td>
                            </tr>
                        ) : (
                            records.map((r) => (
                                <tr key={r.id}>
                                    <td className="p-4 font-medium">
                                        {r.fileName}
                                        <div className="text-xs text-[#06B6D4] font-mono">{r.fileId}</div>
                                    </td>
                                    <td className="p-4 font-mono text-xs text-[#A1A1B8]">{r.sha256Hash.slice(0, 18)}...</td>
                                    <td className="p-4 font-mono text-xs text-[#A855F7]">{r.txHash.slice(0, 18)}...</td>
                                    <td className="p-4">{r.blockNumber}</td>
                                    <td className="p-4 text-xs">{r.network}</td>
                                    <td className="p-4">
                                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400">
                                            {r.status}
                                        </span>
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