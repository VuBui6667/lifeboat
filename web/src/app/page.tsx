"use client";

import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { RelayStrip } from "@/components/RelayStrip";
import { impliedPrice, sats, usd8, useContracts, useOffers, type Offer } from "@/lib/lifeboat";

const STOPS = [
  { chain: "Aevum", title: "A maker offers a seat", body: "Locks tUSD8 in the contract and names a fare in sats and a Bitcoin address." },
  { chain: "Aevum", title: "You reserve it", body: "A small bond holds the seat and fixes your exact fare, down to the sat." },
  { chain: "Bitcoin", title: "You pay the fare", body: "An ordinary Bitcoin transaction, from any wallet you already use." },
  { chain: "Aevum", title: "The proof lands you", body: "The contract checks the block and your payment, then pays you out." },
];

function boarding(o: Offer) {
  switch (o.status) {
    case "Open":
      return { lit: 1, label: "Boarding", sub: "open to anyone", cta: "Reserve seat", primary: true };
    case "Reserved":
      return { lit: 2, label: "Reserved", sub: "waiting for the Bitcoin fare", cta: "Track", primary: false };
    case "Filled":
      return { lit: 4, label: "Landed", sub: "proof verified on Aevum", cta: "Receipt", primary: false };
    default:
      return { lit: 0, label: "Cancelled", sub: "tUSD8 back with the maker", cta: "View", primary: false };
  }
}

export default function DeparturesPage() {
  const { boat, net } = useContracts();
  const { offers, isLoading, error } = useOffers();
  const open = offers.filter((o) => o.status === "Open").length;

  return (
    <main className="shell">
      <section className="masthead">
        <h1>
          Seats off
          <br />
          Bitcoin.
        </h1>
        <div>
          <p className="lede">
            When Q-Day comes, Bitcoin&apos;s signatures fail. Lifeboat lets you sell bitcoin for tUSD8 on Aevum, a post-quantum chain,
            without a desk or a bridge.
          </p>
          <p className="lede">
            You pay sats to a maker&apos;s address. A Bitcoin light client inside an Aevum contract checks the block&apos;s proof-of-work
            and your transaction&apos;s Merkle proof, then hands you the tUSD8.
          </p>
        </div>
      </section>

      <RelayStrip />

      <section className="stack" aria-labelledby="departures">
        <div className="section-head">
          <h2 id="departures">Departures</h2>
          <span className="fine">
            {offers.length ? `${open} boarding · ${offers.length} total · ` : ""}
            <Link href="/new">Offer a seat for sats →</Link>
          </span>
        </div>
        {!boat ? (
          <p className="empty">Lifeboat isn&apos;t deployed on {net.label} yet.</p>
        ) : error ? (
          <p className="empty" role="alert">
            Couldn&apos;t read the offers: Aevum&apos;s RPC ({new URL(net.chain.rpcUrls.default.http[0]).host}) didn&apos;t answer. The board
            tries again on its own every 15 seconds.
          </p>
        ) : isLoading ? (
          <p className="empty">Reading the departures board from Aevum…</p>
        ) : offers.length === 0 ? (
          <p className="empty">
            No seats on offer yet. <Link href="/new">Offer the first one.</Link>
          </p>
        ) : (
          <div className="table-wrap">
            <table className="board">
              <thead>
                <tr>
                  <th scope="col">NO.</th>
                  <th scope="col">FARE ON BITCOIN</th>
                  <th scope="col">YOU LAND WITH</th>
                  <th scope="col">RATE / BTC</th>
                  <th scope="col">BOARDING</th>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {offers.map((o) => {
                  const b = boarding(o);
                  return (
                    <tr key={o.id.toString()} className={o.status === "Open" ? "" : "done"}>
                      <td className="disp no">{o.id.toString().padStart(2, "0")}</td>
                      <td className="price">
                        <span className={`disp fare ${o.status === "Open" ? "btc" : ""}`}>{sats(o.priceSats)}</span>
                        <span className="unit">SATS</span>
                      </td>
                      <td data-label="You land with">
                        <span className="disp fare">{usd8(o.amount)}</span>
                        <span className="unit">tUSD8</span>
                      </td>
                      <td className="mono rate" data-label="Rate / BTC">{impliedPrice(o.amount, o.priceSats)} tUSD8</td>
                      <td className="state">
                        <span className="buoy">
                          <LogoMark size={22} lit={b.lit} />
                          {b.label}
                        </span>
                        <div className="sub">{b.sub}</div>
                      </td>
                      <td className="cta">
                        <Link href={`/offer?id=${o.id}`} className={b.primary ? "btn" : "btn ghost"} aria-label={`${b.cta}, offer ${o.id}`}>
                          {b.cta}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="stack" aria-labelledby="line" style={{ gap: 28, paddingTop: 24 }}>
        <h2 id="line">The line</h2>
        <ol className="line" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {STOPS.map((s, i) => (
            <li key={s.title} className={`stop ${s.chain === "Bitcoin" ? "btc" : ""}`}>
              <span className="stop-dot" aria-hidden="true" />
              <span className={`label ${s.chain === "Bitcoin" ? "btc" : ""}`}>
                {i + 1} · {s.chain}
              </span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
