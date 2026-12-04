import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function PasskeyVerificationPage() {
    const [files, setFiles] = useState([]);
    const [fileId, setFileId] = useState('');
    const [passkey, setPasskey] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        member4Api.getEncryptionStatus().then((d) => setFiles(d.files || [])).catch(() => { });
    }, []);

    const handleVerify = async (e) => {
        e.preventDefault();
        setMessage('');
        setError('');
        try {
            const res = await member4Api.verifyPasskey({ fileId, passkey });
            setMessage(res.message);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Passkey Verification</h1>
                <p className="text-sm text-[#A1A1B8]">Verify user file passkey via PBKDF2 derivation without storing plaintext passkeys.</p>
            </div>

            <form onSubmit={handleVerify} className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-6 space-y-4 max-w-xl">
                <select
                    value={fileId}
                    onChange={(e) => setFileId(e.target.value)}
                    className="w-full bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2.5 text-sm"
                    required
                >
                    <option value="">-- Select Protected File --</option>
                    {files.map((f) => (
                        <option key={f.fileId} value={f.fileId}>{f.fileName} ({f.fileId})</option>
                    ))}
                </select>

                <input
                    type="password"
                    value={passkey}
                    onChange={(e) => setPasskey(e.target.value)}
                    placeholder="Enter Passkey to Verify (Demo: Crypto@123)"
                    className="w-full bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2.5 text-sm"
                    required
                />

                <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-gradient-to-r from-[#A855F7] to-[#06B6D4] text-sm font-semibold text-white cursor-pointer"
                >
                    <KeyRound className="w-4 h-4" /> Verify Passkey
                </button>

                {message && <p className="text-sm text-emerald-400 font-semibold">{message}</p>}
                {error && <p className="text-sm text-rose-400 font-semibold">{error}</p>}
            </form>
        </div>
    );
}