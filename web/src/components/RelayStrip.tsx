"use client";

import { explorerFor, reverseHex } from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { short, useContracts, useRelayStatus } from "@/lib/lifeboat";

const n = (v: number | bigint | undefined, failed = false) => (v !== undefined ? Number(v).toLocaleString("en-US") : failed ? "unavailable" : "…");

/** Testnet4 miners often stamp blocks ahead of the clock, so a header can look "mined in the future". */
function headerAge(time: number) {
  const minutes = Math.round((Date.now() / 1000 - time) / 60);
  return minutes >= 0 ? `mined ${minutes} min ago` : `header time ${-minutes} min ahead of the clock`;
}

/** One readout line: Bitcoin's tip next to what the light client on Aevum has verified. */
export function RelayStrip() {
  const s = useRelayStatus();
  const { relay } = useContracts();
  const down = s.relayError ? "Aevum's RPC" : s.bitcoinError ? "mempool.space" : undefined;
  return (
    <section className="readout" aria-label="Bitcoin light client status">
      <span>
        Bitcoin {bitcoinNetwork} tip{" "}
        {s.bitcoinError ? (
          <strong className="lag">unavailable</strong>
        ) : (
          <a className="btc" href={explorerFor(bitcoinNetwork)} target="_blank" rel="noreferrer">
            <strong>{n(s.bitcoinHeight)}</strong>
          </a>
        )}
      </span>
      <span>
        Verified on Aevum <strong className={s.relayError ? "lag" : undefined}>{n(s.relayHeight, s.relayError)}</strong>
        {s.behind !== undefined && s.behind > 0 && <span className="lag"> · {s.behind} behind</span>}
      </span>
      <span className="quiet">
        {down ? (
          `Can't reach ${down} right now. Retrying on its own.`
        ) : (
          <>
            BtcRelay {relay ? short(relay, 4) : "…"}
            {s.relayHash ? ` · block ${short(reverseHex(s.relayHash.slice(2)), 6)}` : ""}
            {s.relayTime ? ` · ${headerAge(Number(s.relayTime))}` : ""}
            {s.behind === 0 ? " · in sync" : ""}
          </>
        )}
      </span>
    </section>
  );
}
