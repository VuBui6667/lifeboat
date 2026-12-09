"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import { networks } from "@/lib/env";
import { LogoMark } from "./Logo";
import { useNetwork } from "@/lib/network";

// Short labels, so six links and a connected wallet still fit on one row.
const links = [
  { href: "/", label: "Departures" },
  { href: "/new", label: "Offer" },
  { href: "/invoice", label: "Get paid" },
  { href: "/desk", label: "Agent desk" },
  { href: "/relay", label: "Relay" },
  { href: "/how", label: "How" },
];

export function Header() {
  const pathname = usePathname();
  const { isConnected, chainId } = useAccount();
  const { net, select, switchingTo, switchError } = useNetwork();
  const wrongNetwork = isConnected && chainId !== net.chain.id && !switchingTo;

  return (
    <>
      <header className="topbar">
        <div className="shell">
          <Link href="/" className="brand">
            <LogoMark />
            <span className="brand-name">Lifeboat</span>
          </Link>
          <nav className="nav" aria-label="Main">
            {(isConnected ? [...links.slice(0, 3), { href: "/mine", label: "My trades" }, ...links.slice(3)] : links).map((l) => {
              const active = l.href === "/" ? pathname === "/" || pathname.startsWith("/offer") : pathname.startsWith(l.href);
              return (
                <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}>
                  {l.label}
                </Link>
              );
            })}
          </nav>
          <div className="topbar-end">
            {networks.length > 1 && (
              <div className="net-switch" role="radiogroup" aria-label="Network">
                {networks.map((n) => (
                  <button
                    key={n.key}
                    type="button"
                    role="radio"
                    aria-checked={n.key === net.key}
                    disabled={Boolean(switchingTo)}
                    title={`${n.chain.name} · chain ${n.chain.id}`}
                    onClick={() => select(n.key)}
                  >
                    <span className={`net-dot ${n.key}`} aria-hidden="true" />
                    {n.label}
                  </button>
                ))}
              </div>
            )}
            <Link href="/try" className="btn ghost small try-link" aria-current={pathname.startsWith("/try") ? "page" : undefined}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M6.5 5.2v5.6L11 8z" fill="currentColor" />
              </svg>
              <span>
                Try it<span className="try-long">, no wallet</span>
              </span>
            </Link>
            <ConnectButton chainStatus="icon" showBalance={false} accountStatus="address" />
          </div>
        </div>
      </header>
      {switchingTo && (
        <div className="banner info" role="status">
          <div className="shell">
            <span>
              Confirm the switch to <strong>{switchingTo.chain.name}</strong> in your wallet. If no window opened, click the wallet icon in your
              browser toolbar.
            </span>
          </div>
        </div>
      )}
      {switchError && !switchingTo && (
        <div className="banner" role="alert">
          <div className="shell">
            <span>{switchError}</span>
          </div>
        </div>
      )}
      {wrongNetwork && (
        <div className="banner" role="alert">
          <div className="shell">
            <span>
              Your wallet is on another network. This app is set to <strong>{net.chain.name} ({net.chain.id})</strong>.
            </span>
            <button type="button" className="btn warn small" onClick={() => select(net.key)}>
              Switch network
            </button>
          </div>
        </div>
      )}
    </>
  );
}
