"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { parseEventLogs, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useSignTypedData, useWriteContract } from "wagmi";
import {
  authorizationWindow,
  bip21,
  btcRelayAbi,
  claimArgs,
  erc20Abi,
  explorerFor,
  invoicesAbi,
  lifeboatAbi,
  receiveWithAuthorizationTypes,
  reverseHex,
  tusd8Domain,
} from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { explain } from "@/lib/errors";
import { invoiceStage, useInvoice } from "@/lib/invoices";
import { relay, sats, short, usd8, useContracts, useGasless, useOffer, useOffers, usePayment, useRelayStatus } from "@/lib/lifeboat";
import { QrCode } from "@/components/QrCode";
import { Stop } from "@/components/Journey";

const REVERTED = "Aevum rejected the transaction, so nothing changed. Try again in a moment.";
const MAX_MEMO = 120;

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

/** /invoice opens a new invoice; /invoice?id=N is the page the customer pays from. */
export function InvoiceView() {
  const raw = useSearchParams().get("id") ?? "";
  if (!raw) return <NewInvoice />;
  return /^\d+$/.test(raw) ? <InvoiceDetail id={BigInt(raw)} /> : <Missing raw={raw} />;
}

function Missing({ raw }: { raw: string }) {
  return (
    <main className="shell">
      <p className="empty">
        There is no invoice #{raw}. <Link href="/invoice">Open a new invoice.</Link>
      </p>
    </main>
  );
}

// ---------------------------------------------------------------------------------------------
// The merchant: ask for tUSD8, get a link the customer pays in bitcoin
// ---------------------------------------------------------------------------------------------

