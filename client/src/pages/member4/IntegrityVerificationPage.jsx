import React, { useEffect, useState } from 'react';
import { ShieldCheck, ExternalLink } from 'lucide-react';
import { member4Api } from '../../services/api.js';

async function computeBrowserSha256(file) {
    if (window.crypto?.subtle) {
        const buffer = await file.arrayBuffer();
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer);
        return Array.from(new Uint8Array(hashBuffer))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
    }
    return null;
}

export function IntegrityVerificationPage() {
    const [files, setFiles] = useState([]);
    const [isLoadingFiles, setIsLoadingFiles] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [fileId, setFileId] = useState('');
    const [localFile, setLocalFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [report, setReport] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        setIsLoadingFiles(true);
        setLoadError('');
        member4Api
            .getEncryptionStatus()
            .then((d) => {
                if (active) setFiles(d?.files || []);
            })
            .catch((err) => {
                if (active) setLoadError(err.message || 'Failed to load files from server.');
            })
            .finally(() => {
                if (active) setIsLoadingFiles(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleCheck = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setError('');
        setReport(null);
        if (!localFile) return setError('Please choose a file from your device to check.');

        setIsSubmitting(true);
        try {
            const localSha256 = await computeBrowserSha256(localFile);
            if (localSha256) {
                const data = await member4Api.verifyIntegrity({ fileId, localSha256 });
                setReport(data);
                setIsSubmitting(false);
                return;
            }

            const reader = new FileReader();
            reader.onerror = () => {
                setIsSubmitting(false);
                setError('Could not read the selected file.');
            };
            reader.onload = async () => {
                try {
                    const base64 = String(reader.result || '').split(',')[1] || '';
                    const data = await member4Api.verifyIntegrity({ fileId, fileContentBase64: base64 });
                    setReport(data);
                } catch (err) {
                    setError(err.message || 'Integrity verification failed.');
                } finally {
                    setIsSubmitting(false);
                }
            };
            reader.readAsDataURL(localFile);
        } catch (err) {
            setError(err.message || 'Integrity verification failed.');
            setIsSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Check File Authenticity</h1>
                <p className="text-sm text-[#9CA3AF]">
                    Verify that your file has not been modified by comparing it against the Ethereum Sepolia blockchain.
                </p>
            </div>

            {loadError && (
                <div className="p-3 rounded-[10px] bg-rose-500/15 border border-rose-500/30 text-sm text-rose-300 font-medium max-w-2xl">
                    {loadError}
                </div>
            )}

            <form onSubmit={handleCheck} className="bg-[#131720] border border-white/[0.08] rounded-[14px] p-6 space-y-4 max-w-2xl">
                <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1.5">1. Select Registered File</label>
                    <select
                        value={fileId}
                        onChange={(e) => setFileId(e.target.value)}
                        disabled={isLoadingFiles || isSubmitting}
                        className="w-full bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2.5 text-sm text-[#F3F4F6]"
                        required
                    >
                        <option value="">
                            {isLoadingFiles
                                ? 'Loading registered files...'
                                : files.length === 0
                                    ? '-- No files registered yet --'
                                    : '-- Choose a File --'}
                        </option>
                        {files.map((f) => (
                            <option key={f.fileId} value={f.fileId}>
                                {f.fileName} ({f.fileId})
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1.5">2. Select File From Your Device to Check</label>
                    <input
                        type="file"
                        disabled={isSubmitting}
                        onChange={(e) => setLocalFile(e.target.files[0] || null)}
                        className="w-full bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2 text-sm text-[#F3F4F6]"
                        required
                    />
                </div>

                <button
                    type="submit"
                    disabled={isSubmitting || isLoadingFiles || files.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                    <ShieldCheck className="w-4 h-4" />
                    {isSubmitting ? 'Checking on Blockchain...' : 'Check File Integrity'}
                </button>

                {error && <p className="text-sm text-rose-400 font-medium">{error}</p>}
            </form>

            {report && (
                <div className="bg-[#131720] border border-white/[0.1] rounded-[14px] p-6 space-y-3 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold ${report.isMatch ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                                }`}
                        >
                            {report.isMatch ? 'Authentic File: No Changes Detected' : 'Warning: File Has Been Modified!'}
                        </span>

                        {report.verifiedOnChain && report.onChainMatches && (
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-400">
                                Verified on Ethereum Sepolia
                            </span>
                        )}
                    </div>

                    <p className="text-sm">
                        <strong className="text-[#9CA3AF]">Your File Fingerprint:</strong>{' '}
                        <span className="font-mono text-xs text-[#60A5FA] break-all">{report.localSha256}</span>
                    </p>
                    <p className="text-sm">
                        <strong className="text-[#9CA3AF]">Saved Original Fingerprint:</strong>{' '}
                        <span className="font-mono text-xs text-[#9CA3AF] break-all">{report.blockchainSha256}</span>
                    </p>

                    {report.etherscanUrl && (
                        <a
                            href={report.etherscanUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:underline pt-1"
                        >
                            <span>View Proof on Sepolia Etherscan</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                    )}
                </div>
            )}
        </div>
    );
}