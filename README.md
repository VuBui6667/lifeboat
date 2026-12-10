# Lifeboat

**Sell bitcoin for stablecoins on QDay Aevum, with no desk, no bridge and no oracle.**
A Bitcoin light client runs as a contract on Aevum. It checks your bitcoin payment itself, then releases tUSD8 to you. Makers can hand the selling to an **ERC-8004 agent** that works inside an on-chain mandate it cannot break.

> Q-Day is the day a quantum computer can forge Bitcoin's ECDSA signatures. Every exposed key becomes a target and everyone heads for the exits at once. Exchanges halt withdrawals, and bridges are multisigs of the same vulnerable keys. Lifeboat is a way off Bitcoin onto a post-quantum chain that trusts nothing but Bitcoin's own proof-of-work.
>
> Plainly: Lifeboat's own keys (makers, the agent, Purser's owner) are ordinary ECDSA keys today. Post-quantum owner keys for Purser come once Aevum's post-quantum accounts ship ([roadmap](#roadmap-and-market)).

Built for **Aevum Builder Challenge #1**.

## Judge path (3 minutes, no wallet)

1. **[`/try`](https://lifeboat-aevum.pages.dev/try)**: press **Check on Aevum** to have the BtcRelay contract verify a real testnet4 payment, read-only, then **Tamper with the proof** and watch it answer false.
2. **[`/desk`](https://lifeboat-aevum.pages.dev/desk)**: the agent's mandate, the offers it posted through Purser, and 7 attacks on the mandate, each a refused transaction you can open.
3. **[Offer #1's receipt](https://lifeboat-aevum.pages.dev/offer?id=1)**: a Bitcoin payment proven on Aevum and the tUSD8 it released.
4. **[Invoice #1](https://lifeboat-aevum.pages.dev/invoice?id=1)**: a merchant asked for 1 tUSD8, the customer paid 1,990 sats from an ordinary Bitcoin wallet, and the contract paid the merchant once the payment was proven.
5. **[`/relay`](https://lifeboat-aevum.pages.dev/relay)**: the light client following Bitcoin's tip, header by header.

## Is it real?

| | |
|---|---|
| Live app | **https://lifeboat-aevum.pages.dev/** (also https://vubui6667.github.io/lifeboat/) |
| Try it, no wallet | [`/try`](https://lifeboat-aevum.pages.dev/try): runs `BtcRelay.verifyTx` read-only on a real testnet4 payment; "Tamper with the proof" flips one bit and the contract answers false |
| BtcRelay | [`0x7311208D…a1feA`](https://explorer-test.qday.info/address/0x7311208D068DB4ca61946E120C047D65508a1feA) · source verified · checkpoint testnet4 block 165,683, kept at Bitcoin's tip by the keeper |
| Lifeboat | [`0x01c3e20d…17954`](https://explorer-test.qday.info/address/0x01c3e20dd144aCAde095048BfcA6e57C8Da17954) · source verified · real tUSD8 |
| Purser (maker smart account) | [`0x57f110de…1ba99`](https://explorer-test.qday.info/address/0x57f110deced4d065d453f9b84c049a12c7d1ba99) · source verified · [Agent desk](https://lifeboat-aevum.pages.dev/desk) |
| Invoices | [`0x82b5F19A…77573`](https://explorer-test.qday.info/address/0x82b5F19A746Fd598E3BE75B8Ed15Cc9C09877573) · source verified · [`/invoice`](https://lifeboat-aevum.pages.dev/invoice): a merchant asks for tUSD8, the customer pays in bitcoin from any wallet, with no Aevum account |
| Gasless relayer | `lifeboat-relayer.vubui6667.workers.dev` ([`relayer/`](relayer)): makers, takers and merchants sign EIP-3009 messages and the relayer pays the gas, on the hosted site too |
| The agent | [`0xa9a3ac70…6C4e88`](https://explorer-test.qday.info/address/0xa9a3ac704905Bb445aEec9699F558aDdAc6C4e88), [ERC-8004 identity #1868](https://explorer-test.qday.info/token/0xF45E7f39Caba1d2055f613970575a7e7069636Be/instance/1868) in QDay's own registry ([registration tx](https://explorer-test.qday.info/tx/0x187ff49f094583c150c6a44002c2b19f6192eb844a26506567d8127c372838e9), [agent card](https://lifeboat-aevum.pages.dev/agent.json)) |
| A real trade | Offer [#1](https://lifeboat-aevum.pages.dev/offer?id=1), posted by the agent through Purser, reserved by a separate taker wallet ([`0xcE78051e…a0975b`](https://explorer-test.qday.info/address/0xcE78051eF2c664778d06BA921dB201Bf8Da0975b)): 1,998 sats paid on testnet4 in [`09c269d3…74dbd3`](https://mempool.space/testnet4/tx/09c269d304cc9a3525eea4ce423e264dc00a832b39e2e7a41dbd14643274dbd3) (block 165,694), settled on Aevum by the keeper in [`0x374f45d6…bd1712e`](https://explorer-test.qday.info/tx/0x374f45d6f1e1c0916a228f41a8c53f553c55c4235ec40c5a0932ad524bd1712e): 1 tUSD8 plus the bond released to the taker |
| A paid invoice | [Invoice #1](https://lifeboat-aevum.pages.dev/invoice?id=1), "Order 1: a coffee, paid in bitcoin": opened without gas through the relayer ([`0x05209d17…ee5a260`](https://explorer-test.qday.info/tx/0x05209d173b8b03e2a5a1134b6e382754c90e676a78e4a69c1e4d4e5d2ee5a260)), which reserved agent offer #4 for the merchant [`0x5436016C…E67Ab`](https://explorer-test.qday.info/address/0x5436016C09AEadeB00F370cc77bef250d81E67Ab); the customer paid 1,990 sats from Sparrow in [`4552ea13…780cade`](https://mempool.space/testnet4/tx/4552ea13bfe496c2472cdf702d7c3e496b48daa63788cb98a1d6502d5780cade) (block 165,711); the keeper proved it ([claim](https://explorer-test.qday.info/tx/0xdb0f2ad097e1ad8b7a339d12feaa31d401ec3d616cb93da2f88ab8b1b6e4a170)) and settled the invoice ([settle](https://explorer-test.qday.info/tx/0xa553470d9b92feb45463f7add70c19afc133fdbfbd81b0b83f465d9be93ae828)): 1 tUSD8 plus the 0.1 bond to the merchant |
| An agent offer | Offer [#2](https://lifeboat-aevum.pages.dev/offer?id=2): 1 tUSD8 for 1,997 sats at BTC $50,585, posted by the agent through Purser ([tx](https://explorer-test.qday.info/tx/0x5baeb05437b5d452c51e6d8897c9ff2617126180d63e2da3c9cf46ba485cbbd5)) |
| Guardrails | 7 attacks on the mandate, each a real refused transaction: [table below](#the-agent-and-its-mandate) |
| Tests | 50 Foundry tests on real testnet4 data (`make test`) |
| Demo video | [2 min 38 s, 1080p](https://vubui6667.github.io/lifeboat/demo.mp4) (built with [`video/`](video)) |

> **MetaMask may warn that the site is deceptive.** MetaMask's site scanner (Blockaid) marks every unverified subdomain of free hosts (`*.pages.dev`, `*.github.io`, `*.vercel.app`, `*.netlify.app`) as a wallet drainer, even ones that do not exist yet. It is not about this app's code: the app asks only for EIP-3009 signatures and calls to the contracts above, whose terms the contracts check. The simplest way round it is another wallet such as Rabby or OKX, or running the app locally (`make dev`). Don't click past a wallet's warning unless you have checked the contracts yourself. The no-wallet pages (`/try`, `/desk`, `/relay`) need no wallet at all.

## Architecture

```mermaid
flowchart LR
  subgraph Bitcoin["Bitcoin testnet4"]
    BTX["taker's payment<br/>exact sats to the maker's address"]
    HDR["block headers"]
  end
  subgraph Aevum["QDay Aevum testnet"]
    RELAY["BtcRelay<br/>light client: PoW, retarget,<br/>heaviest chain, Merkle proofs"]
    BOAT["Lifeboat<br/>offers, reservations,<br/>bonds, claim, expire"]
    PURSER["Purser<br/>maker smart account,<br/>enforces the mandate"]
    ID["ERC-8004 identity registry<br/>(QDay)"]
    TUSD["tUSD8<br/>EIP-3009"]
  end
  KEEPER["keeper bot<br/>(GitHub Actions)"] -- "submitHeaders" --> RELAY
  KEEPER -- "claim(rawTx, proof)" --> BOAT
  HDR -. "read from mempool.space" .-> KEEPER
  BTX -. "found by the keeper" .-> KEEPER
  AGENT["agent bot<br/>prices from mempool.space"] -- "postAsAgent / cancel" --> PURSER
  OWNER["owner"] -- "grant / revoke / withdraw<br/>approve payout addresses" --> PURSER
  PURSER -- "createOffer / cancelOffer" --> BOAT
  PURSER -- "ownerOf(agentId)" --> ID
  BOAT -- "verifyTx / confirmations" --> RELAY
  BOAT <-- "lock and pay out" --> TUSD
  WEB["web app<br/>(static, Cloudflare Pages)"] --> BOAT
  WEB --> PURSER
```

Nothing off-chain is trusted. The keeper and the agent only carry data and make choices; the contracts check every header, proof, price and limit themselves.

## The agent and its mandate

A maker who wants to sell around the clock does not have to watch the market. They deploy a **Purser**, a smart account that holds their tUSD8, and grant an agent a mandate. The agent ([`bot/src/agent.ts`](bot/src/agent.ts)) reads the BTC/USD price from mempool.space every two minutes, posts offers at the market plus a 1% spread, reprices offers that drift more than 3% and never touches a reserved one. Purser enforces what the agent may do, whatever it is told or tricked into:

| Control | How Purser enforces it |
|---|---|
| Least privilege | The agent can only `postAsAgent` and `cancel` its own offers. Withdrawing, granting and approving addresses are owner-only. |
| Bitcoin goes only to the owner | Every agent offer must pay a Bitcoin script the owner approved in advance (`addPayouts`), and each is used once. A prompt-injected agent cannot name the attacker's address. |
| Price floor | `priceSats × 1e6 ≥ minSatsPerToken × amount`, rounded against the agent. |
| Spend caps | A per-offer limit and a cap on everything committed over the mandate. Fills count against it; cancels give it back. |
| Session expiry | The mandate ends at `expiresAt` by itself. |
| Instant revocation | `revoke(agent)`: the next call fails. The owner can still cancel any offer and withdraw everything. The Agent desk page has both buttons for the owner. |
| Identity | The mandate is tied to the agent's ERC-8004 identity in QDay's registry: if that identity moves to another wallet, the agent's power ends. |
| Audit trail | Every grant, revoke, post, cancel and withdrawal is an event. The [Agent desk](https://lifeboat-aevum.pages.dev/desk) shows them with every refused call, decoded by the explorer. |

The guardrails, tried for real on Aevum testnet (`pnpm --dir bot desk guardrails`):

| Who | Tries to | Refused with | Transaction |
|---|---|---|---|
| agent | send the bitcoin to an address the owner never approved | `PayoutNotAllowed` | [0xb2e239d3…](https://explorer-test.qday.info/tx/0xb2e239d37150901924abf323f2ec48982a079965f16eaaf3399f8b3916397f2c) |
| agent | sell below the owner's price floor | `BelowPriceFloor` | [0xf38f0c1e…](https://explorer-test.qday.info/tx/0xf38f0c1e7bd8090a090aa0f2385e7cfca46c66064816e09948f10eccbf18471e) |
| agent | post one offer above its 5 tUSD8 limit | `OverOfferLimit` | [0x8b42b684…](https://explorer-test.qday.info/tx/0x8b42b6841f9a59aa007cd6f51b6716aaab20d51501b1c0be8dc1c69e11158f4a) |
| agent | withdraw the owner's tUSD8 to itself | `NotOwner` | [0x6d0157ee…](https://explorer-test.qday.info/tx/0x6d0157ee15baf4ebf7773b03063122be81c70132586aedf6603e2454e8463b6b) |
| stranger | post with no mandate at all | `NoMandate` | [0xb9fd0a3a…](https://explorer-test.qday.info/tx/0xb9fd0a3acc8038518bae872d8e59ad8ad43f7b827bc328dcc140dd280ed14b9d) |
| owner | grant a second agent a 1-hour mandate, then revoke it | (allowed) | [grant](https://explorer-test.qday.info/tx/0x5fa5c0a108bd146ef8aabc9264ff4b30d51545dd4be12b92e06bbfaeda2c0ac0), [revoke](https://explorer-test.qday.info/tx/0xd9b525700f81a5b21384c969929a5b60536f3c0c0b9f4863de3f4f4ccf39d4d4) |
| revoked agent | post right after being revoked | `NoMandate` | [0x6a0f134c…](https://explorer-test.qday.info/tx/0x6a0f134c53272cf56076d37c62cb94d2b1a028736010b1870dca5c308c2e9cc4) |

## How a trade works

```
 maker                         Aevum (post-quantum)                         taker
   │  sign EIP-3009 ──────────▶ Lifeboat.createOfferWithAuthorization           │
   │  (tUSD8 locked, price in sats, maker's tb1… address)                       │
   │                            Lifeboat.reserveWithAuthorization ◀── sign bond │
   │                            → exact sats = price + #reservations            │
   │                                                                            │
   │ ◀──────────────── pays exact sats on Bitcoin (any wallet) ───────────────  │
   │                                                                            │
   │   keeper ──▶ BtcRelay.submitHeaders (raw 80-byte headers, PoW checked)     │
   │   anyone ──▶ Lifeboat.claim(rawTx, height, merkleProof, index)             │
   │              ✓ txid recomputed  ✓ Merkle root  ✓ exact amount to script    │
   │              ✓ mined inside the window  ✓ enough confirmations             │
   │                            tUSD8 + bond ──────────────────────────────────▶ │
```

1. **A maker locks tUSD8.** They set a price in sats and a Bitcoin address they control (P2WPKH, P2WSH or P2TR). With EIP-3009 they only sign. The signature's nonce is `keccak(maker, amount, price, script)`, so the relayer that submits it cannot change the terms.
2. **A taker reserves the offer** by locking a bond (1%, at least 0.1 tUSD8). The contract hands back an exact amount, `price + reservations`, so two reservations never accept the same payment.
3. **The taker pays on Bitcoin.** It is an ordinary transaction to an ordinary address, from any wallet.
4. **BtcRelay verifies the block.** Keepers submit raw headers. The contract checks the parent link, proof-of-work against the target, the retarget every 2,016 blocks (testnet4's 20-minute rule and BIP94 included), median-time-past and the future-time limit, and it follows the heaviest chain.
5. **Anyone settles.** `claim` parses the transaction, segwit included, and recomputes its txid from the stripped serialization. It walks the Merkle proof to the header's root and checks the exact amount to the exact script, mined above the reservation's start and inside its window, with enough confirmations. The tUSD8 and the bond go to the taker, whoever calls it.
6. **No payment?** The window is counted in Bitcoin blocks, not wall-clock time. Once it and a grace period pass, anyone can `expire` the reservation. The bond goes to the maker and the offer reopens.

## What you trust, and what you don't

- **Trusted:** Bitcoin's proof-of-work as checked on-chain, plus one checkpoint block fixed at deploy time.
- **Not trusted:** the keeper, the gasless relayer and this website. A keeper can be slow but cannot lie (headers are checked) or steal (`claim` always pays the reserving taker).
- **SPV limit:** a miner with enough hash power could fake confirmations. Offers are capped at 1,000 tUSD8 and the required confirmations are set at deploy time. This testnet deployment requires **1 confirmation** so a demo settles within one testnet4 block; a mainnet deployment would require 6 or more. On testnet4, confirmations are counted in units of the period's real difficulty, so cheap 20-minute minimum-difficulty blocks don't add up to fake depth.

### Edge cases the contracts guard

- Duplicate-sibling Merkle trees (CVE-2012-2459) and 64-byte transactions posing as inner nodes (CVE-2017-12842).
- A payment mined before the reservation; the same transaction settling an offer twice; one Bitcoin address backing two offers (no replay of an old payment).
- Bitcoin reorgs. The relay keeps the heaviest branch and drops stale blocks above the fork, so a payment on a dropped branch stops counting.
- A stale relay. Reservations refuse to open if the relay's tip is more than 3 hours old, and the payment window grows with the relay's lag.

---

## Repository

| Path | What |
|---|---|
| [`contracts/src/BtcSpv.sol`](contracts/src/BtcSpv.sol) | Header parsing, double SHA-256 (precompile 0x02), compact bits ↔ target, work, retarget (mainnet and testnet4 rules), Merkle proof, segwit transaction parser |
| [`contracts/src/BtcRelay.sol`](contracts/src/BtcRelay.sol) | The light client: checkpoint, `submitHeaders`, heaviest-chain reorgs, `confirmations`, `verifyTx` |
| [`contracts/src/Lifeboat.sol`](contracts/src/Lifeboat.sol) | Offers, reservations, bonds, `claim`, `expire`, EIP-3009 gasless maker and taker flows |
| [`contracts/src/Invoices.sol`](contracts/src/Invoices.sol) | Invoices on top of Lifeboat: reserves an offer for a merchant, forwards the tUSD8 once the customer's bitcoin payment is proven, lapses if it never comes |
| [`contracts/src/Purser.sol`](contracts/src/Purser.sol) | The maker's smart account: owner, agent mandates (payout allowlist, price floor, per-offer limit, cap, expiry, revocation, ERC-8004 binding) |
| [`contracts/test/`](contracts/test) | 50 tests on **real testnet4 data**: 3,140 headers across a difficulty retarget, a real payment with its Merkle proof, every Purser limit, and invoices paid, lapsed and tamper-proofed |
| [`bot/src/keeper.ts`](bot/src/keeper.ts) | The keeper: finds the common ancestor with mempool.space, submits missing headers in batches, settles paid reservations |
| [`bot/src/agent.ts`](bot/src/agent.ts) | The agent: market price in, offers out, inside its mandate |
| [`bot/src/desk.ts`](bot/src/desk.ts) | Sets up a Purser (deploy, ERC-8004 registration, payout addresses, mandate) and runs the guardrail attacks |
| [`packages/aevum/src/bitcoin.ts`](packages/aevum/src/bitcoin.ts) | bech32/bech32m ↔ script, Esplora reads, `findPayment`, `claimArgs` (raw tx + Merkle proof), BIP-21 |
| [`web/`](web) | Next.js app: departures board, create offer, offer page with a live proof tracker and a BIP21 QR code, My trades, Agent desk, Try it (no wallet), relay status, gasless relayer API |
| [`relayer/`](relayer) | The same gasless relayer as a Cloudflare Worker, for the static site: allowlisted calls only, simulated first, limits kept in KV |
| [`video/`](video) | The demo video: Remotion composition, voice-over script and screen recorder |
| [`scripts/checkpoint.py`](scripts/checkpoint.py) | Picks a recent real-difficulty testnet4 block for the relay's checkpoint |
| [`scripts/gen_fixtures.py`](scripts/gen_fixtures.py) | Builds the test fixture from real testnet4 headers |

## Run it

```bash
make install           # submodules + pnpm packages
make build test        # compile (Shanghai-checked) and run the 50 contract tests
```

Local end-to-end on anvil (no funds needed):

```bash
make anvil                                   # terminal 1
make checkpoint && make deploy-local         # prints BtcRelay and Lifeboat addresses
KEY_FILE=<file with anvil key 0> RPC_URL=http://127.0.0.1:8545 RELAY=0x… LIFEBOAT=0x… make keeper
NEXT_PUBLIC_NETWORKS=local NEXT_PUBLIC_LIFEBOAT_LOCAL=0x… NEXT_PUBLIC_RELAY_LOCAL=0x… make dev
```

Aevum testnet:

```bash
make checkpoint
make deploy-aevum KEY_FILE=~/.lifeboat/ops.key
KEY_FILE=~/.lifeboat/ops.key RELAY=0x… LIFEBOAT=0x… make keeper
```

An agent desk on Aevum testnet (the owner key needs a little tQDAY and some tUSD8 from the [faucet](https://faucet.qday.info/en)):

```bash
cd bot
OWNER_KEY_FILE=~/.lifeboat/ops.key pnpm desk setup       # deploy Purser, register the agent (ERC-8004), approve payout addresses, grant
pnpm desk guardrails                                    # try what the mandate forbids, as real transactions
KEY_FILE=~/.lifeboat/agent.key PURSER=0x… PURSER_BLOCK=… pnpm agent
```

Keys are read from files, so they never sit in `.env` or in shell history.

### Environment variables

| Variable | Used by | Meaning |
|---|---|---|
| `KEY_FILE` | keeper, agent | File holding the bot's test private key |
| `RELAY`, `LIFEBOAT` | keeper, agent, desk | Contract addresses (defaults: the Aevum testnet deployment) |
| `RPC_URL` | all bots | Aevum RPC (default `https://rpc-test.qday.info`) |
| `BITCOIN` | keeper | `testnet4` (default) or `mainnet` |
| `INTERVAL`, `BATCH`, `ONCE`, `LOOP_MINUTES` | keeper, agent | Round length, headers per transaction, single round, stop after |
| `PURSER`, `PURSER_BLOCK` | agent | The Purser and its deploy block |
| `SIZE`, `OFFERS`, `SPREAD`, `REPRICE` | agent | tUSD8 per offer (1), open offers kept (2), markup over the market (0.01), drift that triggers a reprice (0.03) |
| `OWNER_KEY_FILE`, `AGENT_URI`, `PAYOUTS`, `FUND`, `EXPIRES` | desk | Owner key, ERC-8004 agent card URL, payout addresses to approve, tUSD8 to move in, mandate end |
| `NEXT_PUBLIC_NETWORKS` | web | `aevum`, `fork`, `local` (comma list; first is the default) |
| `NEXT_PUBLIC_LIFEBOAT_*`, `NEXT_PUBLIC_RELAY_*`, `NEXT_PUBLIC_PURSER_AEVUM`, `NEXT_PUBLIC_AGENT_AEVUM` | web | Override the deployed addresses |
| `RELAYER_KEY_FILE`, `NEXT_PUBLIC_RELAYER_URL` | web | Gasless relayer key (server builds only) and its URL (`""` turns it off; the static site uses the Worker) |
| `STATIC_EXPORT`, `BASE_PATH` | web | Build static files, and the path prefix for GitHub Pages |

### Hosting

- **Web app.** [`deploy-web.yml`](.github/workflows/deploy-web.yml) builds `web/` as static files (`STATIC_EXPORT=1`) on every push and publishes them to GitHub Pages (`vubui6667.github.io/lifeboat`, which also serves `demo.mp4` from the release). It publishes to Cloudflare Pages (`lifeboat-aevum.pages.dev`) as well once the repository has a `CLOUDFLARE_API_TOKEN` secret; until then that address is deployed by hand: `cd web && STATIC_EXPORT=1 NEXT_PUBLIC_NETWORKS=aevum NEXT_PUBLIC_RELAYER_URL=https://lifeboat-relayer.vubui6667.workers.dev/ npx next build`, then `npx wrangler pages deploy out --project-name lifeboat-aevum --branch main` (move `src/app/api` aside for the build, since a static export has no API routes). A static site has no server, so its gasless mode goes to the relayer Worker below; when that is down or over its daily limit, wallets pay their own gas and the browser builds the settle proof from mempool.space.
- **Gasless relayer.** [`relayer/`](relayer) runs on Cloudflare Workers at `lifeboat-relayer.vubui6667.workers.dev` (`cd relayer && npx wrangler deploy`, secret `RELAYER_KEY`). Makers, takers and merchants sign EIP-3009 messages; the Worker pays the gas (offer #3 was reserved and invoice #1 opened this way). It only calls `createOfferWithAuthorization`, `reserveWithAuthorization` and `claim` on this Lifeboat and `createWithAuthorization`, `claimAndSettle` and `settle` on its Invoices, simulates each call first, answers browsers only from the app's own origins, and keeps its per-IP and daily limits in KV.
- **Keeper.** [`keeper.yml`](.github/workflows/keeper.yml) runs the keeper on GitHub Actions in back-to-back runs of about 6 hours, once the repository has a `KEEPER_KEY` secret (a test key with a little tQDAY).
- **Agent.** [`agent.yml`](.github/workflows/agent.yml) runs the agent the same way with an `AGENT_KEY` secret. A leaked agent key can only do what the mandate allows, and the owner can revoke it.

### The demo video

The video is built from the real app, not mock-ups. `video/scenes.json` holds the narration; the recorder captures a production build of `web/` reading the live contracts.

```bash
cd video && npm install
python3 -m venv .venv && .venv/bin/pip install edge-tts   # voice-over (Microsoft Edge neural TTS)
npm run voice                                             # public/vo/*.wav + word timings for the captions
NEXT_PUBLIC_NETWORKS=aevum pnpm --dir ../web build && pnpm --dir ../web exec next start --port 3013   # another terminal
npm run record                                            # needs Playwright and Chrome; writes public/rec/*.mp4
npm run render                                            # out/lifeboat-demo-1080p.mp4
```

## Aevum notes

| | |
|---|---|
| Chain | QDay Aevum testnet, chain ID `44005`, RPC `https://rpc-test.qday.info` |
| EVM | **Shanghai**. No `MCOPY`/`TSTORE`. Builds use `evm_version = "shanghai"` and `tools/check-shanghai.mjs` |
| tUSD8 | `0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals, EIP-3009, EIP-712 domain `tUSD8` / `2` |
| Logs | `eth_getLogs` is capped at 1,000 blocks, so the app reads state through views, and the Agent desk reads its trail from the explorer's API |
| ERC-8004 | QDay's identity registry `0xF45E7f39Caba1d2055f613970575a7e7069636Be` (ERC-721 behind an EIP-1967 proxy): `register(string agentURI)` mints the agent's id; Purser checks `ownerOf(agentId)` on every agent call |
| Explorer | Blockscout at `explorer-test.qday.info`; verify with `forge verify-contract … --verifier blockscout --verifier-url https://explorer-test.qday.info/api/` |
| Transactions | Legacy (type 0) everywhere: `forge --legacy`, `type: "legacy"` in viem |

## Known constraints

- **SPV security** is bounded by Bitcoin hash power: offers are capped at 1,000 tUSD8 and 5,000 tUSD8 can be reserved at once.
- **Testnet4** has cheap 20-minute minimum-difficulty blocks and frequent reorgs; confirmations are counted in work, so payments can take longer to count than on mainnet.
- **Payout addresses** are approved one by one. A maker with many offers approves a batch (the demo approves 12).
- **The price feed** is mempool.space's BTC/USD. The agent's choices depend on it, but the floor in the mandate bounds the damage of a bad feed.
- **Live keeper and agent** run on GitHub Actions; if both stop, nothing breaks, settlements and repricing just wait.

## Roadmap and market

- **Who it is for:** holders who need to leave Bitcoin without a custodian; OTC desks and treasuries that want to buy BTC with stablecoins and settle without a bridge; merchants taking BTC and holding tUSD8. Agents let a desk quote 24/7 without a hot wallet that can do anything.
- **Business model:** a small protocol fee on fills (paid to keepers and the treasury), and hosted Purser desks for makers.
- **Next:** QDay mainnet at launch with a Bitcoin mainnet relay and a higher confirmation count; payout addresses derived from an xpub instead of a list; post-quantum (ML-DSA) owner keys for Purser once Aevum's PQ accounts ship; several agents per Purser with separate caps; a reputation record of each agent's fills in ERC-8004.

## Credits and licenses

- **Based on [Aevum Starter Kit](https://github.com/qday-io/aevum-starter-kit) (MIT, PQA Labs).** The web scaffold, wallet setup, gasless relayer pattern, shared chain config and Shanghai checker come from it. Its `LICENSE` is kept.
- Third-party dependencies and their licenses are listed in [NOTICE.md](NOTICE.md).

MIT licensed. See [LICENSE](LICENSE).
