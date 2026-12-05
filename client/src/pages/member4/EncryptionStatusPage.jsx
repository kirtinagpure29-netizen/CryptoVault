import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, KeyRound, Upload } from 'lucide-react';
import { member4Api } from '../../services/api.js';

export function EncryptionStatusPage() {
    const [files, setFiles] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);
    const [passkey, setPasskey] = useState('');
    const [statusMsg, setStatusMsg] = useState('');
    const [error, setError] = useState('');

    const loadFiles = async () => {
        try {
            const data = await member4Api.getEncryptionStatus();
            setFiles(data.files || []);
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        loadFiles();
    }, []);

    const handleEncrypt = async (e) => {
        e.preventDefault();
        setError('');
        setStatusMsg('');
        if (!selectedFile) return setError('Please select a file first.');

        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const base64 = reader.result.split(',')[1];
                const res = await member4Api.encryptFile({
                    fileName: selectedFile.name,
                    fileContentBase64: base64,
                    passkey,
                });
                setStatusMsg(`Encrypted ${res.fileName} (${res.fileId}) & anchored at Block #${res.blockNumber}`);
                setPasskey('');
                setSelectedFile(null);
                await loadFiles();
            } catch (err) {
                setError(err.message);
            }
        };
        reader.readAsDataURL(selectedFile);
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Encryption Status</h1>
                <p className="text-sm text-[#A1A1B8]">
                    AES-256-GCM authenticated encryption & PBKDF2 key derivation overview (Demo passkey: <code className="text-[#06B6D4]">Crypto@123</code>)
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-5">
                    <div className="flex items-center gap-2 text-[#06B6D4] text-sm font-medium">
                        <Lock className="w-4 h-4" /> Encrypted Files
                    </div>
                    <p className="text-3xl font-bold mt-2">{files.length}</p>
                </div>
                <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-5">
                    <div className="flex items-center gap-2 text-[#A855F7] text-sm font-medium">
                        <ShieldCheck className="w-4 h-4" /> Cipher Algorithm
                    </div>
                    <p className="text-2xl font-bold mt-2">AES-256-GCM</p>
                </div>
                <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-5">
                    <div className="flex items-center gap-2 text-[#10B981] text-sm font-medium">
                        <KeyRound className="w-4 h-4" /> Key Derivation
                    </div>
                    <p className="text-2xl font-bold mt-2">PBKDF2 (100k)</p>
                </div>
            </div>

            <form onSubmit={handleEncrypt} className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] p-5 space-y-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#A855F7]" /> Encrypt New File & Register Hash
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                        type="file"
                        onChange={(e) => setSelectedFile(e.target.files[0] || null)}
                        className="bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2 text-sm text-[#F3F4F6]"
                        required
                    />
                    <input
                        type="password"
                        placeholder="Enter File Passkey (min 4 chars)"
                        value={passkey}
                        onChange={(e) => setPasskey(e.target.value)}
                        className="bg-[#11121F] border border-[rgba(168,85,247,0.25)] rounded-[10px] px-3 py-2 text-sm text-[#F3F4F6]"
                        required
                    />
                </div>
                <button
                    type="submit"
                    className="px-4 py-2 rounded-[10px] bg-gradient-to-r from-[#A855F7] to-[#06B6D4] text-sm font-semibold text-white cursor-pointer"
                >
                    Encrypt & Anchor on Blockchain
                </button>
                {statusMsg && <p className="text-sm text-[#10B981]">{statusMsg}</p>}
                {error && <p className="text-sm text-[#F43F5E]">{error}</p>}
            </form>

            <div className="bg-[#1B1C2E] border border-[rgba(168,85,247,0.22)] rounded-[14px] overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-[rgba(168,85,247,0.2)] text-[#A1A1B8]">
                        <tr>
                            <th className="p-4">File ID</th>
                            <th className="p-4">File Name</th>
                            <th className="p-4">Algorithm</th>
                            <th className="p-4">Nonce (Hex)</th>
                            <th className="p-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(168,85,247,0.12)]">
                        {files.map((f) => (
                            <tr key={f.fileId}>
                                <td className="p-4 font-mono text-xs text-[#06B6D4]">{f.fileId}</td>
                                <td className="p-4 font-medium">{f.fileName}</td>
                                <td className="p-4">{f.algorithm}</td>
                                <td className="p-4 font-mono text-xs text-[#A1A1B8]">{f.nonceHex}</td>
                                <td className="p-4">
                                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400">
                                        {f.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}