"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Address, Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useSignTypedData, useWriteContract } from "wagmi";
import {
  authorizationWindow,
  bip21,
  btcRelayAbi,
  claimArgs,
  erc20Abi,
  explorerFor,
  lifeboatAbi,
  receiveWithAuthorizationTypes,
  reverseHex,
  tusd8Domain,
} from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { explain } from "@/lib/errors";
import { LogoMark } from "@/components/Logo";
import { QrCode } from "@/components/QrCode";
import { impliedPrice, relay, useBitcoinTx, useGasless, sats, short, usd8, useContracts, useOffer, usePayment, useRelayStatus, useSettleTx } from "@/lib/lifeboat";

type StopState = "done" | "now" | "later";

function Stop({ state, title, chain, detail }: { state: StopState; title: string; chain: "Aevum" | "Bitcoin"; detail: React.ReactNode }) {
  return (
    <li className={state}>
      <span className="dot" aria-hidden="true" />
      <div className="body">
        <div className="top">
          <span className="title">
            {title}
            <span className="sr-only">{state === "done" ? " (done)" : state === "now" ? " (in progress)" : ""}</span>
          </span>
          <span className={`chain ${chain === "Bitcoin" ? "btc" : ""}`}>{chain.toUpperCase()}</span>
        </div>
        <span className="detail">{detail}</span>
      </div>
    </li>
  );
}

function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy"
      onClick={() => navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
    >
      {done ? "Copied" : label}
    </button>
  );
}

const REVERTED = "Aevum rejected the transaction, so nothing changed. Check your tUSD8 balance and the offer's state, then try again.";

