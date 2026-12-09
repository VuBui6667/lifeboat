# Lifeboat

**Sell bitcoin for stablecoins on QDay Aevum, with no desk, no bridge and no oracle.**
A Bitcoin light client runs as a contract on Aevum. It checks your bitcoin payment itself, then releases tUSD8 to you.

> Q-Day is the day a quantum computer can forge Bitcoin's ECDSA signatures. Every exposed key becomes a target and everyone heads for the exits at once. Exchanges halt withdrawals, and bridges are multisigs of the same vulnerable keys. Lifeboat is a way off Bitcoin onto a post-quantum chain that trusts nothing but Bitcoin's own proof-of-work.

Built for **Aevum Builder Challenge #1**.

| | |
|---|---|
| Live app | **https://lifeboat-aevum.pages.dev/** (also https://vubui6667.github.io/lifeboat/) |
| BtcRelay (Aevum testnet) | [`0xA8e04358Fcb14ECfE292f772A9e31F5189a905Fd`](https://explorer-test.qday.info/address/0xA8e04358Fcb14ECfE292f772A9e31F5189a905Fd) (checkpoint: testnet4 block 165,613) |
| Lifeboat (Aevum testnet) | [`0x024F685603fC93dbd2206879127B789231748EeD`](https://explorer-test.qday.info/address/0x024F685603fC93dbd2206879127B789231748EeD) (deploy block 5,267,041, real tUSD8) |
| A real trade | Offer [#1](https://lifeboat-aevum.pages.dev/offer?id=1): 2,001 sats paid on testnet4 in [`90263cf4…b667ec`](https://mempool.space/testnet4/tx/90263cf448f43e6d5f6534c452c6f4696718824ca186006d1531e7153cb667ec) (block 165,635), settled on Aevum by [`0x7c23b8c4…f01d5f`](https://explorer-test.qday.info/tx/0x7c23b8c40f70fc1f314638c1ad7da9c8f9dac5b79ddb13f3fcae4625bcf01d5f): 2 tUSD8 plus the bond released to the taker |
| Demo video | [1 min 50 s, 1080p](https://vubui6667.github.io/lifeboat/demo.mp4) (built with [`video/`](video)) |

> **MetaMask may warn that the site is deceptive.** MetaMask's site scanner (Blockaid) marks every unverified subdomain of free hosts (`*.pages.dev`, `*.github.io`, `*.vercel.app`, `*.netlify.app`) as a wallet drainer, even ones that do not exist yet. It is not about this app's code: the app asks only for EIP-3009 signatures and calls to the two contracts above, whose terms the contracts check. Choose **Connect anyway**, use another wallet such as OKX or Rabby, or run it locally (`make dev`).

---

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
- **SPV limit:** a miner with enough hash power could fake confirmations. Offers are capped at 1,000 tUSD8 and the required confirmations are set at deploy time. On testnet4, confirmations are counted in units of the period's real difficulty, so cheap 20-minute minimum-difficulty blocks don't add up to fake depth.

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
| [`contracts/test/`](contracts/test) | 30 tests on **real testnet4 data**: 3,140 headers across a difficulty retarget, and a real payment with its Merkle proof |
| [`bot/src/keeper.ts`](bot/src/keeper.ts) | The keeper: finds the common ancestor with mempool.space, submits missing headers in batches, settles paid reservations |
| [`packages/aevum/src/bitcoin.ts`](packages/aevum/src/bitcoin.ts) | bech32/bech32m ↔ script, Esplora reads, `findPayment`, `claimArgs` (raw tx + Merkle proof), BIP-21 |
| [`web/`](web) | Next.js app: offer book, create offer, offer page with a live proof tracker, relay status, gasless relayer API |
| [`video/`](video) | The demo video: Remotion composition, voice-over script and screen recorder |
| [`scripts/checkpoint.py`](scripts/checkpoint.py) | Picks a recent real-difficulty testnet4 block for the relay's checkpoint |
| [`scripts/gen_fixtures.py`](scripts/gen_fixtures.py) | Builds the test fixture from real testnet4 headers |

## Run it

```bash
make install           # submodules + pnpm packages
make build test        # compile (Shanghai-checked) and run the 30 contract tests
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

The keeper and the web relayer read their key from a file (`KEY_FILE`, `RELAYER_KEY_FILE`), so it never sits in `.env` or in shell history.

### Hosting

- **Web app.** [`deploy-web.yml`](.github/workflows/deploy-web.yml) builds `web/` as static files (`STATIC_EXPORT=1`) on every push and publishes them to Cloudflare Pages (`lifeboat-aevum.pages.dev`) and GitHub Pages (`vubui6667.github.io/lifeboat`, which also serves `demo.mp4` from the release). A static site has no server, so the gasless relayer is off there: wallets pay their own gas and the browser builds the settle proof from mempool.space. Run `web/` with a server (`make dev`, with `RELAYER_KEY_FILE`) to get the gasless flows.
- **Keeper.** [`keeper.yml`](.github/workflows/keeper.yml) runs the keeper on GitHub Actions in back-to-back runs of about 6 hours, once the repository has a `KEEPER_KEY` secret (a test key with a little tQDAY).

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
| Logs | `eth_getLogs` is capped at 1,000 blocks, so the app reads state through views instead |
| Transactions | Legacy (type 0) everywhere: `forge --legacy`, `type: "legacy"` in viem |

## Credits and licenses

- **Based on [Aevum Starter Kit](https://github.com/qday-io/aevum-starter-kit) (MIT, PQA Labs).** The web scaffold, wallet setup, gasless relayer pattern, shared chain config and Shanghai checker come from it. Its `LICENSE` is kept.
- Third-party dependencies and their licenses are listed in [NOTICE.md](NOTICE.md).

MIT licensed. See [LICENSE](LICENSE).
