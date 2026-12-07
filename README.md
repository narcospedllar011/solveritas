# SolVeritas — Grounded Citation-Verified Solana Due-Diligence & Catalyst Agent

[![Data powered by CoinGecko API](https://img.shields.io/badge/Data%20powered%20by-CoinGecko%20API-8DC63F?style=for-the-badge)](https://www.coingecko.com/en/api)
[![Solana Mainnet RPC](https://img.shields.io/badge/Solana-Mainnet%20RPC%20%2B%20SPL%20Memo%20v2-14F195?style=for-the-badge)](https://solana.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-black?style=for-the-badge)](./LICENSE)

**Built by Meridian Labs for Superteam × CoinGecko Long Tail (Track 4A: AI Agents — December 2026)**

**SolVeritas** is a dual-runtime autonomous Solana research, anomaly-attribution, and on-chain attestation agent built to eliminate hallucinated numbers in crypto analysis. Every figure emitted in a SolVeritas Investment Committee (IC) dossier or *"Why did it move?"* report carries a clickable `[#C1..#CN]` proof chip bound to its live HTTP endpoint, JSONPath, and SHA-256 citation digest—verified on Solana Mainnet via an SPL Memo v2 transaction simulation before broadcast.

---

## Dual-Runtime Architecture

1. **Zero-Dependency Python 3.11+ MCP Server & CLI Agent (`mcp_server.py` + `agent_cli.py`)**
   - Speaks standard **Model Context Protocol (JSON-RPC 2.0 over stdio)** with both `Content-Length` framing and line-delimited JSON, ready for Claude Desktop, Cursor, Windsurf, or custom orchestrators with zero `pip install` dependencies.
   - Exposes 4 callable MCP tools:
     - `audit_token_due_diligence`: SPL Mint/Token-2022 authority inspection, top-10 holder concentration, volume-ranked DEX liquidity depth, binary pool vault decoding, and deterministic `0-100` IC scoring.
     - `explain_price_catalyst`: 24-hour *"Why did it move?"* decomposition into `SOL` market beta vs. idiosyncratic alpha, peak hourly OHLCV volatility/volume impulse candle detection, recent pool taker swap delta, and on-chain settlement finality.
     - `benchmark_category_comparables`: Multi-token peer valuation across `MCap / FDV` float ratio, `24h DEX Volume / Reserve` velocity, and liquidity coverage bps.
     - `build_solana_memo_action`: Serializes an unsigned legacy Solana transaction invoking `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr` with the SHA-256 citation digest and verifies execution live via Solana Mainnet `simulateTransaction`.
2. **Zero-Backend Interactive Browser Agent Workbench (`index.html`, `styles.css`, `tokens.css`, `base.css`, `app.js`)**
   - Executes a live 5-step tool plan directly in the browser with real-time per-tool latency telemetry, interactive `[#Ck]` JSONPath proof inspection, tokenized SVG hourly catalyst charts, client-side Ed25519 PDA wallet X-Ray, and 1-click Phantom/Solflare signing or Solana Blink JSON export.

---

## Screenshots

### 1. Grounded 5-Step IC Due-Diligence Memo (`JUP vs RAY`) & Live MCP Proof Inspector
![SolVeritas JUP vs RAY IC Due-Diligence Dossier](https://solveritas.vercel.app/screenshots/hero_ic_due_diligence.png)

### 2. "Why Did It Move?" 24h Hourly Catalyst & Taker Flow Attribution (`BONK`)
![SolVeritas BONK 24h Catalyst Attribution](https://solveritas.vercel.app/screenshots/bonk_catalyst_attribution.png)

### 3. Regulated Authority Audit (`USDC`), Wallet ATA X-Ray & Live Mainnet Memo Simulation
![SolVeritas USDC Audit, Wallet X-Ray and SPL Memo Simulation](https://solveritas.vercel.app/screenshots/usdc_wallet_and_memo_sim.png)

---

## How Coingecko API is used

SolVeritas combines **CoinGecko REST API v3** and **CoinGecko Onchain (GeckoTerminal API v2)** as its market and DEX microstructure backbone (working out-of-the-box on zero-key public endpoints and supporting optional `COINGECKO_DEMO_API_KEY` / `COINGECKO_PRO_API_KEY` headers in session memory or environment variables):

1. **Spot Valuation, Supply Float & Multi-Horizon Returns (`/api/v3/coins/markets` & `/api/v3/simple/token_price/solana`)**:
   - Retrieves USD spot prices, circulating market cap, fully diluted valuation (FDV), 24h/7d percentage price changes, and global 24h volume for primary targets and peer comparables.
   - Uses `/api/v3/search` and `/api/v3/coins/{id}` (`platforms.solana`) in `mcp_server.py` to resolve arbitrary ecosystem tickers to canonical Solana SPL mint addresses.
2. **Volume-Ranked Solana DEX Pool Depth (`/api/v2/networks/solana/tokens/{mint}/pools?sort=h24_volume_usd_desc&page=1`)**:
   - Explicitly sorts active Solana DEX venues descending by `volume_usd.h24` (tie-breaking on `reserve_in_usd`) and matches `base_token` vs. `quote_token` USD pricing per pool so quote-denominated pairs accurately report target token pricing and liquidity depth.
3. **Holder Distribution & Metadata (`/api/v2/networks/solana/tokens/{mint}/info`)**:
   - Pulls total Solana holder counts and top-10 holder concentration percentages to contextualize governance and treasury concentration alongside on-chain RPC checks.
4. **24h Hourly OHLCV & Taker Trade Tape (`/api/v2/networks/solana/pools/{pool}/ohlcv/hour` & `/trades`)**:
   - Powers `explain_price_catalyst` by identifying the exact UTC hourly candle with the highest volatility-times-volume impulse multiple and computing net buy vs. sell USD taker flow and whale swaps (`>= $5,000`).
5. **Batch Peer & Wallet Pricing (`/api/v2/simple/networks/solana/token_price/{mints}`)**:
   - Prices category peer matrices and scanned Solana wallet SPL holdings in a single batched request.

Market data powered by [CoinGecko API](https://www.coingecko.com/en/api).

---

## How Solana is used

SolVeritas performs live on-chain state verification, binary account decoding, deterministic PDA derivation, and transaction simulation directly against **Solana Mainnet JSON-RPC** (`https://solana-rpc.publicnode.com` with automatic RPC failover):

1. **SPL Token & Token-2022 Authority Inspection (`getAccountInfo` with `jsonParsed`)**:
   - Verifies the owning program (`Tokenkeg...` vs. `TokenzQd...`), checks whether `mintAuthority` and `freezeAuthority` are revoked or active, computes exact decimal-adjusted supply, and flags risky Token-2022 extensions (`permanentDelegate`, `transferHook`, `nonTransferable`, `transferFeeConfig`).
2. **On-Chain Top-Account Concentration (`getTokenLargestAccounts`)**:
   - Cross-verifies largest SPL token accounts on Mainnet when evaluating holder concentration.
3. **Binary DEX Pool Vault Reserve Verification (`getAccountInfo` base64 + `getMultipleAccounts`)**:
   - Decodes raw binary pool state accounts on Mainnet at exact byte offsets for **Orca Whirlpool**, **Meteora DLMM**, **Raydium CLMM**, **Raydium CPMM**, **Raydium AMM v4**, and **PumpSwap**, reading live SPL token vault reserves directly from chain.
4. **Pool Settlement Finality (`getSignaturesForAddress` & `getSlot`)**:
   - Audits the latest 20 on-chain pool transactions to measure landed vs. reverted swap execution rates and live Mainnet slot height.
5. **Client-Side Ed25519 Off-Curve ATA Derivation (`deriveAta`)**:
   - Derives Associated Token Account PDAs (`SHA-256` + modulo `2^255 - 19` Ed25519 curve check) directly in pure browser JS with zero external SDKs to scan any Solana wallet's holdings.
6. **Autonomous SPL Memo v2 Attestation & Live `simulateTransaction` (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`)**:
   - Serializes a binary legacy Solana transaction embedding `SOLVERITAS|v1|{SYMBOL}|{MINT}|SCORE:{N}/100|SHA256:{DIGEST}`, fetches `getLatestBlockhash`, verifies execution via live Mainnet `simulateTransaction` (`err: null`, real compute units consumed, and `Program MemoSq4g... success` logs), and supports 1-click Phantom/Solflare wallet signing or Solana Actions/Blink JSON export.

---

## Quick Start

### 1. Run the Interactive Web Console Locally
```bash
cp .env.example .env
python -m http.server 8090
# Open http://localhost:8090 in any browser (zero build step, zero API keys required)
```

### 2. Run the Autonomous CLI Agent
```bash
python agent_cli.py "Run IC due diligence on JUP vs RAY and explain 24h catalyst"
python agent_cli.py "Why did BONK move in the last 24h?" --json
```

### 3. Connect `mcp_server.py` to Claude Desktop / Cursor / MCP Clients
Add to `claude_desktop_config.json` or `.cursor/mcp.json`:
```json
{
  "mcpServers": {
    "solveritas": {
      "command": "python",
      "args": ["/absolute/path/to/mcp_server.py"],
      "env": {
        "SOLANA_RPC_URL": "https://solana-rpc.publicnode.com"
      }
    }
  }
}
```

### 4. Run the Automated Test Suite
```bash
python -m unittest discover -s tests -v
```

---

## License

MIT © 2026 Meridian Labs