/** One offer, at /offer?id=N (a query, not a path segment, so the app can be served as static files). */
export function OfferView() {
  const raw = useSearchParams().get("id") ?? "";
  const id = /^\d+$/.test(raw) ? BigInt(raw) : undefined;
  const { boat, relay: relayAddress, chainId, net } = useContracts();
  const gasless = useGasless();
  const { address: me, isConnected } = useAccount();
  const client = usePublicClient({ chainId });
  const { signTypedDataAsync } = useSignTypedData();
  const { writeContractAsync } = useWriteContract();
  const { offer, reservation, window, bond, minConfirmations, token, isLoading, failed, refetch } = useOffer(id);
  const status = useRelayStatus();
  const payment = usePayment(offer, reservation?.sats, reservation?.afterHeight);
  const p = payment.data;
  const filledTxid = offer?.status === "Filled" ? offer.filledTx.slice(2) : undefined;
  const paidTx = useBitcoinTx(filledTxid);
  const settleTx = useSettleTx(id, offer?.status === "Filled");

  const conf = useReadContract({
    address: relayAddress,
    abi: btcRelayAbi,
    functionName: "confirmations",
    args: [BigInt(p?.height ?? 0), `0x${p?.blockHash ? reverseHex(p.blockHash) : "0".repeat(64)}` as Hex],
    chainId,
    query: { enabled: Boolean(relayAddress && p?.height && p.blockHash), refetchInterval: 15_000 },
  });

  const myBalance = useReadContract({
    address: token as Address | undefined,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [me ?? "0x0000000000000000000000000000000000000000"],
    chainId,
    query: { enabled: Boolean(token && me), refetchInterval: 15_000 },
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // An action can remove its own button (Cancel, Expire); keep keyboard focus on the pass, not the page body.
  const passRef = useRef<HTMLElement>(null);
  const keepFocus = () =>
    setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) passRef.current?.focus();
    }, 0);

  async function run(label: string, fn: () => Promise<Hex>) {
    setError(null);
    setNote(null);
    setBusy(label);
    try {
      const hash = await fn();
      setBusy("Waiting for Aevum…");
      const receipt = await client!.waitForTransactionReceipt({ hash });
      await refetch();
      if (receipt.status === "reverted") throw new Error(REVERTED);
      return hash;
    } catch (e) {
      setNote(null);
      setError(e instanceof Error && e.message === REVERTED ? REVERTED : explain(e));
    } finally {
      setBusy(null);
      keepFocus();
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
      if ((await client!.waitForTransactionReceipt({ hash: approve })).status === "reverted") throw new Error(REVERTED);
      // Dry-run first, so a revert shows its reason here instead of costing gas.
      await client!.simulateContract({ address: boat!, abi: lifeboatAbi, functionName: "reserve", args: [id!], account: me });
      setBusy("Reserve in your wallet…");
      return writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "reserve", args: [id!], chainId, type: "legacy" });
    });

  // With a relayer the server builds the proof and pays the gas; without one (the static site) the
  // browser builds it from mempool.space and the connected wallet sends the claim. Either way the
  // contract pays only the taker.
  const settle = () =>
    run("Building the Merkle proof…", async () => {
      let hash: Hex;
      if (gasless) {
        hash = (await relay({ action: "claim", chainId, id: id! })).hash;
      } else {
        if (!p?.txid) throw new Error("No Bitcoin payment found yet.");
        const a = await claimArgs(bitcoinNetwork, p.txid);
        setBusy("Send the claim from your wallet…");
        hash = await writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "claim", args: [id!, a.rawTx, a.height, a.siblings, a.index], chainId, type: "legacy" });
      }
      setNote("Settled: the tUSD8 and the bond went to the taker.");
      return hash;
    });

  const cancel = () => run("Cancel in your wallet…", () => writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "cancelOffer", args: [id!], chainId, type: "legacy" }));
  const expire = () => run("Expire in your wallet…", () => writeContractAsync({ address: boat!, abi: lifeboatAbi, functionName: "expire", args: [id!], chainId, type: "legacy" }));

  if (!boat) return <main className="shell"><p className="empty">Lifeboat isn&apos;t deployed on {net.label} yet.</p></main>;
  if (id !== undefined && failed && !offer) {
    return (
      <main className="shell">
        <p className="empty" role="alert">
          Couldn&apos;t read offer #{raw}: Aevum&apos;s RPC didn&apos;t answer. This page tries again on its own. <Link href="/">Back to the offers.</Link>
        </p>
      </main>
    );
  }
  if (id === undefined || (!isLoading && !offer)) {
    return (
      <main className="shell">
        <p className="empty">
          {raw ? `There is no offer #${raw}.` : "This link doesn't name an offer."} <Link href="/">Back to the offers.</Link>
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

  const seat = offer.id.toString().padStart(2, "0");
  const filled = offer.status === "Filled";
  const cancelled = offer.status === "Cancelled";
  // A filled offer's reservation is deleted; the payment that landed was the last reservation's, priceSats + reservations.
  const fare = reservation?.sats ?? (filled ? offer.priceSats + BigInt(offer.reservations) : offer.priceSats);
  const stage = filled ? 4 : cancelled ? 0 : verified ? 3 : p ? 2 : offer.status === "Reserved" ? 1 : 0;
  const stubText = cancelled ? "CANCELLED" : ["OPEN FOR BOARDING", "WAITING FOR THE BITCOIN FARE", "FARE SEEN ON BITCOIN", "BLOCK VERIFIED ON AEVUM", "LANDED"][stage];
  const paidHeight = paidTx.data?.status.block_height;
  const aevumExplorer = net.hasExplorer ? net.chain.blockExplorers?.default.url : undefined;
  const at = (n: number): StopState => (stage > n || offer.status === "Filled" ? "done" : stage === n ? "now" : "later");
  const band =
    offer.status === "Reserved"
      ? { cls: "", right: isTaker ? "Reserved by you" : `Reserved by ${short(reservation!.taker, 4)}` }
      : offer.status === "Filled"
        ? { cls: "good", right: "Landed" }
        : offer.status === "Cancelled"
          ? { cls: "void", right: "Cancelled" }
          : { cls: "ink", right: isMaker ? "Your offer" : "Boarding" };

  return (
    <main className="shell">
      <Link href="/" style={{ fontWeight: 600 }}>
        ← Departures
      </Link>

      <div className="trade">
        <section aria-label={`Boarding pass, seat ${seat}`} className="pass" ref={passRef} tabIndex={-1}>
          <div className="pass-main">
            <div className={`pass-band ${band.cls}`}>
              <span>Boarding pass · seat {seat}</span>
              <span>{band.right}</span>
            </div>
            <div className="pass-body">
              <div className="wide route">
                <div>
                  <div className="label">From</div>
                  <div className="disp">BTC</div>
                </div>
                <div className="dash" aria-hidden="true" />
                <div>
                  <div className="label">To</div>
                  <div className="disp">Aevum</div>
                </div>
              </div>

              <div className="wide ruled">
                <div className="label">{offer.status === "Reserved" ? "Fare · send exactly" : filled ? "Fare paid" : "Fare"}</div>
                <div className="split">
                  <span className={`disp fare-big ${filled || cancelled ? "settled" : ""}`}>{sats(fare)} sats</span>
                  {offer.status === "Reserved" && reservation && <Copy text={(Number(reservation.sats) / 1e8).toFixed(8)} label={`Copy ${(Number(reservation.sats) / 1e8).toFixed(8)}`} />}
                </div>
                <p className="fine" style={{ marginTop: 4 }}>
                  {offer.status === "Reserved" && reservation
                    ? `The final ${Number(reservation.sats) - Number(offer.priceSats) === 1 ? "sat is" : `${Number(reservation.sats) - Number(offer.priceSats)} sats are`} this reservation's fingerprint. ${sats(reservation.sats - 1n)} or ${sats(reservation.sats + 1n)} won't board.`
                    : offer.status === "Open"
                      ? "Reserving adds a sat or two to the fare, so your payment can only match your reservation."
                      : filled
                        ? `Asked ${sats(offer.priceSats)} sats; the final sat marked the taker's reservation.`
                        : "Cancelled before anyone reserved it. Don't send bitcoin for this offer."}
                </p>
              </div>

              <div className="wide">
                <div className="label">
                  {filled ? "Paid to" : cancelled ? "Maker's address · closed" : "Pay to"} · Bitcoin {bitcoinNetwork}
                </div>
                <div className="split nowrap">
                  <span className={`addr ${cancelled ? "struck" : ""}`}>{offer.address}</span>
                  {offer.status === "Reserved" && <Copy text={offer.address} />}
                </div>
              </div>

              <div className="fact">
                <div className="label">{filled ? "Taker landed with" : cancelled ? "Was offered" : "You land with"}</div>
                <div className="disp">{usd8(offer.amount)} tUSD8</div>
                <div className="fine">
                  {cancelled
                    ? "returned to the maker"
                    : bond !== undefined
                      ? `plus ${filled ? "the" : "your"} ${usd8(reservation?.bond ?? bond)} bond back`
                      : " "}
                </div>
              </div>
              <div className="fact">
                {offer.status === "Reserved" && window ? (
                  <>
                    <div className="label">{window.left > 0n ? "Boarding closes" : "Boarding"}</div>
                    <div className="disp">{window.left > 0n ? `${window.left} block${window.left === 1n ? "" : "s"}` : "Closed"}</div>
                    <div className="fine">counted in Bitcoin work, not minutes</div>
                  </>
                ) : (
                  <>
                    <div className="label">Rate</div>
                    <div className="disp">{impliedPrice(offer.amount, offer.priceSats)}</div>
                    <div className="fine">tUSD8 per bitcoin · maker {short(offer.maker, 4)}{isMaker ? " (you)" : ""}</div>
                  </>
                )}
              </div>
            </div>

            <div className="pass-foot">
              {offer.status === "Open" &&
                (!isConnected ? (
                  <p className="fine">Connect a wallet on {net.label} to reserve this seat.</p>
                ) : isMaker ? (
                  <div className="row">
                    <span className="fine">This is your offer. No one has reserved it, so you can take your tUSD8 back.</span>
                    <button type="button" className="btn ghost small" disabled={Boolean(busy)} onClick={cancel}>
                      {busy ?? "Cancel offer"}
                    </button>
                  </div>
                ) : bond !== undefined && myBalance.data !== undefined && myBalance.data < bond ? (
                  <p className="notice bad">
                    <span>
                      The bond is {usd8(bond)} tUSD8 and this wallet has {usd8(myBalance.data)}. Get test tUSD8 from the{" "}
                      <Link href="/how#faucets">faucet</Link>, then reserve.
                    </span>
                  </p>
                ) : (
                  <>
                    <p className="fine">
                      Reserving locks a bond of {usd8(bond)} tUSD8. Pay within 12 Bitcoin blocks and the bond comes back with your tUSD8;
                      miss the window and it goes to the maker.
                    </p>
                    <div className="row">
                      {gasless && (
                        <button type="button" className="btn big" disabled={Boolean(busy) || bond === undefined} onClick={reserveGasless}>
                          {busy ?? "Reserve seat · sign, no gas"}
                        </button>
                      )}
                      <button type="button" className={gasless ? "btn ghost big" : "btn big"} disabled={Boolean(busy) || bond === undefined} onClick={reserveWithWallet}>
                        {busy && !gasless ? busy : gasless ? "Pay my own gas" : "Approve bond and reserve"}
                      </button>
                    </div>
                  </>
                ))}

              {offer.status === "Reserved" && reservation && (
                <>
                  {window?.left === 0n && !p ? (
                    <p className="notice bad">
                      The payment window has closed. Don&apos;t send bitcoin now: a payment mined after the window can&apos;t settle.
                      {window.expirable ? " The reservation can be expired, which reopens the offer." : ""}
                    </p>
                  ) : (
                    isTaker &&
                    !p && (
                      <div className="pay-qr">
                        <QrCode value={bip21(offer.address, reservation.sats)} label={`Bitcoin payment request: ${sats(reservation.sats)} sats to ${offer.address}`} />
                        <div className="stack" style={{ gap: 10 }}>
                          <p className="fine">
                            Scan with a phone wallet on Bitcoin {bitcoinNetwork}. The address and the exact {sats(reservation.sats)} sats are filled in;
                            check both before you send.
                          </p>
                          <a className="btn big block" href={bip21(offer.address, reservation.sats)}>
                            Open in a Bitcoin wallet
                          </a>
                        </div>
                      </div>
                    )
                  )}
                  <div className="row">
                    <button type="button" className={isTaker ? "btn ghost" : "btn"} disabled={Boolean(busy) || !verified || (!gasless && !isConnected)} onClick={settle}>
                      {busy ?? "Settle now"}
                    </button>
                    {window?.expirable && (
                      <button type="button" className="btn ghost" disabled={Boolean(busy)} onClick={expire}>
                        Expire reservation
                      </button>
                    )}
                  </div>
                  {!busy && !verified && (
                    <p className="fine">
                      Settling opens once the payment&apos;s block is verified on Aevum
                      {window?.expirable ? "." : "; a keeper usually does it within minutes."}
                    </p>
                  )}
                  {!busy && verified && !gasless && !isConnected && <p className="fine">Connect a wallet to send the settle transaction, or let a keeper do it.</p>}
                </>
              )}

              {offer.status === "Filled" && (
                <dl className="kv">
                  <dt>Bitcoin tx</dt>
                  <dd>
                    <a href={`${explorer}/tx/${offer.filledTx.slice(2)}`} target="_blank" rel="noreferrer">
                      {short(offer.filledTx.slice(2), 12)}
                    </a>
                    {paidHeight ? ` · block ${paidHeight.toLocaleString("en-US")}` : ""}
                  </dd>
                  <dt>Settled on Aevum</dt>
                  <dd>
                    {settleTx.data ? (
                      aevumExplorer ? (
                        <a href={`${aevumExplorer}/tx/${settleTx.data}`} target="_blank" rel="noreferrer">
                          {short(settleTx.data, 8)}
                        </a>
                      ) : (
                        short(settleTx.data, 8)
                      )
                    ) : settleTx.isPending ? (
                      "looking up…"
                    ) : (
                      "not found"
                    )}
                  </dd>
                </dl>
              )}

              {offer.status === "Cancelled" && <p className="fine">The maker cancelled this offer and took the tUSD8 back.</p>}

              {error && <div className="notice bad" role="alert">{error}</div>}
              {note && <div className="notice good" role="status">{note}</div>}
            </div>
          </div>

          <div className="stub">
            <LogoMark size={132} lit={stage} label={`Progress: ${stage} of 4 stages done`} />
            <div className="disp">{stage} / 4</div>
            <div className="label" style={{ textAlign: "center" }}>{stubText}</div>
          </div>
        </section>

        <section aria-labelledby="journey" className="stack">
          <h2 id="journey">Journey</h2>
          <ol className="journey">
            <Stop
              state={offer.status === "Open" ? "now" : cancelled ? "later" : "done"}
              chain="Aevum"
              title="Seat reserved"
              detail={
                reservation
                  ? `bond ${usd8(reservation.bond)} tUSD8 locked · fare fixed at ${sats(reservation.sats)} sats`
                  : offer.status === "Open"
                    ? "waiting for a taker"
                    : cancelled
                      ? "never: the maker cancelled the offer"
                      : `fare fixed at ${sats(fare)} sats`
              }
            />
            <Stop
              state={offer.status === "Filled" || p ? "done" : offer.status === "Reserved" ? "now" : "later"}
              chain="Bitcoin"
              title="Fare paid"
              detail={
                p || filledTxid ? (
                  <a href={`${explorer}/tx/${p?.txid ?? filledTxid}`} target="_blank" rel="noreferrer" className="mono">
                    tx {short(p?.txid ?? filledTxid!, 10)}
                  </a>
                ) : offer.status === "Reserved" && reservation ? (
                  `watching for ${sats(reservation.sats)} sats to ${short(offer.address, 6)}`
                ) : (
                  "an ordinary Bitcoin transaction"
                )
              }
            />
            <Stop
              state={offer.status === "Filled" || p?.height ? "done" : p ? "now" : "later"}
              chain="Bitcoin"
              title="Mined in a block"
              detail={
                p?.height || paidHeight
                  ? `block ${(p?.height ?? paidHeight)!.toLocaleString("en-US")}`
                  : p
                    ? "in the mempool, waiting for a miner"
                    : "its header carries the Merkle root"
              }
            />
            <Stop
              state={offer.status === "Filled" || verified ? "done" : p?.height ? "now" : "later"}
              chain="Aevum"
              title="Block verified by BtcRelay"
              detail={`proof-of-work and chain link checked · tip ${status.relayHeight !== undefined ? Number(status.relayHeight).toLocaleString("en-US") : "…"}`}
            />
            <Stop
              state={offer.status === "Filled" ? "done" : verified && confirmations >= need ? "now" : "later"}
              chain="Aevum"
              title="Landed"
              detail={
                filled
                  ? "Merkle proof and exact amount checked, tUSD8 and bond released to the taker"
                  : verified
                    ? `${confirmations}/${need} confirmations · Merkle proof and amount checked`
                    : "Merkle proof and exact amount checked, tUSD8 released to the taker"
              }
            />
          </ol>
          <p className="fine" style={{ borderTop: "1px solid var(--rule)", paddingTop: 16 }}>
            A keeper settles on its own once the block is verified. Anyone may press settle; the tUSD8 can only go to the taker.
          </p>
        </section>
      </div>
    </main>
  );
}
