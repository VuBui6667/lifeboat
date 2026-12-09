"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { RelayStrip } from "@/components/RelayStrip";
import { impliedPrice, sats, short, usd8, useContracts, useOffers } from "@/lib/lifeboat";

export default function OffersPage() {
  const { boat, net } = useContracts();
  const { offers, isLoading, error } = useOffers();
  const router = useRouter();
  const open = offers.filter((o) => o.status === "Open").length;

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Bitcoin → tUSD8 · no desk, no bridge, no oracle</p>
          <h1>Sell bitcoin for tUSD8. Aevum checks the payment itself.</h1>
          <p className="lede">
            Makers lock tUSD8 in an offer. You pay the exact sats on Bitcoin. A Bitcoin light client on Aevum verifies your payment
            against proof-of-work and the contract hands you the tUSD8. Nobody holds the money in between.
          </p>
        </div>
        <Link href="/new" className="btn">
          Offer tUSD8 for bitcoin
        </Link>
      </div>

      <RelayStrip />

      <section className="card flush">
        <div style={{ padding: "18px 20px 6px", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ fontSize: 18 }}>Offer book</h2>
          <span className="fine">{offers.length ? `${open} open · ${offers.length} total` : ""}</span>
        </div>
        {!boat ? (
          <p className="empty">Lifeboat isn&apos;t deployed on {net.label} yet.</p>
        ) : error ? (
          <p className="empty">Couldn&apos;t read the offers: {error.message}</p>
        ) : isLoading ? (
          <p className="empty">Reading offers from Aevum…</p>
        ) : offers.length === 0 ? (
          <p className="empty">
            No offers yet. <Link href="/new">Make the first one.</Link>
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>#</th>
                  <th className="right">You get</th>
                  <th className="right">You pay</th>
                  <th className="right">BTC price</th>
                  <th>Paid to</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((o) => (
                  <tr key={o.id.toString()} className="link-row" onClick={() => router.push(`/offer/${o.id}`)}>
                    <td>
                      <Link className="row-link" href={`/offer/${o.id}`}>
                        {o.id.toString()}
                      </Link>
                    </td>
                    <td className="right num usd">{usd8(o.amount)} tUSD8</td>
                    <td className="right num btc">{sats(o.priceSats)} sats</td>
                    <td className="right num">{impliedPrice(o.amount, o.priceSats)}</td>
                    <td className="mono">{short(o.address, 8)}</td>
                    <td>
                      <span className={`status ${o.status}`}>{o.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
