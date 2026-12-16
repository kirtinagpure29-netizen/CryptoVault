import React, { useEffect, useState } from 'react';
import { Unlock, Download } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function DecryptionPage() {
    const [files, setFiles] = useState([]);
    const [isLoadingFiles, setIsLoadingFiles] = useState(true);
    const [fileId, setFileId] = useState('');
    const [passkey, setPasskey] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        setIsLoadingFiles(true);
        member4Api
            .getEncryptionStatus()
            .then((d) => setFiles((d.files || []).filter((f) => f.status === 'Encrypted')))
            .catch((err) => setError(err.message || 'Failed to load encrypted files.'))
            .finally(() => setIsLoadingFiles(false));
    }, []);

    const handleDecrypt = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setError('');
        setResult(null);
        setIsSubmitting(true);
        try {
            const data = await member4Api.decryptFile({ fileId, passkey });
            setResult(data);
        } catch (err) {
            setError(err.message || 'Decryption failed.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDownload = () => {
        const binary = atob(result.decryptedBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes]);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = result.fileName;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Secure File Decryption</h1>
                <p className="text-sm text-[#9CA3AF]">
                    Decrypt AES-256-GCM files and validate integrity against blockchain SHA-256 hash.
                </p>
            </div>

            <form onSubmit={handleDecrypt} autoComplete="off" className="bg-[#131720] border border-white/[0.08] rounded-[14px] p-6 space-y-4 max-w-2xl">
                <div>
                    <label className="block text-sm text-[#9CA3AF] mb-1.5">Select Encrypted File</label>
                    <select
                        value={fileId}
                        onChange={(e) => setFileId(e.target.value)}
                        disabled={isLoadingFiles || isSubmitting}
                        className="w-full bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2.5 text-sm"
                        required
                    >
                        <option value="">
                            {isLoadingFiles ? 'Loading encrypted files...' : '-- Choose Encrypted File --'}
                        </option>
                        {files.map((f) => (
                            <option key={f.fileId} value={f.fileId}>
                                {f.fileName} ({f.fileId})
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm text-[#9CA3AF] mb-1.5">File Passkey</label>
                    <input
                        type="password"
                        name="decrypt-file-passkey"
                        autoComplete="new-password"
                        value={passkey}
                        onChange={(e) => setPasskey(e.target.value)}
                        placeholder="Enter your file encryption passkey"
                        className="w-full bg-[#0E1117] border border-white/[0.08] rounded-[10px] px-3 py-2.5 text-sm"
                        required
                    />
                </div>

                <button
                    type="submit"
                    disabled={isSubmitting || isLoadingFiles}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                    <Unlock className="w-4 h-4" />
                    {isSubmitting ? 'Decrypting & Verifying...' : 'Decrypt & Verify Integrity'}
                </button>

                {error && <p className="text-sm text-[#F43F5E] font-medium">{error}</p>}
            </form>

            {result && (
                <div className="bg-[#131720] border border-emerald-500/40 rounded-[14px] p-6 space-y-3 max-w-2xl">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400">
                            AES-GCM AuthTag Valid
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-400">
                            Blockchain SHA-256 Matched
                        </span>
                    </div>
                    <p className="text-sm">
                        <strong className="text-[#9CA3AF]">SHA-256:</strong>{' '}
                        <span className="font-mono text-xs text-[#3B82F6] break-all">{result.computedSha256}</span>
                    </p>
                    <p className="text-sm">
                        <strong className="text-[#9CA3AF]">Blockchain Tx:</strong>{' '}
                        <span className="font-mono text-xs text-[#3B82F6] break-all">{result.txHash}</span>
                    </p>
                    <button
                        type="button"
                        onClick={handleDownload}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
                    >
                        <Download className="w-4 h-4" /> Download {result.fileName}
                    </button>
                </div>
            )}
        </div>
    );
}