"use client";

import Link from "next/link";
import { useState } from "react";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { addressUrl, purserAbi, scriptToAddress, txUrl } from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { identityUrl, useAudit, useDesk, type AuditRow } from "@/lib/desk";
import { explain } from "@/lib/errors";
import { sats, short, usd8 } from "@/lib/lifeboat";

/** What each refusal means, in the owner's words. */
const RULES: { error: string; rule: string }[] = [
  { error: "PayoutNotAllowed", rule: "The bitcoin only goes to addresses the owner approved in advance, each used once." },
  { error: "BelowPriceFloor", rule: "Never sells under the owner's price floor." },
  { error: "OverOfferLimit", rule: "No single offer above the per-offer limit." },
  { error: "OverCap", rule: "Never commits more than its spending cap over the mandate." },
  { error: "MandateExpired", rule: "Powerless once the mandate expires." },
  { error: "NoMandate", rule: "Powerless the moment the owner revokes it, and for anyone never granted one." },
  { error: "NotIdentityOwner", rule: "Bound to its ERC-8004 identity: move the identity and the mandate stops." },
  { error: "NotOwner", rule: "Cannot withdraw, grant, approve addresses or change its own limits." },
];

const EVENT_LABEL: Record<string, string> = {
  MandateGranted: "Mandate granted",
  MandateRevoked: "Mandate revoked",
  PayoutAdded: "Payout address approved",
  PayoutRemoved: "Payout address removed",
  OfferPosted: "Offer posted",
  OfferWithdrawn: "Offer withdrawn",
  Withdrawn: "Owner withdrew",
};

const day = 86_400;

