import React, { useEffect, useState } from 'react';
import { RefreshCw, ExternalLink } from 'lucide-react';
import { member4Api } from '../../services/api.js';

const isFullSepoliaTx = (tx) => /^0x[0-9a-fA-F]{64}$/.test(String(tx || '').trim());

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
            setError(err.message || 'Could not load blockchain history.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadHistory();
    }, []);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#F3F4F6]">Blockchain Proof History</h1>
                    <p className="text-sm text-[#9CA3AF]">
                        Permanent SHA-256 file proofs recorded on the Ethereum Sepolia network.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadHistory}
                    disabled={isLoading}
                    className="shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-[#1A202C] border border-white/[0.1] text-xs font-semibold text-[#F3F4F6] cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    {isLoading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {error && (
                <div className="p-3 rounded-[10px] bg-rose-500/15 border border-rose-500/30 text-sm text-rose-300 font-medium">
                    {error}
                </div>
            )}

            <div className="bg-[#131720] border border-white/[0.08] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.08] text-[#9CA3AF]">
                        <tr>
                            <th className="p-4">File Name</th>
                            <th className="p-4">File Fingerprint (SHA-256)</th>
                            <th className="p-4">Transaction Proof</th>
                            <th className="p-4">Block #</th>
                            <th className="p-4">Network</th>
                            <th className="p-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                        {isLoading ? (
                            <tr>
                                <td colSpan={6} className="p-6 text-center text-[#9CA3AF]">
                                    Loading blockchain records...
                                </td>
                            </tr>
                        ) : records.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="p-6 text-center text-[#9CA3AF]">
                                    No blockchain proofs found yet. Upload a file to record its proof.
                                </td>
                            </tr>
                        ) : (
                            records.map((r) => {
                                const validTx = isFullSepoliaTx(r.txHash);
                                const etherscanHref =
                                    r.etherscanUrl || (validTx ? `https://sepolia.etherscan.io/tx/${r.txHash}` : '');
                                const isLegacy = !validTx || r.network !== 'Ethereum Sepolia';

                                return (
                                    <tr key={r.id}>
                                        <td className="p-4 font-medium text-[#F3F4F6]">
                                            {r.fileName}
                                            <div className="text-xs text-[#3B82F6] font-mono">{r.fileId}</div>
                                        </td>
                                        <td className="p-4 font-mono text-xs text-[#9CA3AF]">
                                            {r.sha256Hash ? `${r.sha256Hash.slice(0, 16)}...` : '-'}
                                        </td>
                                        <td className="p-4 font-mono text-xs">
                                            {validTx && etherscanHref ? (
                                                <a
                                                    href={etherscanHref}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 text-[#3B82F6] hover:underline"
                                                >
                                                    <span>{r.txHash.slice(0, 14)}...</span>
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </a>
                                            ) : (
                                                <span className="text-[#9CA3AF]">Not on Sepolia</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-xs">{r.blockNumber ?? '-'}</td>
                                        <td className="p-4 text-xs">
                                            {isLegacy ? (
                                                <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[#9CA3AF]">
                                                    Off-chain (Legacy)
                                                </span>
                                            ) : (
                                                <span className="text-[#60A5FA] font-medium">Ethereum Sepolia</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <span
                                                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${r.status === 'Confirmed' && !isLegacy
                                                    ? 'bg-emerald-500/15 text-emerald-400'
                                                    : 'bg-amber-500/15 text-amber-300'
                                                    }`}
                                            >
                                                {isLegacy ? 'Off-chain (Legacy)' : r.status}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}