import type { ReactNode } from "react";

export type JourneyState = "done" | "now" | "later" | "bad";

const SR: Record<JourneyState, string> = { done: " (done)", now: " (in progress)", later: "", bad: " (failed)" };

/** One stop on a journey line (`<ol className="journey">`): a dot, a title, the chain it happens on, a detail. */
export function Stop({ state, title, chain, detail }: { state: JourneyState; title: string; chain: string; detail: ReactNode }) {
  return (
    <li className={state}>
      <span className="dot" aria-hidden="true" />
      <div className="body">
        <div className="top">
          <span className="title">
            {title}
            <span className="sr-only">{SR[state]}</span>
          </span>
          <span className={`chain ${chain === "Bitcoin" ? "btc" : ""}`}>{chain.toUpperCase()}</span>
        </div>
        <span className="detail">{detail}</span>
      </div>
    </li>
  );
}
