import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import solc from 'solc';
import { ethers } from 'ethers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const rpcUrl = (process.env.SEPOLIA_RPC_URL || '').trim();
const privateKey = (process.env.SEPOLIA_PRIVATE_KEY || '').trim();

if (!rpcUrl || !privateKey) {
    console.error('Missing SEPOLIA_RPC_URL or SEPOLIA_PRIVATE_KEY in server/.env');
    process.exit(1);
}

const contractPath = path.resolve(__dirname, 'contracts', 'CryptoVaultLedger.sol');
const source = fs.readFileSync(contractPath, 'utf8');

const input = {
    language: 'Solidity',
    sources: { 'CryptoVaultLedger.sol': { content: source } },
    settings: {
        optimizer: { enabled: true, runs: 200 },
        evmVersion: 'paris',
        outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = (output.errors || []).filter((e) => e.severity === 'error');
if (errors.length > 0) {
    console.error(errors.map((e) => e.formattedMessage).join('\n'));
    process.exit(1);
}
const compiled = output.contracts['CryptoVaultLedger.sol'].CryptoVaultLedger;
if (output.errors) {
    console.error('Solidity compiler errors:', output.errors);
}
const provider = new ethers.JsonRpcProvider(rpcUrl);
const wallet = new ethers.Wallet(privateKey, provider);

console.log('Deploying CryptoVaultLedger to Ethereum Sepolia...');
const factory = new ethers.ContractFactory(compiled.abi, '0x' + compiled.evm.bytecode.object, wallet);
const contract = await factory.deploy();
await contract.waitForDeployment();
const address = await contract.getAddress();

console.log('\nSUCCESS! Contract Deployed!');
console.log('BLOCKCHAIN_CONTRACT_ADDRESS=' + address);