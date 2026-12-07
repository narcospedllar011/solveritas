# SUBMISSION MANIFEST — Superteam × CoinGecko Long Tail (Track 4A: AI Agents)

- **Listing Title**: Long Tail: AI Agents with CoinGecko Data
- **Listing URL**: `https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data`
- **Prize Pool**: `$6,250 USDC` (`1st: $3,000 USDC`, `2nd: $2,000 USDC`, `3rd: $1,250 USDC` + CoinGecko Lite/Analyst API plans)
- **Platform Rules Verified**: `isFndnPaying: false` (Zero SumSub KYC), `type: "hackathon"` (`0` monthly submission credits consumed, `$0` on-chain gas)
- **Deadline**: `2026-12-15T23:59:59.000Z`
- **Studio / Builder Identity**: `Meridian Labs`

---

## Primary Submission Fields

- **Submission Link (`link` — Live Production Agent Console)**: `https://solveritas.vercel.app`
- **Demo Walkthrough Video (`1920x1080` H.264, `~36s`, `HTTP 200` direct stream)**: `https://solveritas.vercel.app/demo/solveritas_walkthrough.mp4`

---

## All 7 Eligibility Answers (`eligibilityAnswers`)

### 1. Live Application / Agent Console URL
`https://solveritas.vercel.app`

### 2. Public GitHub Repository URL
*(Stage from `bundle_solveritas.json` to a new public repo built >= Dec 1, 2026, e.g. `https://github.com/<org-or-handle>/solveritas` — contains `.env.example` with zero committed keys, MIT `LICENSE`, `mcp_server.py`, `agent_cli.py`, `README.md` with CoinGecko attribution badge + `"How Coingecko API is used"` + `"How Solana is used"`, 3 Retina screenshots, and `8/8` passing tests in `tests/test_solveritas.py`.)*

### 3. Demo Video URL (`<= 3 minutes`)
`https://solveritas.vercel.app/demo/solveritas_walkthrough.mp4`

### 4. Project Name & One-Line Pitch
**SolVeritas (by Meridian Labs)** — A citation-locked Solana due-diligence and *"Why did it move?"* autonomous agent (+ Python MCP server & live web workbench) where 100% of numbers trace to verifiable CoinGecko and Solana Mainnet RPC JSONPaths before attesting via SPL Memo v2.

### 5. How CoinGecko API Is Used
SolVeritas uses both CoinGecko REST API v3 (`/coins/markets`, `/simple/token_price/solana`, `/search`, `/coins/{id}`) and CoinGecko Onchain / GeckoTerminal API v2 (`/networks/solana/tokens/{mint}/pools?sort=h24_volume_usd_desc&page=1`, `/tokens/{mint}?include=top_pools`, `/info`, `/pools/{pool}/ohlcv/hour`, `/pools/{pool}/trades`, `/simple/networks/solana/token_price`) to ground spot valuations, MCap/FDV float ratios, volume-sorted DEX pool depth, holder concentration, 24h SOL-beta vs. idiosyncratic alpha attribution, hourly volume impulse candles, and whale swap flow—binding every figure to a clickable `[#Ck]` JSONPath citation.

### 6. How Solana Is Used
SolVeritas queries Solana Mainnet JSON-RPC (`getAccountInfo`, `getTokenLargestAccounts`, `getSignaturesForAddress`, `getMultipleAccounts`, `getLatestBlockhash`, `getSlot`) to inspect SPL Token & Token-2022 mint/freeze authorities and risky extensions, decode raw binary DEX pool vault reserves on-chain (Orca Whirlpool, Meteora DLMM, Raydium CLMM/CPMM/AMMv4, PumpSwap), derive Associated Token Account PDAs client-side via modulo `2^255 - 19` Ed25519 curve math for wallet portfolio X-Rays, and serialize + live-verify an unsigned SPL Memo v2 (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) SHA-256 citation attestation via Mainnet `simulateTransaction` (plus Phantom/Solflare signing & Solana Blink JSON export).

### 7. Studio / Team Handle & Attribution
Built by **Meridian Labs**. Market, OHLCV, and DEX liquidity data powered by CoinGecko API (`https://www.coingecko.com/en/api`).

---

## Walkthrough Video Timeline (`36.0s`, `1920x1080`)

- **`0:00 – 0:09`**: SolVeritas executes a live 5-step MCP plan on `"Run IC due diligence on JUP vs RAY and explain 24h price catalyst"` (`100% grounded`, `0` ungrounded claims); clicking `[#C4]`, `[#C6]`, and `[#C10]` proof chips inspects the exact CoinGecko & Solana RPC JSONPaths in real time.
- **`0:09 – 0:18`**: Scrolls through the `JUP` 24h Hourly Price & Volume Impulse SVG chart, binary-decoded Solana DEX pool vault reserves, Category Peer Multiples (`JUP`, `RAY`, `ORCA`), and volume-ranked Solana DEX pools.
- **`0:18 – 0:27`**: Runs `"Why did BONK move in the last 24h?"`, decomposing `BONK` vs. `SOL` benchmark beta, highlighting the exact UTC peak hourly volatility/volume impulse candle, and auditing recent pool whale swaps.
- **`0:27 – 0:36`**: Runs a client-side Ed25519 PDA Associated Token Account scan on a live Solana Mainnet treasury wallet, inspects live `simulateTransaction` logs (`Program MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr success`), and opens the zero-dependency Python `mcp_server.py` configuration drawer.