function describe(r: AuditRow, agent?: string): string {
  const p = r.params;
  const who = (a?: string) => (!a ? "" : agent && a.toLowerCase() === agent.toLowerCase() ? "the agent" : short(a, 4));
  switch (r.name) {
    case "MandateGranted":
      return `${who(p.agent)}${p.agentId !== "0" ? ` (ERC-8004 #${p.agentId})` : ""}: floor ${sats(BigInt(p.minSatsPerToken))} sats/tUSD8, ≤ ${usd8(BigInt(p.maxOffer))} an offer, cap ${usd8(BigInt(p.cap))}, until ${new Date(Number(p.expiresAt) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
    case "MandateRevoked":
      return who(p.agent);
    case "OfferPosted":
      return `#${p.offerId}: ${usd8(BigInt(p.amount))} tUSD8 for ${sats(BigInt(p.priceSats))} sats, by ${p.agent === "0x0000000000000000000000000000000000000000" ? "the owner" : who(p.agent)}`;
    case "OfferWithdrawn":
      return `#${p.offerId}, by ${who(p.by)}`;
    case "Withdrawn":
      return `${usd8(BigInt(p.amount))} tUSD8 to ${short(p.to, 4)}`;
    case "PayoutAdded":
      return scriptToAddress(p.script as `0x${string}`, bitcoinNetwork) ?? short(p.scriptHash, 6);
    case "PayoutRemoved":
      return short(p.scriptHash, 6);
    default:
      return `${p.call ?? ""} from ${who(r.from)}`;
  }
}

export default function DeskPage() {
  const desk = useDesk();
  const audit = useAudit(desk.purser);
  const { address: me } = useAccount();
  const client = usePublicClient({ chainId: desk.net.chain.id });
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const m = desk.mandate;
  const isOwner = Boolean(me && desk.owner && me.toLowerCase() === desk.owner.toLowerCase());
  const now = Math.floor(Date.now() / 1000);
  const expired = m ? Number(m.expiresAt) <= now : false;
  const state = !m ? undefined : !m.active ? "Revoked" : expired ? "Expired" : desk.live ? "Live" : "Stopped";
  const used = m && m.cap > 0n ? Number((m.committed * 1000n) / m.cap) / 10 : 0;
  const refusals = (audit.data ?? []).filter((r) => r.kind === "refused");
  const caught = new Map<string, number>();
  refusals.forEach((r) => caught.set(r.name, (caught.get(r.name) ?? 0) + 1));

  async function act(label: string, functionName: "revoke" | "withdraw", args: readonly unknown[]) {
    setError(null);
    setBusy(label);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hash = await writeContractAsync({ address: desk.purser!, abi: purserAbi, functionName, args, chainId: desk.net.chain.id } as any);
      setBusy("Waiting for Aevum…");
      const receipt = await client!.waitForTransactionReceipt({ hash });
      if (receipt.status === "reverted") throw new Error("Aevum reverted the transaction.");
      await Promise.all([desk.refetch(), audit.refetch()]);
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Purser · a maker&apos;s smart account</p>
          <h1>The agent desk</h1>
          <p className="lede">
            An agent sells its owner&apos;s tUSD8 for bitcoin at the market price, around the clock. The agent decides; the Purser
            contract enforces the owner&apos;s mandate. Whatever the agent is told or tricked into, it cannot send the bitcoin
            anywhere but the owner&apos;s wallet, sell under the floor, spend past its cap, or act after it is revoked.
          </p>
        </div>
      </div>

      {!desk.purser ? (
        <p className="empty">No Purser is deployed on {desk.net.label}.</p>
      ) : (
        <>
          <section className="desk-grid">
            <article className="card mandate" aria-labelledby="mandate-h">
              <div className="mandate-head">
                <h2 id="mandate-h">Mandate</h2>
                {state && <span className={`status ${state === "Live" ? "Filled" : "Cancelled"}`}>{state}</span>}
              </div>
              {desk.failed ? (
                <p className="notice bad">Couldn&apos;t read the Purser from Aevum. It retries every 15 seconds.</p>
              ) : !m ? (
                <p className="empty">Reading the mandate from Aevum…</p>
              ) : (
                <dl className="kv">
                  <dt>Agent</dt>
                  <dd>
                    <a href={addressUrl(desk.agent!)} target="_blank" rel="noreferrer">
                      {short(desk.agent!, 6)}
                    </a>
                    {m.agentId > 0n && (
                      <>
                        {" · "}
                        <a href={identityUrl(m.agentId)} target="_blank" rel="noreferrer">
                          ERC-8004 identity #{m.agentId.toString()}
                        </a>
                      </>
                    )}
                  </dd>
                  <dt>Price floor</dt>
                  <dd>
                    {sats(m.minSatsPerToken)} sats per tUSD8 <span className="fine">· it stops selling if BTC rises above ${Math.floor(1e8 / Number(m.minSatsPerToken)).toLocaleString("en-US")}</span>
                  </dd>
                  <dt>Per offer</dt>
                  <dd>up to {usd8(m.maxOffer)} tUSD8</dd>
                  <dt>Spending cap</dt>
                  <dd>
                    {usd8(m.committed)} of {usd8(m.cap)} tUSD8 committed
                    <span className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={used} aria-label="Share of the cap committed">
                      <span style={{ width: `${Math.min(100, used)}%` }} />
                    </span>
                  </dd>
                  <dt>Expires</dt>
                  <dd>
                    {new Date(Number(m.expiresAt) * 1000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    {!expired && <span className="fine"> · in {Math.ceil((Number(m.expiresAt) - now) / day)} days</span>}
                  </dd>
                  <dt>Purser holds</dt>
                  <dd>{usd8(desk.balance)} tUSD8 not on the book</dd>
                  <dt>Contract</dt>
                  <dd>
                    <a href={addressUrl(desk.purser)} target="_blank" rel="noreferrer">
                      {short(desk.purser, 6)}
                    </a>{" "}
                    <span className="fine">(source verified)</span>
                  </dd>
                </dl>
              )}
              {isOwner && m && (
                <div className="owner-controls">
                  <p className="fine">You own this Purser.</p>
                  <div className="row">
                    <button type="button" className="btn warn small" disabled={Boolean(busy) || !m.active} onClick={() => act("Confirm the revoke in your wallet…", "revoke", [desk.agent])}>
                      Revoke the agent now
                    </button>
                    <button type="button" className="btn ghost small" disabled={Boolean(busy) || !desk.balance} onClick={() => act("Confirm the withdrawal in your wallet…", "withdraw", [me, desk.balance])}>
                      Withdraw {usd8(desk.balance)} tUSD8
                    </button>
                  </div>
                  {busy && <p className="fine" role="status">{busy}</p>}
                  {error && <p className="notice bad" role="alert">{error}</p>}
                </div>
              )}
            </article>

            <article className="card rules" aria-labelledby="rules-h">
              <h2 id="rules-h">Rules it cannot break</h2>
              <p className="sub">Each one is a check in the contract. Refusals so far are real transactions on Aevum.</p>
              <ul className="rule-list">
                {RULES.map((r) => (
                  <li key={r.error}>
                    <span>{r.rule}</span>
                    <code>{r.error}</code>
                    {caught.get(r.error) ? <span className="status Filled">refused ×{caught.get(r.error)}</span> : null}
                  </li>
                ))}
              </ul>
            </article>
          </section>

          <section className="card flush" aria-labelledby="audit-h">
            <div style={{ padding: "18px 20px 6px" }}>
              <h2 id="audit-h">Audit trail</h2>
              <p className="fine" style={{ marginTop: 6 }}>
                Every grant, offer, withdrawal and refused call on the Purser, newest first, decoded by the{" "}
                <a href={addressUrl(desk.purser)} target="_blank" rel="noreferrer">
                  Aevum explorer
                </a>
                . Agent offers sit on the <Link href="/">departures board</Link> like any other.
              </p>
            </div>
            {audit.isError ? (
              <p className="empty" style={{ paddingInline: 20 }}>Couldn&apos;t reach the Aevum explorer. It retries every 30 seconds.</p>
            ) : !audit.data ? (
              <p className="empty" style={{ paddingInline: 20 }}>Reading the trail…</p>
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>What</th>
                      <th>Details</th>
                      <th>Transaction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.data.map((r) => (
                      <tr key={r.key} className={r.kind === "refused" ? "refused" : ""}>
                        <td className="num">{r.time ? new Date(r.time).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : r.block}</td>
                        <td>
                          {r.kind === "refused" ? (
                            <>
                              <span className="status Cancelled">Refused</span> <code>{r.name}</code>
                            </>
                          ) : (
                            EVENT_LABEL[r.name] ?? r.name
                          )}
                        </td>
                        <td>
                          {r.name === "OfferPosted" ? <Link href={`/offer?id=${r.params.offerId}`}>{describe(r, desk.agent)}</Link> : describe(r, desk.agent)}
                        </td>
                        <td className="mono">
                          <a href={txUrl(r.tx)} target="_blank" rel="noreferrer">
                            {short(r.tx, 4)}
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
