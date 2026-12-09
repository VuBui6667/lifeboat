import Link from "next/link";

export const metadata = { title: "How it works" };

export default function HowPage() {
  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">How it works</p>
          <h1>A lifeboat off Bitcoin, with nobody at the oars</h1>
          <p className="lede">
            The day a quantum computer can forge Bitcoin&apos;s ECDSA signatures, every exposed key is a target and everyone heads for the
            exits at once. Exchanges halt withdrawals; bridges are a multisig of the same vulnerable keys. Lifeboat is a way out that needs no
            desk, no bridge and no oracle: a contract on a post-quantum chain that reads Bitcoin itself.
          </p>
        </div>
      </div>

      <div className="prose">
        <h2>One trade, start to finish</h2>
        <ol>
          <li>
            <strong>A maker locks tUSD8</strong> in an offer and names a price in sats and a Bitcoin address they control. With EIP-3009 they
            only sign; the nonce is derived from the terms, so whoever submits it cannot change the amount, price or address.
          </li>
          <li>
            <strong>A taker reserves it</strong> by locking a 1% bond. The contract gives them an exact amount to pay: the price plus the
            number of earlier reservations, so no two reservations ever accept the same payment.
          </li>
          <li>
            <strong>The taker pays on Bitcoin</strong> from any wallet. Nothing Lifeboat-specific: a normal transaction to a normal address.
          </li>
          <li>
            <strong>BtcRelay verifies the block.</strong> Keepers feed it raw headers; it checks proof-of-work, difficulty and chain
            work on Aevum. On testnet4, confirmations are counted in units of real difficulty, so cheap 20-minute blocks can&apos;t fake them.
          </li>
          <li>
            <strong>Anyone settles.</strong> The raw transaction and its Merkle proof go to <code>claim</code>. The contract parses the
            transaction, recomputes its txid, walks the proof to the block&apos;s Merkle root and checks the exact amount to the exact script.
            Then it pays the taker the tUSD8 and returns the bond.
          </li>
          <li>
            <strong>If the taker never pays</strong>, the window runs out (measured in Bitcoin blocks, not wall-clock), anyone can expire the
            reservation, the bond goes to the maker and the offer reopens.
          </li>
        </ol>

        <h2>What you trust</h2>
        <ul>
          <li>Bitcoin&apos;s proof-of-work, as checked by the contract. Not a keeper, not the relayer, not this website.</li>
          <li>
            A checkpoint: the relay starts from one recent block hard-coded at deploy. Everything after it must be proven with work.
          </li>
          <li>
            The usual SPV limit: a miner with enough hash power could fake confirmations. Offers are capped at 1,000 tUSD8, and the
            required confirmations are set at deploy.
          </li>
        </ul>

        <h2>Guarded edge cases</h2>
        <ul>
          <li>Duplicate-sibling Merkle trees (CVE-2012-2459) and 64-byte transactions posing as inner nodes (CVE-2017-12842) are rejected.</li>
          <li>Segwit transactions are accepted; the txid is recomputed from the stripped serialization.</li>
          <li>A payment mined before the reservation does not count; one transaction cannot settle the same offer twice.</li>
          <li>Each Bitcoin address backs one offer only, so an old payment can&apos;t be replayed against a new offer.</li>
          <li>Bitcoin reorgs: the relay keeps the heaviest chain and drops blocks that fall off it.</li>
        </ul>

        <h2 id="faucets">Test coins</h2>
        <ul>
          <li>
            Aevum: join the QDay Discord and run <code>/faucet &lt;your address&gt;</code> for tQDAY and tUSD8, or use{" "}
            <a href="https://faucet.qday.info" target="_blank" rel="noreferrer">faucet.qday.info</a>.
          </li>
          <li>Bitcoin testnet4: any testnet4 faucet; a few thousand sats is enough.</li>
        </ul>

        <p>
          <Link href="/" className="btn">
            See the offers
          </Link>
        </p>
      </div>
    </main>
  );
}
