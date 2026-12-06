import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function PasskeyVerificationPage() {
    const [files, setFiles] = useState([]);
    const [isLoadingFiles, setIsLoadingFiles] = useState(true);
    const [fileId, setFileId] = useState('');
    const [passkey, setPasskey] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        setIsLoadingFiles(true);
        member4Api
            .getEncryptionStatus()
            .then((d) => setFiles((d.files || []).filter((f) => f.status === 'Encrypted')))
            .catch((err) => setError(err.message || 'Failed to load files.'))
            .finally(() => setIsLoadingFiles(false));
    }, []);

    const handleVerify = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setMessage('');
        setError('');
        setIsSubmitting(true);
        try {
            const res = await member4Api.verifyPasskey({ fileId, passkey });
            setMessage(res.message);
        } catch (err) {
            setError(err.message || 'Verification failed.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Passkey Verification</h1>
                <p className="text-sm text-[#A1A1B8]">
                    Verify user file passkey via PBKDF2 derivation without storing plaintext passkeys.
                </p>
            </div>

            <form onSubmit={handleVerify} autoComplete="off" className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-6 space-y-4 max-w-xl">
                <select
                    value={fileId}
                    onChange={(e) => setFileId(e.target.value)}
                    disabled={isLoadingFiles || isSubmitting}
                    className="w-full bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2.5 text-sm"
                    required
                >
                    <option value="">
                        {isLoadingFiles ? 'Loading protected files...' : '-- Select Protected File --'}
                    </option>
                    {files.map((f) => (
                        <option key={f.fileId} value={f.fileId}>
                            {f.fileName} ({f.fileId})
                        </option>
                    ))}
                </select>

                <input
                    type="password"
                    name="verify-passkey-input"
                    autoComplete="new-password"
                    value={passkey}
                    onChange={(e) => setPasskey(e.target.value)}
                    placeholder="Enter file passkey to verify"
                    className="w-full bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2.5 text-sm"
                    required
                />

                <button
                    type="submit"
                    disabled={isSubmitting || isLoadingFiles}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-gradient-to-r from-[#A855F7] to-[#06B6D4] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                    <KeyRound className="w-4 h-4" />
                    {isSubmitting ? 'Verifying Passkey...' : 'Verify Passkey'}
                </button>

                {message && <p className="text-sm text-emerald-400 font-semibold">{message}</p>}
                {error && <p className="text-sm text-rose-400 font-semibold">{error}</p>}
            </form>
        </div>
    );
}