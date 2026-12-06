import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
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
    const [fileId, setFileId] = useState('');
    const [localFile, setLocalFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [report, setReport] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        setIsLoadingFiles(true);
        member4Api
            .getEncryptionStatus()
            .then((d) => setFiles(d.files || []))
            .catch((err) => setError(err.message || 'Failed to load files.'))
            .finally(() => setIsLoadingFiles(false));
    }, []);

    const handleCheck = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setError('');
        setReport(null);
        if (!localFile) return setError('Select a local file to compare.');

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
                <h1 className="text-2xl font-bold text-[#F3F4F6]">File Integrity Verification</h1>
                <p className="text-sm text-[#A1A1B8]">
                    Instant client-side SHA-256 verification against the immutable blockchain record.
                </p>
            </div>

            <form onSubmit={handleCheck} className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-6 space-y-4 max-w-2xl">
                <select
                    value={fileId}
                    onChange={(e) => setFileId(e.target.value)}
                    disabled={isLoadingFiles || isSubmitting}
                    className="w-full bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2.5 text-sm"
                    required
                >
                    <option value="">
                        {isLoadingFiles ? 'Loading registered files...' : '-- Choose Blockchain Registered File --'}
                    </option>
                    {files.map((f) => (
                        <option key={f.fileId} value={f.fileId}>
                            {f.fileName} ({f.fileId})
                        </option>
                    ))}
                </select>

                <input
                    type="file"
                    disabled={isSubmitting}
                    onChange={(e) => setLocalFile(e.target.files[0] || null)}
                    className="w-full bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2 text-sm"
                    required
                />

                <button
                    type="submit"
                    disabled={isSubmitting || isLoadingFiles}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-gradient-to-r from-[#A855F7] to-[#06B6D4] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                    <ShieldCheck className="w-4 h-4" />
                    {isSubmitting ? 'Verifying Hash...' : 'Verify SHA-256 Against Blockchain'}
                </button>

                {error && <p className="text-sm text-rose-400 font-medium">{error}</p>}
            </form>

            {report && (
                <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.25)] rounded-[14px] p-6 space-y-2 max-w-2xl">
                    <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${report.isMatch ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                            }`}
                    >
                        {report.isMatch ? 'VERIFIED: File is Authentic (Untampered)' : 'ALERT: Tampered File Detected!'}
                    </span>
                    <p className="text-sm pt-2">
                        <strong className="text-[#A1A1B8]">Local SHA-256:</strong>{' '}
                        <span className="font-mono text-xs text-[#06B6D4] break-all">{report.localSha256}</span>
                    </p>
                    <p className="text-sm">
                        <strong className="text-[#A1A1B8]">Blockchain SHA-256:</strong>{' '}
                        <span className="font-mono text-xs text-[#A855F7] break-all">{report.blockchainSha256}</span>
                    </p>
                    <p className="text-xs text-[#A1A1B8]">
                        Block #{report.blockNumber} | Tx: {report.txHash}
                    </p>
                </div>
            )}
        </div>
    );
}