import Link from "next/link";
import { LogoMark } from "./Logo";
import { impliedPrice, sats, usd8, type Offer } from "@/lib/lifeboat";

export type BoardRow = {
  offer: Offer;
  /** The fare to show; a reservation's exact fare differs from the asking price. */
  fare?: bigint;
  /** Lifebuoy segments lit, 0–4. */
  lit: number;
  label: string;
  sub: string;
  cta: string;
  primary: boolean;
  /** Greys the row out: nothing left to do on it. */
  done: boolean;
  /** Posted by an agent through a Purser. */
  agent?: boolean;
};

/** The departures board: one row per offer, read like a station board. */
export function OfferTable({ rows, caption }: { rows: BoardRow[]; caption?: string }) {
  return (
    <div className="table-wrap">
      <table className="board">
        {caption && <caption className="sr-only">{caption}</caption>}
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
          {rows.map((r) => {
            const o = r.offer;
            return (
              <tr key={o.id.toString()} className={r.done ? "done" : ""}>
                <td className="disp no">
                  {o.id.toString().padStart(2, "0")}
                  {r.agent && (
                    <Link href="/desk" className="agent-tag">
                      Agent
                    </Link>
                  )}
                </td>
                <td className="price">
                  <span className={`disp fare ${r.done ? "" : "btc"}`}>{sats(r.fare ?? o.priceSats)}</span>
                  <span className="unit">SATS</span>
                </td>
                <td data-label="You land with">
                  <span className="disp fare">{usd8(o.amount)}</span>
                  <span className="unit">tUSD8</span>
                </td>
                <td className="mono rate" data-label="Rate / BTC">
                  {impliedPrice(o.amount, o.priceSats)} tUSD8
                </td>
                <td className="state">
                  <span className="buoy">
                    <LogoMark size={22} lit={r.lit} />
                    {r.label}
                  </span>
                  <div className="sub">{r.sub}</div>
                </td>
                <td className="cta">
                  <Link href={`/offer?id=${o.id}`} className={r.primary ? "btn" : "btn ghost"} aria-label={`${r.cta}, offer ${o.id}`}>
                    {r.cta}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
