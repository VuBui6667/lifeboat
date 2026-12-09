// Shared plumbing for the Purser scripts: test keys kept in 600-mode files under ~/.lifeboat (only
// addresses and transaction hashes are ever printed), clients for Aevum testnet, and a sender that
// waits for the receipt and names the contract error when a call reverts.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  http,
  ripemd160,
  sha256,
  type Abi,
  type Account,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { aevumTestnet } from "@aevum-kit/aevum";

export const keyDir = process.env.KEY_DIR ?? join(homedir(), ".lifeboat");

export function readKey(file: string): Hex {
  const k = readFileSync(file, "utf8").trim();
  return (k.startsWith("0x") ? k : `0x${k}`) as Hex;
}

/** The key in ~/.lifeboat/<name>, created on first use. */
export function keyFile(name: string): Hex {
  const file = join(keyDir, name);
  if (!existsSync(file)) writeFileSync(file, generatePrivateKey() + "\n", { mode: 0o600 });
  return readKey(file);
}

/** P2WPKH script for a secp256k1 key: OP_0 <hash160(compressed pubkey)>. */
export function p2wpkh(key: Hex): Hex {
  const pub = privateKeyToAccount(key).publicKey.slice(4); // drop 0x04
  const x = pub.slice(0, 64);
  const yOdd = parseInt(pub.slice(126, 128), 16) & 1;
  const compressed = `0x${yOdd ? "03" : "02"}${x}` as Hex;
  return `0x0014${ripemd160(sha256(compressed)).slice(2)}` as Hex;
}

const rpcUrl = process.env.RPC_URL ?? aevumTestnet.rpcUrls.default.http[0];
export const client = createPublicClient({ chain: aevumTestnet, transport: http(rpcUrl) });
export const walletFor = (account: Account) =>
  createWalletClient({ account, chain: aevumTestnet, transport: http(rpcUrl) });

export const log = (...args: unknown[]) => console.log(new Date().toISOString().slice(0, 19), ...args);

export const revertName = (e: unknown) => {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError) return r.data?.errorName ?? r.shortMessage;
    return e.shortMessage;
  }
  return String(e);
};

/** Simulates, sends (legacy, as Aevum's own tools do) and waits; throws with the error name. */
export async function send(account: Account, address: Address, abi: Abi, functionName: string, args: unknown[] = []) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { request, result } = await client.simulateContract({ account, address, abi, functionName, args, type: "legacy" } as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hash = await walletFor(account).writeContract(request as any);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (receipt.status !== "success") throw new Error(`${functionName} reverted: ${hash}`);
  return { hash, result, receipt };
}

/**
 * Sends a call the contract is expected to refuse, with a fixed gas limit so it lands on chain as a
 * failed transaction anyone can inspect. Returns the hash and the error the contract gave.
 */
export async function sendRefused(account: Account, address: Address, abi: Abi, functionName: string, args: unknown[]) {
  let error = "it did not revert";
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await client.simulateContract({ account, address, abi, functionName, args } as any);
  } catch (e) {
    error = revertName(e);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hash = await walletFor(account).writeContract({ address, abi, functionName, args, gas: 300_000n, type: "legacy" } as any);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 });
  return { hash, error, status: receipt.status };
}
