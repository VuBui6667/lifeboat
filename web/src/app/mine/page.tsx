"use client";

import Link from "next/link";
import { useAccount } from "wagmi";
import { OfferTable, type BoardRow } from "@/components/OfferTable";
import { sats, short, useContracts, useMyTrades, type Offer, type Seat } from "@/lib/lifeboat";

function seatRow(s: Seat): BoardRow {
  switch (s.kind) {
    case "reserved":
      return { offer: s.offer, fare: s.sats, lit: 2, label: "Your seat", sub: `send exactly ${sats(s.sats)} sats`, cta: "Pay fare", primary: true, done: false };
    case "landed":
      return { offer: s.offer, fare: s.offer.priceSats + BigInt(s.offer.reservations), lit: 4, label: "Landed", sub: "tUSD8 and bond paid to you", cta: "Receipt", primary: false, done: true };
    case "expired":
      return { offer: s.offer, lit: 0, label: "Expired", sub: "unpaid in time · bond went to the maker", cta: "View", primary: false, done: true };
  }
}

function madeRow(o: Offer): BoardRow {
  switch (o.status) {
    case "Open":
      return { offer: o, lit: 1, label: "Boarding", sub: "no taker yet · you can cancel", cta: "Manage", primary: false, done: false };
    case "Reserved":
      return { offer: o, lit: 2, label: "Reserved", sub: "watch your address for the fare", cta: "Track", primary: true, done: false };
    case "Filled":
      return { offer: o, fare: o.priceSats + BigInt(o.reservations), lit: 4, label: "Landed", sub: `sats paid to ${short(o.address, 5)}`, cta: "Receipt", primary: false, done: true };
    default:
      return { offer: o, lit: 0, label: "Cancelled", sub: "tUSD8 back with you", cta: "View", primary: false, done: true };
  }
}

/** One wallet's trades: seats it holds or held as a taker, and offers it made as a maker. */
export default function MyTradesPage() {
  const { address: me, isConnected } = useAccount();
  const { boat, net } = useContracts();
  const t = useMyTrades(me);
  const holding = t.seats.filter((s) => s.kind === "reserved").length;
  const waiting = t.made.filter((o) => o.status === "Reserved").length;

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">My trades{me ? ` · ${short(me)}` : ""}</p>
          <h1>Your seats and offers</h1>
          <p className="lede">
            Seats you reserved as a taker, and offers you made as a maker, read straight from the Lifeboat contract on {net.label}.
          </p>
        </div>
      </div>

      {!boat ? (
        <p className="empty">Lifeboat isn&apos;t deployed on {net.label} yet.</p>
      ) : !isConnected ? (
        <p className="empty">Connect a wallet to see the seats it holds and the offers it made.</p>
      ) : t.error ? (
        <p className="empty" role="alert">
          Couldn&apos;t read your trades: Aevum&apos;s RPC didn&apos;t answer. This page tries again on its own every 15 seconds.
        </p>
      ) : t.isLoading ? (
        <p className="empty">Reading your trades from Aevum…</p>
      ) : (
        <>
          <section className="stack" aria-labelledby="seats">
            <div className="section-head">
              <h2 id="seats">Your seats</h2>
              <span className="fine">
                {holding ? `${holding} waiting for your Bitcoin fare` : t.historyLoading ? "Looking up past seats…" : t.seats.length ? `${t.seats.length} in all` : ""}
              </span>
            </div>
            {t.historyError && (
              <p className="fine" role="status">
                Couldn&apos;t read past seats from Aevum&apos;s event log. Seats you hold now are listed; landed and expired ones may be missing.
              </p>
            )}
            {t.seats.length ? (
              <OfferTable rows={t.seats.map(seatRow)} caption="Your seats" />
            ) : (
              !t.historyLoading && (
                <p className="empty">
                  No seats yet. <Link href="/">Pick one on the departures board.</Link>
                </p>
              )
            )}
          </section>

          <section className="stack" aria-labelledby="made" style={{ paddingTop: 24 }}>
            <div className="section-head">
              <h2 id="made">Your offers</h2>
              <span className="fine">
                {waiting ? `${waiting} reserved · fare on its way · ` : ""}
                <Link href="/new">Offer a seat for sats →</Link>
              </span>
            </div>
            {t.made.length ? (
              <OfferTable rows={t.made.map(madeRow)} caption="Your offers" />
            ) : (
              <p className="empty">
                You haven&apos;t offered a seat. <Link href="/new">Lock tUSD8 and name your fare.</Link>
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
