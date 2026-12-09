"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { parseEventLogs, parseUnits, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useSignTypedData, useWriteContract } from "wagmi";
import {
  addressToScript,
  authorizationWindow,
  erc20Abi,
  lifeboatAbi,
  receiveWithAuthorizationTypes,
  TUSD8_DECIMALS,
  tusd8Domain,
} from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { explain } from "@/lib/errors";
import { impliedPrice, relay, useGasless, sats, usd8, useContracts } from "@/lib/lifeboat";

export default function NewOfferPage() {
  const router = useRouter();
  const { address: maker, isConnected } = useAccount();
  const { boat, chainId } = useContracts();
  const gasless = useGasless();
  const client = usePublicClient({ chainId });
  const { signTypedDataAsync } = useSignTypedData();
  const { writeContractAsync } = useWriteContract();

  const [amount, setAmount] = useState("25");
  const [price, setPrice] = useState("30000");
  const [btcAddress, setBtcAddress] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const token = useReadContract({ address: boat, abi: lifeboatAbi, functionName: "token", chainId, query: { enabled: Boolean(boat) } });
  const balance = useReadContract({
    address: token.data,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [maker ?? "0x0000000000000000000000000000000000000000"],
    chainId,
    query: { enabled: Boolean(token.data && maker) },
  });

  let amountUnits: bigint | undefined;
  try {
    amountUnits = amount.trim() ? parseUnits(amount.trim(), TUSD8_DECIMALS) : undefined;
  } catch {
    amountUnits = undefined;
  }
  const priceSats = /^\d{1,16}$/.test(price.trim()) ? BigInt(price.trim()) : undefined;
  const script = btcAddress.trim() ? addressToScript(btcAddress.trim(), bitcoinNetwork) : null;
  const prefix = bitcoinNetwork === "mainnet" ? "bc1" : "tb1";
  const valid = amountUnits !== undefined && amountUnits >= 1_000_000n && amountUnits <= 1_000_000_000n && priceSats !== undefined && priceSats >= 1000n && script;

  async function idFromReceipt(hash: Hex) {
    const receipt = await client!.waitForTransactionReceipt({ hash });
    const [created] = parseEventLogs({ abi: lifeboatAbi, logs: receipt.logs, eventName: "OfferCreated" });
    return created?.args.id;
  }

  async function submitGasless() {
    if (!valid || !maker || !boat || !token.data || !client) return;
    setError(null);
    try {
      setBusy("Sign in your wallet…");
      const nonce = await client.readContract({ address: boat, abi: lifeboatAbi, functionName: "offerNonce", args: [maker, amountUnits!, priceSats!, script!] });
      const { validAfter, validBefore } = authorizationWindow(1800);
      const signature = await signTypedDataAsync({
        domain: tusd8Domain(chainId, token.data as Address),
        types: receiveWithAuthorizationTypes,
        primaryType: "ReceiveWithAuthorization",
        message: { from: maker, to: boat, value: amountUnits!, validAfter, validBefore, nonce },
      });
      setBusy("Submitting through the relayer…");
      const { hash } = await relay({ action: "offer", chainId, maker, amount: amountUnits, priceSats, script, validAfter, validBefore, signature });
      setBusy("Waiting for Aevum…");
      const id = await idFromReceipt(hash);
      router.push(id ? `/offer?id=${id}` : "/");
    } catch (e) {
      setError(explain(e));
      setBusy(null);
    }
  }

  async function submitWithWallet() {
    if (!valid || !maker || !boat || !token.data || !client) return;
    setError(null);
    try {
      setBusy("Approve tUSD8 in your wallet…");
      const approve = await writeContractAsync({ address: token.data as Address, abi: erc20Abi, functionName: "approve", args: [boat, amountUnits!], chainId, type: "legacy" });
      await client.waitForTransactionReceipt({ hash: approve });
      setBusy("Create the offer in your wallet…");
      const hash = await writeContractAsync({ address: boat, abi: lifeboatAbi, functionName: "createOffer", args: [amountUnits!, priceSats!, script!], chainId, type: "legacy" });
      setBusy("Waiting for Aevum…");
      const id = await idFromReceipt(hash);
      router.push(id ? `/offer?id=${id}` : "/");
    } catch (e) {
      setError(explain(e));
      setBusy(null);
    }
  }

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Maker</p>
          <h1>Offer tUSD8 for bitcoin</h1>
          <p className="lede">
            Lock tUSD8 and name the bitcoin you want for it. A taker pays your address on Bitcoin; once Aevum&apos;s light client has
            the payment with enough proof-of-work on top, the tUSD8 goes to them. Until someone reserves it, you can cancel any time.
          </p>
        </div>
      </div>

      <div className="trade">
        <section className="card">
          <form className="form" onSubmit={(e) => e.preventDefault()}>
            <label>
              tUSD8 to lock
              <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              <span className="hint">
                1 to 1,000 tUSD8. {balance.data !== undefined ? `You have ${usd8(balance.data)}.` : ""}
              </span>
            </label>
            <label>
              Price in sats
              <input className="field" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
              <span className="hint">At least 1,000 sats. Each reservation adds 1 sat, so every taker&apos;s payment has a unique amount.</span>
            </label>
            <label>
              Your Bitcoin {bitcoinNetwork} address
              <input
                className="field"
                placeholder={`${prefix}q…`}
                value={btcAddress}
                onChange={(e) => setBtcAddress(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <span className={`hint ${btcAddress && !script ? "bad" : ""}`}>
                {btcAddress && !script
                  ? `Not a ${bitcoinNetwork} segwit or taproot address. It starts with ${prefix}q or ${prefix}p.`
                  : "A fresh address from your wallet: each address can back one offer only."}
              </span>
            </label>

            {error && <div className="notice bad" role="alert">{error}</div>}

            {!isConnected ? (
              <p className="fine">Connect a wallet on Aevum testnet to make an offer.</p>
            ) : (
              <div className="row" style={{ gap: 10 }}>
                {gasless && (
<button type="button" className="btn big" disabled={!valid || Boolean(busy)} onClick={submitGasless}>
                  {busy ?? "Sign and lock (no gas)"}
                </button>
)}
                <button type="button" className={gasless ? "btn ghost" : "btn big"} disabled={!valid || Boolean(busy)} onClick={submitWithWallet}>
                  {busy && !gasless ? busy : gasless ? "Use my own gas" : "Approve and lock"}
                </button>
              </div>
            )}
          </form>
        </section>

        <aside className="card info">
          <h2>What the offer says</h2>
          <div className="swap" style={{ marginTop: 14 }}>
            <div className="leg">
              <span className="leg-label">You lock</span>
              <span className="big usd">
                {amountUnits !== undefined ? usd8(amountUnits) : "…"}
                <small>tUSD8</small>
              </span>
            </div>
            <div className="leg">
              <span className="leg-label">You receive</span>
              <span className="big btc">
                {priceSats !== undefined ? sats(priceSats) : "…"}
                <small>sats</small>
              </span>
            </div>
            <div className="leg">
              <span className="leg-label">Implied price</span>
              <span className="num">
                {amountUnits && priceSats ? `${impliedPrice(amountUnits, priceSats)} tUSD8 per BTC` : "…"}
              </span>
            </div>
          </div>
          <ul>
            <li>Gasless: you sign one EIP-3009 message; its nonce is derived from these exact terms, so the relayer can&apos;t change them.</li>
            <li>A taker locks a 1% bond (at least 0.1 tUSD8) to reserve. If they don&apos;t pay in time, the bond is yours and the offer reopens.</li>
            <li>
              Need test coins? <Link href="/how#faucets">Faucets</Link>.
            </li>
          </ul>
        </aside>
      </div>
    </main>
  );
}
