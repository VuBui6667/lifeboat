"use client";

import { explorerFor, reverseHex } from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { short, useContracts, useRelayStatus } from "@/lib/lifeboat";

const n = (v: number | bigint | undefined) => (v === undefined ? "…" : Number(v).toLocaleString("en-US"));

/** One readout line: Bitcoin's tip next to what the light client on Aevum has verified. */
export function RelayStrip() {
  const s = useRelayStatus();
  const { relay } = useContracts();
  const age = s.relayTime ? Math.max(0, Math.round((Date.now() / 1000 - s.relayTime) / 60)) : undefined;
  return (
    <section className="readout" aria-label="Bitcoin light client status">
      <span>
        Bitcoin {bitcoinNetwork} tip{" "}
        <a className="btc" href={explorerFor(bitcoinNetwork)} target="_blank" rel="noreferrer">
          <strong>{n(s.bitcoinHeight)}</strong>
        </a>
      </span>
      <span>
        Verified on Aevum <strong>{n(s.relayHeight)}</strong>
        {s.behind !== undefined && s.behind > 0 && <span className="lag"> · {s.behind} behind</span>}
      </span>
      <span className="quiet">
        BtcRelay {relay ? short(relay, 4) : "…"}
        {s.relayHash ? ` · block ${short(reverseHex(s.relayHash.slice(2)), 6)}` : ""}
        {age !== undefined ? ` · mined ${age} min ago` : ""}
        {s.behind === 0 ? " · in sync" : ""}
      </span>
    </section>
  );
}
