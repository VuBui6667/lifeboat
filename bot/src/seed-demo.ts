// Seeds the demo on Aevum testnet: a relayer wallet, two gasless offers paid to fresh testnet4
// addresses, and one gasless reservation. Every key is a throwaway test key written to a 600-mode
// file in ~/.lifeboat; nothing is printed except addresses and transaction hashes.
//
//   MAKER_KEY_FILE=~/.lifeboat/ops.key RELAY=… LIFEBOAT=… npx tsx src/seed-demo.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  createPublicClient,
  createWalletClient,
  http,
  keccak256,
  parseEther,
  parseSignature,
  parseUnits,
  ripemd160,
  sha256,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  aevumTestnet,
  authorizationWindow,
  erc20Abi,
  lifeboatAbi,
  receiveWithAuthorizationTypes,
  scriptToAddress,
  TUSD8_ADDRESS,
  tusd8Domain,
} from "@aevum-kit/aevum";

const dir = join(homedir(), ".lifeboat");
const LIFEBOAT = process.env.LIFEBOAT as Address;
const readKey = (file: string) => {
  const k = readFileSync(file, "utf8").trim();
  return (k.startsWith("0x") ? k : `0x${k}`) as Hex;
};
const keyFile = (name: string) => {
  const file = join(dir, name);
  if (!existsSync(file)) writeFileSync(file, generatePrivateKey() + "\n", { mode: 0o600 });
  return readKey(file);
};

/** P2WPKH script for a secp256k1 key: OP_0 <hash160(compressed pubkey)>. */
function p2wpkh(key: Hex): Hex {
  const pub = privateKeyToAccount(key).publicKey.slice(4); // drop 0x04
  const x = pub.slice(0, 64);
  const yOdd = parseInt(pub.slice(126, 128), 16) & 1;
  const compressed = `0x${yOdd ? "03" : "02"}${x}` as Hex;
  return `0x0014${ripemd160(sha256(compressed)).slice(2)}` as Hex;
}

const client = createPublicClient({ chain: aevumTestnet, transport: http() });
const maker = privateKeyToAccount(readKey(process.env.MAKER_KEY_FILE!));
const relayer = privateKeyToAccount(keyFile("relayer.key"));
const asMaker = createWalletClient({ account: maker, chain: aevumTestnet, transport: http() });
const asRelayer = createWalletClient({ account: relayer, chain: aevumTestnet, transport: http() });
const wait = (hash: Hex) => client.waitForTransactionReceipt({ hash });

console.log("maker  ", maker.address);
console.log("relayer", relayer.address, "(also the demo taker)");

// 1. Fund the relayer: gas for the web app's gasless relayer, and tUSD8 for a reservation bond.
if ((await client.getBalance({ address: relayer.address })) < parseEther("0.1")) {
  await wait(await asMaker.sendTransaction({ to: relayer.address, value: parseEther("0.3"), type: "legacy" }));
  await wait(
    await asMaker.writeContract({ address: TUSD8_ADDRESS, abi: erc20Abi, functionName: "transfer", args: [relayer.address, parseUnits("0.5", 6)], type: "legacy" }),
  );
  console.log("funded relayer with 0.3 tQDAY + 0.5 tUSD8");
}

// 2. Two gasless offers: the maker signs, the relayer submits.
const offers = [
  { amount: parseUnits("2", 6), priceSats: 2000n, btcKey: "btc-maker-1.key" },
  { amount: parseUnits("1.5", 6), priceSats: 1600n, btcKey: "btc-maker-2.key" },
];
for (const o of offers) {
  const script = p2wpkh(keyFile(o.btcKey));
  const existing = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offerByScript", args: [keccak256(script)] });
  if (existing > 0n) {
    console.log(`offer ${existing} already pays ${scriptToAddress(script, "testnet4")}`);
    continue;
  }
  const nonce = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offerNonce", args: [maker.address, o.amount, o.priceSats, script] });
  const { validAfter, validBefore } = authorizationWindow(1800);
  const sig = parseSignature(
    await maker.signTypedData({
      domain: tusd8Domain(aevumTestnet.id, TUSD8_ADDRESS),
      types: receiveWithAuthorizationTypes,
      primaryType: "ReceiveWithAuthorization",
      message: { from: maker.address, to: LIFEBOAT, value: o.amount, validAfter, validBefore, nonce },
    }),
  );
  const hash = await asRelayer.writeContract({
    address: LIFEBOAT,
    abi: lifeboatAbi,
    functionName: "createOfferWithAuthorization",
    args: [maker.address, o.amount, o.priceSats, script, validAfter, validBefore, Number(sig.v ?? 27n + BigInt(sig.yParity ?? 0)), sig.r, sig.s],
    type: "legacy",
  });
  await wait(hash);
  console.log(`offer ${Number(o.amount) / 1e6} tUSD8 for ${o.priceSats} sats → ${scriptToAddress(script, "testnet4")}  ${hash}`);
}

// 3. The relayer wallet reserves offer 1 gaslessly (it signs the bond; anyone could submit it).
if (process.env.RESERVE) {
  const id = BigInt(process.env.RESERVE);
  const bond = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "bondFor", args: [id] });
  const nonce = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "reserveNonce", args: [id] });
  const { validAfter, validBefore } = authorizationWindow(1800);
  const sig = parseSignature(
    await relayer.signTypedData({
      domain: tusd8Domain(aevumTestnet.id, TUSD8_ADDRESS),
      types: receiveWithAuthorizationTypes,
      primaryType: "ReceiveWithAuthorization",
      message: { from: relayer.address, to: LIFEBOAT, value: bond, validAfter, validBefore, nonce },
    }),
  );
  const hash = await asMaker.writeContract({
    address: LIFEBOAT,
    abi: lifeboatAbi,
    functionName: "reserveWithAuthorization",
    args: [id, relayer.address, validAfter, validBefore, Number(sig.v ?? 27n + BigInt(sig.yParity ?? 0)), sig.r, sig.s],
    type: "legacy",
  });
  await wait(hash);
  const res = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "reservation", args: [id] });
  const offer = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offer", args: [id] });
  console.log(`reserved offer ${id}: pay exactly ${res.sats} sats to ${scriptToAddress(offer.script, "testnet4")} after block ${res.afterHeight}  ${hash}`);
}
