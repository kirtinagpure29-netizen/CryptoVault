import { ethers } from 'ethers';

const LEDGER_ABI = [
    'function recordFile(string fileId, bytes32 sha256Hash) external',
    'function getRecord(string fileId) external view returns (bytes32 sha256Hash, address recordedBy, uint256 timestamp, bool exists)',
    'function verifyFile(string fileId, bytes32 sha256Hash) external view returns (bool matches, uint256 timestamp, address recordedBy)',
];

function getConfig() {
    const rpcUrl = (process.env.SEPOLIA_RPC_URL || '').trim();
    const privateKey = (process.env.SEPOLIA_PRIVATE_KEY || '').trim();
    const contractAddress = (process.env.BLOCKCHAIN_CONTRACT_ADDRESS || '').trim();
    return { rpcUrl, privateKey, contractAddress };
}

export function isBlockchainConfigured() {
    const { rpcUrl, privateKey, contractAddress } = getConfig();
    return Boolean(rpcUrl && privateKey && contractAddress);
}

function toBytes32(sha256Hex) {
    const clean = String(sha256Hex || '').replace(/^0x/i, '').trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(clean)) {
        throw new Error('Invalid SHA-256 hex digest for bytes32.');
    }
    return `0x${clean}`;
}

export async function recordFileHashOnChain(fileId, sha256Hex) {
    const { rpcUrl, privateKey, contractAddress } = getConfig();
    if (!rpcUrl || !privateKey || !contractAddress) {
        console.warn('[Blockchain] Sepolia env vars missing. Saving as Pending / Unconfigured.');
        return {
            txHash: '',
            blockNumber: null,
            contractAddress: '',
            network: 'Off-chain',
            etherscanUrl: '',
            status: 'Pending / Unconfigured',
        };
    }

    try {
        const bytes32Hash = toBytes32(sha256Hex);
        const provider = new ethers.JsonRpcProvider(rpcUrl);
        const wallet = new ethers.Wallet(privateKey, provider);
        const contract = new ethers.Contract(contractAddress, LEDGER_ABI, wallet);

        const tx = await contract.recordFile(String(fileId), bytes32Hash);
        const receipt = await tx.wait(1);
        const txHash = receipt.hash || tx.hash;

        return {
            txHash,
            blockNumber: Number(receipt.blockNumber),
            contractAddress,
            network: 'Ethereum Sepolia',
            etherscanUrl: `https://sepolia.etherscan.io/tx/${txHash}`,
            status: 'Confirmed',
        };
    } catch (err) {
        console.warn('[Blockchain] Sepolia recordFile failed:', err.message);
        return {
            txHash: '',
            blockNumber: null,
            contractAddress,
            network: 'Off-chain',
            etherscanUrl: '',
            status: 'Pending / Unconfigured',
        };
    }
}

export async function verifyFileHashOnChain(fileId, sha256Hex) {
    const { rpcUrl, contractAddress } = getConfig();
    if (!rpcUrl || !contractAddress) {
        return {
            verifiedOnChain: false,
            matches: false,
            timestamp: 0,
            recordedBy: '',
            contractAddress: '',
        };
    }

    try {
        const bytes32Hash = toBytes32(sha256Hex);
        const provider = new ethers.JsonRpcProvider(rpcUrl);
        const contract = new ethers.Contract(contractAddress, LEDGER_ABI, provider);

        const [matches, timestamp, recordedBy] = await contract.verifyFile(
            String(fileId),
            bytes32Hash
        );

        return {
            verifiedOnChain: true,
            matches: Boolean(matches),
            timestamp: Number(timestamp || 0),
            recordedBy: recordedBy === ethers.ZeroAddress ? '' : recordedBy,
            contractAddress,
        };
    } catch (err) {
        console.warn('[Blockchain] Sepolia verifyFile failed:', err.message);
        return {
            verifiedOnChain: false,
            matches: false,
            timestamp: 0,
            recordedBy: '',
            contractAddress,
        };
    }
}