function NewInvoice() {
  const router = useRouter();
  const { address: me, isConnected } = useAccount();
  const { boat, invoices, chainId, net } = useContracts();
  const gasless = useGasless();
  const client = usePublicClient({ chainId });
  const { signTypedDataAsync } = useSignTypedData();
  const { writeContractAsync } = useWriteContract();
  const { offers, isLoading } = useOffers(200);

  // One choice per amount: the open offer that asks the customer for the fewest sats.
  const choices = useMemo(() => {
    const best = new Map<bigint, (typeof offers)[number]>();
    for (const o of offers) {
      if (o.status !== "Open") continue;
      const b = best.get(o.amount);
      if (!b || o.priceSats < b.priceSats) best.set(o.amount, o);
    }
    return [...best.values()].sort((a, b) => (a.amount < b.amount ? -1 : 1));
  }, [offers]);

  const [pick, setPick] = useState<bigint | undefined>();
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const offer = choices.find((o) => o.id === pick) ?? choices[0];
  useEffect(() => {
    if (pick !== undefined && !choices.some((o) => o.id === pick)) setPick(undefined);
  }, [choices, pick]);

  const token = useReadContract({ address: boat, abi: lifeboatAbi, functionName: "token", chainId, query: { enabled: Boolean(boat) } });
  const bond = useReadContract({
    address: boat,
    abi: lifeboatAbi,
    functionName: "bondFor",
    args: [offer?.id ?? 0n],
    chainId,
    query: { enabled: Boolean(boat && offer) },
  });
  const balance = useReadContract({
    address: token.data,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [me ?? "0x0000000000000000000000000000000000000000"],
    chainId,
    query: { enabled: Boolean(token.data && me), refetchInterval: 15_000 },
  });
  const memoBytes = new TextEncoder().encode(memo).length;
  const memoProblem = memoBytes > MAX_MEMO ? `Keep it under ${MAX_MEMO} bytes (now ${memoBytes}).` : undefined;
  const lowBalance = bond.data !== undefined && balance.data !== undefined && balance.data < bond.data;
  const ready = Boolean(offer && bond.data !== undefined && !memoProblem && !lowBalance && invoices);

  async function idFromReceipt(hash: Hex) {
    const receipt = await client!.waitForTransactionReceipt({ hash });
    if (receipt.status === "reverted") throw new Error(REVERTED);
    const [log] = parseEventLogs({ abi: invoicesAbi, eventName: "InvoiceCreated", logs: receipt.logs });
    return log?.args.id;
  }

  async function submit(gaslessPath: boolean) {
    setError(null);
    try {
      let hash: Hex;
      if (gaslessPath) {
        setBusy("Sign the bond in your wallet…");
        const nonce = await client!.readContract({ address: invoices!, abi: invoicesAbi, functionName: "createNonce", args: [me!, offer!.id, memo] });
        const { validAfter, validBefore } = authorizationWindow(1800);
        const signature = await signTypedDataAsync({
          domain: tusd8Domain(chainId, token.data as Address),
          types: receiveWithAuthorizationTypes,
          primaryType: "ReceiveWithAuthorization",
          message: { from: me!, to: invoices!, value: bond.data!, validAfter, validBefore, nonce },
        });
        setBusy("Submitting through the relayer…");
        hash = (await relay({ action: "invoice", chainId, merchant: me, offerId: offer!.id, memo, validAfter, validBefore, signature })).hash;
      } else {
        setBusy("Approve the bond in your wallet…");
        const approve = await writeContractAsync({ address: token.data as Address, abi: erc20Abi, functionName: "approve", args: [invoices!, bond.data!], chainId, type: "legacy" });
        if ((await client!.waitForTransactionReceipt({ hash: approve })).status === "reverted") throw new Error(REVERTED);
        await client!.simulateContract({ address: invoices!, abi: invoicesAbi, functionName: "create", args: [offer!.id, memo], account: me });
        setBusy("Open the invoice in your wallet…");
        hash = await writeContractAsync({ address: invoices!, abi: invoicesAbi, functionName: "create", args: [offer!.id, memo], chainId, type: "legacy" });
      }
      setBusy("Waiting for Aevum…");
      const id = await idFromReceipt(hash);
      router.push(id ? `/invoice?id=${id}` : "/invoice");
    } catch (e) {
      setError(e instanceof Error && e.message === REVERTED ? REVERTED : explain(e));
      setBusy(null);
    }
  }

  if (!invoices) return <main className="shell"><p className="empty">Invoices aren&apos;t deployed on {net.label} yet.</p></main>;

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Merchant</p>
          <h1>Invoice in tUSD8, paid in bitcoin</h1>
          <p className="lede">
            Open an invoice and send your customer its link. They pay an exact number of sats from any Bitcoin wallet, with no Aevum
            account and no bridge. Once Aevum&apos;s light client has proven the payment, the tUSD8 is yours.
          </p>
        </div>
      </div>

      <div className="trade">
        <section className="card">
          <form className="form" onSubmit={(e) => e.preventDefault()}>
            <fieldset className="choices">
              <legend>Amount</legend>
              {isLoading && <p className="fine">Reading the open offers…</p>}
              {!isLoading && choices.length === 0 && (
                <p className="notice">
                  <span>
                    No open offer to back an invoice right now. Invoices ride on Lifeboat offers; the agent posts new ones every few minutes, or{" "}
                    <Link href="/new">post one yourself</Link>.
                  </span>
                </p>
              )}
              {choices.map((o) => (
                <label key={o.id.toString()} className="choice">
                  <input type="radio" name="amount" checked={offer?.id === o.id} onChange={() => setPick(o.id)} />
                  <span className="choice-main">{usd8(o.amount)} tUSD8</span>
                  <span className="fine">
                    customer pays {sats(o.priceSats + BigInt(o.reservations) + 1n)} sats · offer #{o.id.toString()}
                  </span>
                </label>
              ))}
            </fieldset>
            <label>
              What it is for
              <input
                className="field"
                placeholder="Order 42: two coffees"
                value={memo}
                maxLength={MAX_MEMO}
                aria-invalid={Boolean(memoProblem)}
                onChange={(e) => setMemo(e.target.value)}
              />
              <span className={`hint ${memoProblem ? "bad" : ""}`}>{memoProblem ?? "Shown to your customer, and stored on Aevum. Optional."}</span>
            </label>

            {lowBalance && (
              <p className="notice bad">
                <span>
                  The bond is {usd8(bond.data)} tUSD8 and this wallet has {usd8(balance.data)}. Get test tUSD8 from the{" "}
                  <Link href="/how#faucets">faucet</Link>.
                </span>
              </p>
            )}
            {error && <div className="notice bad" role="alert">{error}</div>}

            {!isConnected ? (
              <p className="fine">Connect a wallet on {net.label}: the tUSD8 goes to it.</p>
            ) : (
              <div className="row" style={{ gap: 10 }}>
                {gasless && (
                  <button type="button" className="btn big" disabled={!ready || Boolean(busy)} onClick={() => submit(true)}>
                    {busy ?? "Open invoice · sign, no gas"}
                  </button>
                )}
                <button type="button" className={gasless ? "btn ghost" : "btn big"} disabled={!ready || Boolean(busy)} onClick={() => submit(false)}>
                  {busy && !gasless ? busy : gasless ? "Pay my own gas" : "Approve bond and open invoice"}
                </button>
              </div>
            )}
          </form>
        </section>

        <aside className="card info">
          <h2>How it settles</h2>
          <ul>
            <li>The invoice reserves an open Lifeboat offer for you. Your customer pays that offer&apos;s maker on Bitcoin; the maker&apos;s tUSD8 comes to you.</li>
            <li>
              You lock a {bond.data !== undefined ? usd8(bond.data) : "0.10"} tUSD8 bond, returned with the payment. If the customer doesn&apos;t pay within 12
              Bitcoin blocks (about two hours), the invoice lapses and the bond goes to the maker.
            </li>
            <li>No one in between holds your money: the Invoices contract only forwards what Lifeboat pays it for this invoice&apos;s reservation.</li>
          </ul>
        </aside>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------------------------
// The customer: pay an exact amount of sats; anyone may settle
// ---------------------------------------------------------------------------------------------

function InvoiceDetail({ id }: { id: bigint }) {
  const { invoices, relay: relayAddress, chainId, net } = useContracts();
  const gasless = useGasless();
  const { address: me, isConnected } = useAccount();
  const client = usePublicClient({ chainId });
  const { writeContractAsync } = useWriteContract();
  const { invoice, isLoading, failed, refetch } = useInvoice(id);
  const { offer, reservation, window, minConfirmations, refetch: refetchOffer } = useOffer(invoice?.offerId);
  const stage = invoice ? invoiceStage(invoice, offer) : "loading";
  const payment = usePayment(stage === "waiting" ? offer : undefined, reservation?.sats, reservation?.afterHeight);
  const p = payment.data;
  const status = useRelayStatus();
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
  const [link, setLink] = useState("");
  useEffect(() => setLink(window_href()), []);

  if (!invoices) return <main className="shell"><p className="empty">Invoices aren&apos;t deployed on {net.label} yet.</p></main>;
  if (failed && !invoice) {
    return (
      <main className="shell">
        <p className="empty" role="alert">Couldn&apos;t read invoice #{id.toString()}: Aevum&apos;s RPC didn&apos;t answer. This page tries again on its own.</p>
      </main>
    );
  }
  if (!invoice) return isLoading ? <main className="shell"><p className="empty">Reading invoice #{id.toString()} from Aevum…</p></main> : <Missing raw={id.toString()} />;

  const amount = offer?.amount;
  const dueSats = reservation?.sats ?? (offer ? offer.priceSats + BigInt(offer.reservations) : undefined);
  const confirmations = conf.data !== undefined ? Number(conf.data) : 0;
  const need = Number(minConfirmations ?? 1n);
  const verified = p?.height != null && status.relayHeight !== undefined && Number(status.relayHeight) >= p.height && confirmations >= need;
  const closed = stage === "waiting" && window?.left === 0n && !p;
  const isMerchant = me?.toLowerCase() === invoice.merchant.toLowerCase();
  const explorer = explorerFor(bitcoinNetwork);
  const aevumExplorer = net.hasExplorer ? net.chain.blockExplorers?.default.url : undefined;
  const no = id.toString().padStart(2, "0");
  const filledTx = offer?.status === "Filled" && (stage === "paid" || stage === "proven") ? offer.filledTx.slice(2) : undefined;

  async function act(label: string, fn: () => Promise<Hex>) {
    setError(null);
    setBusy(label);
    try {
      const hash = await fn();
      setBusy("Waiting for Aevum…");
      const receipt = await client!.waitForTransactionReceipt({ hash });
      await Promise.all([refetch(), refetchOffer()]);
      if (receipt.status === "reverted") throw new Error(REVERTED);
    } catch (e) {
      setError(e instanceof Error && e.message === REVERTED ? REVERTED : explain(e));
    } finally {
      setBusy(null);
    }
  }

  // Proves the payment and hands the tUSD8 to the merchant. With a relayer it builds the proof and
  // pays the gas; without one the browser builds the proof and the connected wallet sends it.
  const settle = () =>
    act(stage === "proven" ? "Releasing to the merchant…" : "Building the Merkle proof…", async () => {
      if (gasless) return (await relay({ action: "invoice-settle", chainId, id })).hash;
      if (stage === "proven") return writeContractAsync({ address: invoices, abi: invoicesAbi, functionName: "settle", args: [id], chainId, type: "legacy" });
      if (!p?.txid) throw new Error("No Bitcoin payment found yet.");
      const a = await claimArgs(bitcoinNetwork, p.txid);
      setBusy("Send the settle from your wallet…");
      return writeContractAsync({ address: invoices, abi: invoicesAbi, functionName: "claimAndSettle", args: [id, a.rawTx, a.height, a.siblings, a.index], chainId, type: "legacy" });
    });

  const band =
    stage === "paid"
      ? { cls: "good", right: "Paid" }
      : stage === "proven"
        ? { cls: "good", right: "Paid on Bitcoin · releasing" }
        : stage === "lapsed" || closed
          ? { cls: "void", right: "Lapsed" }
          : { cls: "", right: p ? "Payment seen" : "Waiting for bitcoin" };

  return (
    <main className="shell">
      <div className="trade">
        <section aria-label={`Invoice ${no}`} className="pass invoice">
          <div className="pass-main">
            <div className={`pass-band ${band.cls}`}>
              <span>Invoice · {no}</span>
              <span>{band.right}</span>
            </div>
            <div className="pass-body">
              <div className="wide">
                <div className="label">For</div>
                <div className="memo">{invoice.memo || "No description"}</div>
                <div className="fine">from {short(invoice.merchant, 4)}{isMerchant ? " (you)" : ""} · settles on Aevum</div>
              </div>

              <div className="wide ruled">
                <div className="label">{stage === "waiting" && !closed ? "Amount due · send exactly" : stage === "lapsed" || closed ? "Was due" : "Paid"}</div>
                <div className="split">
                  <span className={`disp fare-big ${stage !== "waiting" || closed ? "settled" : ""}`}>{sats(dueSats)} sats</span>
                  {stage === "waiting" && !closed && dueSats !== undefined && (
                    <Copy text={(Number(dueSats) / 1e8).toFixed(8)} label={`Copy ${(Number(dueSats) / 1e8).toFixed(8)}`} />
                  )}
                </div>
                <p className="fine" style={{ marginTop: 4 }}>
                  {stage === "waiting" && !closed
                    ? "Exactly this amount, in one output. Any other amount can't settle the invoice."
                    : stage === "lapsed" || closed
                      ? "Not paid in time. Don't send bitcoin for this invoice."
                      : "Proven on Aevum by its Bitcoin light client."}
                </p>
              </div>

              <div className="wide">
                <div className="label">Pay to · Bitcoin {bitcoinNetwork}</div>
                <div className="split nowrap">
                  <span className={`addr ${stage === "lapsed" || closed ? "struck" : ""}`}>{offer?.address ?? "…"}</span>
                  {stage === "waiting" && !closed && offer && <Copy text={offer.address} />}
                </div>
              </div>

              <div className="fact">
                <div className="label">Merchant receives</div>
                <div className="disp">{usd8(amount)} tUSD8</div>
                <div className="fine">plus their {usd8(invoice.payout - (amount ?? invoice.payout))} bond back</div>
              </div>
              <div className="fact">
                {stage === "waiting" && window ? (
                  <>
                    <div className="label">{window.left > 0n ? "Pay within" : "Window"}</div>
                    <div className="disp">{window.left > 0n ? `${window.left} block${window.left === 1n ? "" : "s"}` : "Closed"}</div>
                    <div className="fine">Bitcoin blocks of work, about 10 minutes each</div>
                  </>
                ) : (
                  <>
                    <div className="label">Backed by</div>
                    <div className="disp">
                      <Link href={`/offer?id=${invoice.offerId}`}>Offer {invoice.offerId.toString().padStart(2, "0")}</Link>
                    </div>
                    <div className="fine">a Lifeboat offer, reserved for this invoice</div>
                  </>
                )}
              </div>
            </div>

            <div className="pass-foot">
              {stage === "waiting" && !closed && !p && offer && dueSats !== undefined && (
                <div className="pay-qr">
                  <QrCode value={bip21(offer.address, dueSats, `Invoice ${no}`)} label={`Bitcoin payment request: ${sats(dueSats)} sats to ${offer.address}`} />
                  <div className="stack" style={{ gap: 10 }}>
                    <p className="fine">
                      Scan with any wallet on Bitcoin {bitcoinNetwork}. The address and the exact {sats(dueSats)} sats are filled in; check both before
                      you send. You don&apos;t need an Aevum wallet.
                    </p>
                    <a className="btn big block" href={bip21(offer.address, dueSats, `Invoice ${no}`)}>
                      Open in a Bitcoin wallet
                    </a>
                  </div>
                </div>
              )}

              {isMerchant && stage === "waiting" && !closed && link && (
                <div className="row">
                  <span className="fine">Send this page to your customer.</span>
                  <Copy text={link} label="Copy link" />
                </div>
              )}

              {(stage === "proven" || (stage === "waiting" && p)) && (
                <>
                  <div className="row">
                    <button type="button" className="btn" disabled={Boolean(busy) || (stage === "waiting" && !verified) || (!gasless && !isConnected)} onClick={settle}>
                      {busy ?? (stage === "proven" ? "Release to the merchant" : "Settle now")}
                    </button>
                  </div>
                  {!busy && stage === "waiting" && !verified && (
                    <p className="fine">Settling opens once the payment&apos;s block is verified on Aevum; a keeper usually does it within minutes.</p>
                  )}
                  {!busy && !gasless && !isConnected && <p className="fine">Connect a wallet to send it yourself, or let a keeper do it.</p>}
                </>
              )}

              {stage === "lapsed" && (
                <p className="fine">
                  The customer didn&apos;t pay within the window, so the reservation expired and the merchant&apos;s bond went to the offer&apos;s maker.{" "}
                  {isMerchant && <Link href="/invoice">Open a new invoice.</Link>}
                </p>
              )}

              {(stage === "paid" || stage === "proven") && filledTx && (
                <dl className="kv">
                  <dt>Bitcoin tx</dt>
                  <dd>
                    <a href={`${explorer}/tx/${filledTx}`} target="_blank" rel="noreferrer">
                      {short(filledTx, 12)}
                    </a>
                  </dd>
                  <dt>Invoices contract</dt>
                  <dd>
                    {aevumExplorer ? (
                      <a href={`${aevumExplorer}/address/${invoices}`} target="_blank" rel="noreferrer">
                        {short(invoices, 6)}
                      </a>
                    ) : (
                      short(invoices, 6)
                    )}
                  </dd>
                </dl>
              )}

              {error && <div className="notice bad" role="alert">{error}</div>}
            </div>
          </div>
        </section>

        <section aria-labelledby="journey" className="stack">
          <h2 id="journey">Journey</h2>
          <ol className="journey">
            <Stop state="done" chain="Aevum" title="Invoice opened" detail={`offer #${invoice.offerId} reserved · ${sats(dueSats)} sats due`} />
            <Stop
              state={filledTx || p ? "done" : stage === "waiting" && !closed ? "now" : "later"}
              chain="Bitcoin"
              title="Customer paid"
              detail={
                p || filledTx ? (
                  <a href={`${explorer}/tx/${p?.txid ?? filledTx}`} target="_blank" rel="noreferrer" className="mono">
                    tx {short(p?.txid ?? filledTx!, 10)}
                  </a>
                ) : (
                  "from any Bitcoin wallet"
                )
              }
            />
            <Stop
              state={filledTx || p?.height ? "done" : p ? "now" : "later"}
              chain="Bitcoin"
              title="Mined in a block"
              detail={p?.height ? `block ${p.height.toLocaleString("en-US")}` : p ? "in the mempool, waiting for a miner" : "its header carries the Merkle root"}
            />
            <Stop
              state={filledTx || verified ? "done" : p?.height ? "now" : "later"}
              chain="Aevum"
              title="Proven by BtcRelay"
              detail={`proof-of-work, Merkle proof and exact amount checked · tip ${status.relayHeight !== undefined ? Number(status.relayHeight).toLocaleString("en-US") : "…"}`}
            />
            <Stop
              state={stage === "paid" ? "done" : stage === "proven" ? "now" : "later"}
              chain="Aevum"
              title="Merchant paid"
              detail={stage === "paid" ? `${usd8(invoice.payout)} tUSD8 sent to ${short(invoice.merchant, 4)}` : "the tUSD8 and the bond go to the merchant"}
            />
          </ol>
          <p className="fine" style={{ borderTop: "1px solid var(--rule)", paddingTop: 16 }}>
            Anyone may settle: the Invoices contract only ever pays this invoice&apos;s merchant.
          </p>
        </section>
      </div>
    </main>
  );
}

const window_href = () => (typeof window === "undefined" ? "" : window.location.href);
