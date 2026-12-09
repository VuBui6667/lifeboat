"use client";

import Link from "next/link";
import { use, useState } from "react";
import type { Address, Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useSignTypedData, useWriteContract } from "wagmi";
import {
  authorizationWindow,
  bip21,
  btcRelayAbi,
  erc20Abi,
  explorerFor,
  lifeboatAbi,
  receiveWithAuthorizationTypes,
  reverseHex,
  tusd8Domain,
} from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { explain } from "@/lib/errors";
import { impliedPrice, relay, useGasless, sats, short, usd8, useContracts, useOffer, usePayment, useRelayStatus } from "@/lib/lifeboat";

type StepState = "done" | "active" | "idle";

function Step({ state, title, detail, value }: { state: StepState; title: string; detail: React.ReactNode; value?: React.ReactNode }) {
  return (
    <li className={`step ${state === "idle" ? "" : state}`}>
      <span className="step-dot" aria-hidden="true">
        {state === "done" ? "✓" : ""}
      </span>
      <div className="step-body">
        <div className="step-top">
          <span className="step-title">{title}</span>
          {value && <span className="step-state">{value}</span>}
        </div>
        <div className="step-who">{detail}</div>
      </div>
    </li>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy"
      onClick={() => navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export default function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = use(params);
  const id = /^\d+$/.test(raw) ? BigInt(raw) : undefined;
  const { boat, relay: relayAddress, chainId, net } = useContracts();
  const gasless = useGasless();
  const { address: me, isConnected } = useAccount();
  const client = usePublicClient({ chainId });
  const { signTypedDataAsync } = useSignTypedData();
  const { writeContractAsync } = useWriteContract();
  const { offer, reservation, window, bond, minConfirmations, token, isLoading, refetch } = useOffer(id);
  const status = useRelayStatus();
  const payment = usePayment(offer, reservation?.sats, reservation?.afterHeight);
  const p = payment.data;

  const conf = useReadContract({
    address: relayAddress,
    abi: btcRelayAbi,
    functionName: "confirmations",
    args: [BigInt(p?.height ?? 0), `0x${p?.blockHash ? reverseHex(p.blockHash) : "0".repeat(64)}` as Hex],
    chainId,
    query: { enabled: Boolean(relayAddress && p?.height && p.blockHash), refetchInterval: 15_000 },
  });

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function run(label: string, fn: () => Promise<Hex>) {
    setError(null);
    setNote(null);
    setBusy(label);
    try {
      const hash = await fn();
      setBusy("Waiting for Aevum…");
      await client!.waitForTransactionReceipt({ hash });
      await refetch();
      return hash;
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(null);
    }
  }

  const reserveGasless = () =>
    run("Sign the bond in your wallet…", async () => {
      const nonce = await client!.readContract({ address: boat!, abi: lifeboatAbi, functionName: "reserveNonce", args: [id!] });
      const { validAfter, validBefore } = authorizationWindow(1800);
      const signature = await signTypedDataAsync({
        domain: tusd8Domain(chainId, token as Address),
        types: receiveWithAuthorizationTypes,
        primaryType: "ReceiveWithAuthorization",
        message: { from: me!, to: boat!, value: bond!, validAfter, validBefore, nonce },
      });
      setBusy("Submitting through the relayer…");
      return (await relay({ action: "reserve", chainId, id: id!, taker: me, validAfter, validBefore, signature })).hash;
    });

  const reserveWithWallet = () =>
    run("Approve the bond in your wallet…", async () => {
      const approve = await writeContractAsync({ address: token as Address, abi: erc20Abi, functionName: "approve", args: [boat!, bond!], chainId, type: "legacy" });
      await client!.waitForTransactionReceipt({ hash: approve });
      setBusy("Reserve in your wallet…");
      return writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "reserve", args: [id!], chainId, type: "legacy" });
    });

  const settle = () =>
    run("Building the Merkle proof…", async () => {
      const { hash } = await relay({ action: "claim", chainId, id: id! });
      setNote("Settled: the tUSD8 and the bond went to the taker.");
      return hash;
    });

  const cancel = () => run("Cancel in your wallet…", () => writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "cancelOffer", args: [id!], chainId, type: "legacy" }));
  const expire = () => run("Expire in your wallet…", () => writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "expire", args: [id!], chainId, type: "legacy" }));

  if (!boat) return <main className="shell"><p className="empty">Lifeboat isn&apos;t deployed on {net.label} yet.</p></main>;
  if (id === undefined || (!isLoading && !offer)) {
    return (
      <main className="shell">
        <p className="empty">
          There is no offer #{raw}. <Link href="/">Back to the offers.</Link>
        </p>
      </main>
    );
  }
  if (!offer) return <main className="shell"><p className="empty">Reading offer #{raw} from Aevum…</p></main>;

  const isMaker = me?.toLowerCase() === offer.maker.toLowerCase();
  const isTaker = reservation && me?.toLowerCase() === reservation.taker.toLowerCase();
  const confirmations = conf.data !== undefined ? Number(conf.data) : 0;
  const need = Number(minConfirmations ?? 1n);
  const verified = p?.height != null && status.relayHeight !== undefined && Number(status.relayHeight) >= p.height && confirmations > 0;
  const explorer = explorerFor(bitcoinNetwork);

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">
            Offer #{offer.id.toString()} · <span className={`status ${offer.status}`}>{offer.status}</span>
          </p>
          <h1>
            <span className="usd">{usd8(offer.amount)} tUSD8</span> for <span className="btc">{sats(offer.priceSats)} sats</span>
          </h1>
          <p className="lede">
            {impliedPrice(offer.amount, offer.priceSats)} tUSD8 per bitcoin. Paid to {short(offer.address, 10)}, an address the maker
            controls on Bitcoin {bitcoinNetwork}. Maker {short(offer.maker, 4)}{isMaker ? " (you)" : ""}.
          </p>
        </div>
      </div>

      <div className="trade">
        <section className="card stack">
          {offer.status === "Open" && (
            <>
              <h2>Take this offer</h2>
              <p className="sub" style={{ margin: 0 }}>
                Reserve it first: you lock a bond of <strong className="usd">{usd8(bond)} tUSD8</strong> and get an exact amount of sats to
                pay. Pay within the window (12 Bitcoin blocks, more if the relay lags) and both the {usd8(offer.amount)} tUSD8 and your bond come back to you. Miss the
                window and the bond goes to the maker.
              </p>
              {!isConnected ? (
                <p className="fine">Connect a wallet on Aevum testnet to reserve.</p>
              ) : isMaker ? (
                <div className="row" style={{ gap: 10, alignItems: "center" }}>
                  <span className="fine">This is your offer. No one has reserved it, so you can take your tUSD8 back.</span>
                  <button type="button" className="btn ghost small" disabled={Boolean(busy)} onClick={cancel}>
                    {busy ?? "Cancel offer"}
                  </button>
                </div>
              ) : (
                <div className="row" style={{ gap: 10 }}>
                  {gasless && (
<button type="button" className="btn big" disabled={Boolean(busy) || bond === undefined} onClick={reserveGasless}>
                    {busy ?? "Sign and reserve (no gas)"}
                  </button>
)}
                  <button type="button" className={gasless ? "btn ghost" : "btn big"} disabled={Boolean(busy) || bond === undefined} onClick={reserveWithWallet}>
                    {busy && !gasless ? busy : gasless ? "Use my own gas" : "Approve bond and reserve"}
                  </button>
                </div>
              )}
            </>
          )}

          {offer.status === "Reserved" && reservation && (
            <>
              <h2>{isTaker ? "Pay this on Bitcoin" : "Reserved: waiting for the Bitcoin payment"}</h2>
              <div className="payto">
                <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                  <span className="amount">{sats(reservation.sats)} sats</span>
                  <Copy text={(Number(reservation.sats) / 1e8).toFixed(8)} />
                </div>
                <div className="row" style={{ justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "nowrap" }}>
                  <span className="addr">{offer.address}</span>
                  <Copy text={offer.address} />
                </div>
                <span className="fine">
                  Exactly this amount, in one transaction, mined after Bitcoin block {Number(reservation.afterHeight).toLocaleString("en-US")}.
                  {window && (window.left > 0n ? ` ${window.left} blocks of window left.` : " The payment window has closed.")}{" "}
                  <a href={bip21(offer.address, reservation.sats)}>Open in a Bitcoin wallet</a>
                </span>
              </div>
              <p className="fine">
                Reserved by {short(reservation.taker, 4)}
                {isTaker ? " (you)" : ""}. The amount ends in {(Number(reservation.sats) - Number(offer.priceSats)).toString()} extra sat
                {Number(reservation.sats) - Number(offer.priceSats) === 1 ? "" : "s"} so it can only match this reservation.
              </p>
              <div className="row" style={{ gap: 10 }}>
                <button type="button" className="btn" disabled={Boolean(busy) || !verified} onClick={settle}>
                  {busy ?? "Settle now"}
                </button>
                {window?.expirable && (
                  <button type="button" className="btn ghost" disabled={Boolean(busy)} onClick={expire}>
                    Expire reservation
                  </button>
                )}
              </div>
              <span className="fine">Anyone can settle; the tUSD8 always goes to the taker. A keeper bot also settles on its own.</span>
            </>
          )}

          {offer.status === "Filled" && (
            <>
              <h2>Filled</h2>
              <p className="sub" style={{ margin: 0 }}>
                The light client verified this Bitcoin payment and the contract paid {usd8(offer.amount)} tUSD8 to the taker.
              </p>
              <dl className="kv">
                <dt>Bitcoin tx</dt>
                <dd>
                  <a href={`${explorer}/tx/${offer.filledTx.slice(2)}`} target="_blank" rel="noreferrer">
                    {short(offer.filledTx.slice(2), 12)}
                  </a>
                </dd>
              </dl>
            </>
          )}

          {offer.status === "Cancelled" && <p className="sub">The maker cancelled this offer and took the tUSD8 back.</p>}

          {error && <div className="notice bad" role="alert">{error}</div>}
          {note && <div className="notice good" role="status">{note}</div>}
        </section>

        <aside className="card">
          <h2>Proof tracker</h2>
          <p className="sub">What Aevum has to see before the tUSD8 moves. Every check runs on chain.</p>
          <ol className="steps">
            <Step
              state={offer.status === "Open" ? "active" : "done"}
              title="Reserved on Aevum"
              detail={reservation ? `bond ${usd8(reservation.bond)} tUSD8 locked` : offer.status === "Open" ? "waiting for a taker" : "done"}
            />
            <Step
              state={offer.status === "Filled" || p ? "done" : offer.status === "Reserved" ? "active" : "idle"}
              title="Payment broadcast on Bitcoin"
              detail={
                p ? (
                  <a href={`${explorer}/tx/${p.txid}`} target="_blank" rel="noreferrer" className="mono">
                    {short(p.txid, 10)}
                  </a>
                ) : offer.status === "Filled" ? (
                  "done"
                ) : (
                  "mempool.space is watched every 20 s"
                )
              }
            />
            <Step
              state={offer.status === "Filled" || p?.height ? "done" : p ? "active" : "idle"}
              title="Mined in a Bitcoin block"
              value={p?.height ? <span className="btc">#{p.height.toLocaleString("en-US")}</span> : undefined}
              detail={p && !p.height ? "in the mempool, waiting for a miner" : "the block's header carries the Merkle root"}
            />
            <Step
              state={offer.status === "Filled" || verified ? "done" : p?.height ? "active" : "idle"}
              title="Header verified by BtcRelay"
              value={status.relayHeight !== undefined ? <span className="btc">tip #{Number(status.relayHeight).toLocaleString("en-US")}</span> : undefined}
              detail="proof-of-work, difficulty and chain link checked on Aevum"
            />
            <Step
              state={offer.status === "Filled" ? "done" : verified && confirmations >= need ? "active" : "idle"}
              title="Settled"
              value={verified ? `${confirmations}/${need} conf` : undefined}
              detail="Merkle proof + exact amount checked, tUSD8 released to the taker"
            />
          </ol>
        </aside>
      </div>
    </main>
  );
}
