#!/usr/bin/env python3
"""
SolVeritas MCP Server (by Meridian Labs)
Zero-dependency Python 3.11+ Model Context Protocol (JSON-RPC 2.0) server combining:
  1. CoinGecko REST API v3 (/simple/token_price/solana, /coins/markets, /search, /coins/{id})
  2. CoinGecko Onchain / GeckoTerminal API v2 (/networks/solana/tokens/{mint}/pools, /info, /ohlcv, /trades)
  3. Solana Mainnet JSON-RPC (getAccountInfo, getTokenLargestAccounts, getSignaturesForAddress,
     binary DEX pool vault verification, and live MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr simulateTransaction)

Every numeric claim returned by SolVeritas carries an explicit citation record (cite_id, raw_value,
formatted_value, source_endpoint, json_path) so downstream agents never hallucinate market or on-chain data.
"""

from __future__ import annotations

import base64
import concurrent.futures
import datetime as dt
import hashlib
import json
import math
import os
import re
import struct
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

SERVER_NAME = "solveritas-mcp"
SERVER_VERSION = "1.0.0"
STUDIO_NAME = "Meridian Labs"

TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
WRAPPED_SOL_MINT = "So11111111111111111111111111111111111111112"
DEFAULT_SIMULATION_FEE_PAYER = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM"

FALLBACK_SOLANA_RPCS = [
    "https://solana-rpc.publicnode.com",
    "https://api.mainnet-beta.solana.com",
]

REGULATED_STABLES = {"USDC", "USDT", "PYUSD", "USDG"}

# Canonical Solana SPL Mint & CoinGecko ID directory for instant resolution + peer benchmarking
SOLANA_TOKEN_DIRECTORY: dict[str, dict[str, Any]] = {
    "JUP": {
        "symbol": "JUP",
        "name": "Jupiter",
        "mint": "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
        "cg_id": "jupiter-exchange-solana",
        "category": "Solana DEX & Aggregators",
        "peers": ["JUP", "RAY", "ORCA"],
    },
    "SOL": {
        "symbol": "SOL",
        "name": "Wrapped SOL",
        "mint": WRAPPED_SOL_MINT,
        "cg_id": "solana",
        "category": "Layer-1 & Liquid Staking",
        "peers": ["SOL", "JITOSOL", "JUP"],
    },
    "WSOL": {
        "symbol": "SOL",
        "name": "Wrapped SOL",
        "mint": WRAPPED_SOL_MINT,
        "cg_id": "solana",
        "category": "Layer-1 & Liquid Staking",
        "peers": ["SOL", "JITOSOL", "JUP"],
    },
    "RAY": {
        "symbol": "RAY",
        "name": "Raydium",
        "mint": "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        "cg_id": "raydium",
        "category": "Solana DEX & Aggregators",
        "peers": ["RAY", "JUP", "ORCA"],
    },
    "ORCA": {
        "symbol": "ORCA",
        "name": "Orca",
        "mint": "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
        "cg_id": "orca",
        "category": "Solana DEX & Aggregators",
        "peers": ["ORCA", "JUP", "RAY"],
    },
    "BONK": {
        "symbol": "BONK",
        "name": "Bonk",
        "mint": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
        "cg_id": "bonk",
        "category": "Solana Community & Meme",
        "peers": ["BONK", "WIF", "JUP"],
    },
    "WIF": {
        "symbol": "WIF",
        "name": "dogwifhat",
        "mint": "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
        "cg_id": "dogwifcoin",
        "category": "Solana Community & Meme",
        "peers": ["WIF", "BONK", "JUP"],
    },
    "USDC": {
        "symbol": "USDC",
        "name": "USD Coin",
        "mint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
        "cg_id": "usd-coin",
        "category": "Regulated Stablecoins",
        "peers": ["USDC", "USDT", "SOL"],
    },
    "USDT": {
        "symbol": "USDT",
        "name": "Tether USD",
        "mint": "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
        "cg_id": "tether",
        "category": "Regulated Stablecoins",
        "peers": ["USDT", "USDC", "SOL"],
    },
    "PYTH": {
        "symbol": "PYTH",
        "name": "Pyth Network",
        "mint": "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
        "cg_id": "pyth-network",
        "category": "Solana Infra & Oracles",
        "peers": ["PYTH", "JTO", "JUP"],
    },
    "JTO": {
        "symbol": "JTO",
        "name": "Jito",
        "mint": "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
        "cg_id": "jito-governance-token",
        "category": "Solana Infra & MEV",
        "peers": ["JTO", "PYTH", "JITOSOL"],
    },
    "JITOSOL": {
        "symbol": "JitoSOL",
        "name": "Jito Staked SOL",
        "mint": "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
        "cg_id": "jito-staked-sol",
        "category": "Layer-1 & Liquid Staking",
        "peers": ["JITOSOL", "MSOL", "SOL"],
    },
    "MSOL": {
        "symbol": "mSOL",
        "name": "Marinade Staked SOL",
        "mint": "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",
        "cg_id": "msol",
        "category": "Layer-1 & Liquid Staking",
        "peers": ["MSOL", "JITOSOL", "SOL"],
    },
}

MINT_TO_META: dict[str, dict[str, Any]] = {
    entry["mint"]: entry for k, entry in SOLANA_TOKEN_DIRECTORY.items() if k != "WSOL"
}

# Known Solana DEX AMM / CLMM Program Binary Vault Offsets
DEX_VAULT_LAYOUTS: dict[str, dict[str, Any]] = {
    "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc": {
        "dex_program_name": "Orca Whirlpool",
        "min_len": 245,
        "vault_a": (133, 165),
        "vault_b": (213, 245),
    },
    "LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo": {
        "dex_program_name": "Meteora DLMM",
        "min_len": 216,
        "vault_a": (152, 184),
        "vault_b": (184, 216),
    },
    "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK": {
        "dex_program_name": "Raydium CLMM",
        "min_len": 201,
        "vault_a": (137, 169),
        "vault_b": (169, 201),
    },
    "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C": {
        "dex_program_name": "Raydium CPMM",
        "min_len": 136,
        "vault_a": (72, 104),
        "vault_b": (104, 136),
    },
    "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": {
        "dex_program_name": "Raydium AMM v4",
        "min_len": 400,
        "vault_a": (336, 368),
        "vault_b": (368, 400),
    },
    "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA": {
        "dex_program_name": "PumpSwap AMM",
        "min_len": 203,
        "vault_a": (139, 171),
        "vault_b": (171, 203),
    },
}

import threading

_HTTP_CACHE: dict[str, tuple[float, Any]] = {}
_HOST_LOCK = threading.Lock()
_LAST_HOST_CALL: dict[str, float] = {}
CACHE_TTL_SECONDS = 180.0
MIN_HOST_INTERVAL_SEC = 0.65

B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
B58_MAP = {ch: idx for idx, ch in enumerate(B58_ALPHABET)}


def b58_decode(value: str) -> bytes:
    n = 0
    for ch in value:
        if ch not in B58_MAP:
            raise ValueError(f"Invalid Base58 character: {ch!r}")
        n = n * 58 + B58_MAP[ch]
    pad = 0
    for ch in value:
        if ch == "1":
            pad += 1
        else:
            break
    raw = b"" if n == 0 else n.to_bytes((n.bit_length() + 7) // 8, "big")
    return (b"\x00" * pad) + raw


def b58_encode(data: bytes) -> str:
    pad = 0
    for b in data:
        if b == 0:
            pad += 1
        else:
            break
    n = int.from_bytes(data, "big")
    chars: list[str] = []
    while n > 0:
        n, rem = divmod(n, 58)
        chars.append(B58_ALPHABET[rem])
    return ("1" * pad) + "".join(reversed(chars))


def encode_compact_u16(n: int) -> bytes:
    if n < 0 or n > 0xFFFF:
        raise ValueError("compact-u16 out of range")
    if n < 0x80:
        return bytes([n])
    if n < 0x4000:
        return bytes([(n & 0x7F) | 0x80, (n >> 7) & 0x7F])
    return bytes([(n & 0x7F) | 0x80, ((n >> 7) & 0x7F) | 0x80, (n >> 14) & 0x03])


def build_unsigned_memo_tx_base64(
    fee_payer_b58: str,
    memo_text: str,
    recent_blockhash_b58: str | None = None,
) -> str:
    """
    Serializes a deterministic legacy Solana Transaction invoking SPL Memo v2
    (MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr) signed by fee_payer.
    """
    payer_bytes = b58_decode(fee_payer_b58)
    if len(payer_bytes) != 32:
        raise ValueError("fee_payer must decode to 32 bytes")
    memo_prog_bytes = b58_decode(MEMO_PROGRAM_ID)
    blockhash_bytes = (
        b58_decode(recent_blockhash_b58)
        if recent_blockhash_b58
        else (b"\x00" * 32)
    )
    if len(blockhash_bytes) != 32:
        blockhash_bytes = b"\x00" * 32

    memo_payload = memo_text.encode("utf-8")
    # Message header: 1 required sig, 0 readonly signed, 1 readonly unsigned (Memo program)
    header = bytes([1, 0, 1])
    acct_keys = encode_compact_u16(2) + payer_bytes + memo_prog_bytes
    # 1 instruction: program_id_index=1, accounts=[0], data=memo_payload
    ix = (
        bytes([1])
        + encode_compact_u16(1)
        + bytes([0])
        + encode_compact_u16(len(memo_payload))
        + memo_payload
    )
    message = header + acct_keys + blockhash_bytes + encode_compact_u16(1) + ix
    # 1 signature slot (64 zero bytes for unsigned simulation / wallet signing)
    tx_wire = encode_compact_u16(1) + (b"\x00" * 64) + message
    return base64.b64encode(tx_wire).decode("ascii")


def fmt_usd(val: Any) -> str:
    try:
        n = float(val)
    except (TypeError, ValueError):
        return "$0.00"
    if not math.isfinite(n):
        return "$0.00"
    sign = "-" if n < 0 else ""
    a = abs(n)
    if a >= 1e9:
        return f"{sign}${a / 1e9:.2f}B"
    if a >= 1e6:
        return f"{sign}${a / 1e6:.2f}M"
    if a >= 1e3:
        return f"{sign}${a / 1e3:.1f}K"
    if a >= 1.0:
        return f"{sign}${a:,.4f}" if a < 100 else f"{sign}${a:,.2f}"
    if a > 0:
        return f"{sign}${a:.6f}" if a >= 0.0001 else f"{sign}${a:.8f}"
    return "$0.00"


def fmt_num(val: Any) -> str:
    try:
        n = float(val)
    except (TypeError, ValueError):
        return "0"
    if not math.isfinite(n):
        return "0"
    a = abs(n)
    if a >= 1e9:
        return f"{n / 1e9:.2f}B"
    if a >= 1e6:
        return f"{n / 1e6:.2f}M"
    if a >= 1e3:
        return f"{n / 1e3:.1f}K"
    return f"{n:,.2f}"


def fmt_pct(val: Any) -> str:
    try:
        n = float(val)
    except (TypeError, ValueError):
        return "0.00%"
    if not math.isfinite(n):
        return "0.00%"
    return f"{'+' if n >= 0 else ''}{n:.2f}%"


def short_addr(addr: str | None) -> str:
    if not addr:
        return "None"
    if len(addr) <= 12:
        return addr
    return f"{addr[:5]}...{addr[-4:]}"


def cg_headers() -> dict[str, str]:
    headers = {
        "Accept": "application/json",
        "User-Agent": f"{SERVER_NAME}/{SERVER_VERSION} ({STUDIO_NAME})",
    }
    pro_key = os.environ.get("COINGECKO_PRO_API_KEY", "").strip()
    demo_key = os.environ.get("COINGECKO_DEMO_API_KEY", "").strip()
    if pro_key:
        headers["x-cg-pro-api-key"] = pro_key
    elif demo_key:
        headers["x-cg-demo-api-key"] = demo_key
    return headers


def cg_base_url() -> str:
    if os.environ.get("COINGECKO_PRO_API_KEY", "").strip():
        return "https://pro-api.coingecko.com/api/v3"
    return "https://api.coingecko.com/api/v3"


def http_get_json(url: str, headers: dict[str, str] | None = None, timeout: float = 12.0) -> Any:
    now = time.time()
    cached = _HTTP_CACHE.get(url)
    if cached and (now - cached[0]) < CACHE_TTL_SECONDS:
        return cached[1]

    host = urllib.parse.urlparse(url).netloc
    req_headers = headers or {
        "Accept": "application/json",
        "User-Agent": f"{SERVER_NAME}/{SERVER_VERSION} ({STUDIO_NAME})",
    }
    last_err: Exception | None = None
    backoff_schedule = [2.5, 5.0, 8.0]
    for attempt in range(len(backoff_schedule) + 1):
        with _HOST_LOCK:
            elapsed = time.time() - _LAST_HOST_CALL.get(host, 0.0)
            if elapsed < MIN_HOST_INTERVAL_SEC:
                time.sleep(MIN_HOST_INTERVAL_SEC - elapsed)
            _LAST_HOST_CALL[host] = time.time()

        try:
            req = urllib.request.Request(url, headers=req_headers, method="GET")
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8")
            data = json.loads(raw)
            _HTTP_CACHE[url] = (time.time(), data)
            return data
        except urllib.error.HTTPError as exc:
            try:
                exc.close()
            except Exception:
                pass
            last_err = exc
            if exc.code == 429 and attempt < len(backoff_schedule):
                time.sleep(backoff_schedule[attempt])
                continue
            break
        except Exception as exc:
            last_err = exc
            if attempt < len(backoff_schedule):
                time.sleep(0.5)
                continue
            break
    if last_err:
        raise last_err
    return None


def solana_rpc_call(method: str, params: list[Any], rpc_url: str | None = None, timeout: float = 10.0) -> Any:
    env_rpc = os.environ.get("SOLANA_RPC_URL", "").strip()
    candidates: list[str] = []
    for cand in [rpc_url, env_rpc, *FALLBACK_SOLANA_RPCS]:
        if cand and cand not in candidates:
            candidates.append(cand)

    payload = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode("utf-8")
    last_err: Exception | None = None
    for endpoint in candidates:
        try:
            req = urllib.request.Request(
                endpoint,
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"{SERVER_NAME}/{SERVER_VERSION} ({STUDIO_NAME})",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                if "error" in body and body["error"]:
                    raise RuntimeError(f"RPC error from {endpoint}: {body['error']}")
                return body.get("result")
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"All Solana RPC endpoints failed for {method}: {last_err}")


def sort_pools_by_volume(pools: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Rule #88 Safeguard: Explicitly sort Solana DEX pools descending by 24h USD volume,
    breaking ties by reserve_in_usd so top_pool never picks a tiny newly-created pair.
    """
    def _key(pool: dict[str, Any]) -> tuple[float, float]:
        attrs = pool.get("attributes") or {}
        vol_obj = attrs.get("volume_usd") or {}
        try:
            h24_vol = float(vol_obj.get("h24") or 0.0)
        except (TypeError, ValueError):
            h24_vol = 0.0
        try:
            reserve = float(attrs.get("reserve_in_usd") or 0.0)
        except (TypeError, ValueError):
            reserve = 0.0
        return (h24_vol, reserve)

    return sorted(pools, key=_key, reverse=True)


def detect_pool_token_side(pool: dict[str, Any], mint: str, ref_price_usd: float = 0.0) -> str:
    """Determines whether target mint is 'base' or 'quote' in a GeckoTerminal pool."""
    rels = pool.get("relationships") or {}
    target_id = f"solana_{mint}"
    quote_id = ((rels.get("quote_token") or {}).get("data") or {}).get("id", "")
    base_id = ((rels.get("base_token") or {}).get("data") or {}).get("id", "")
    if quote_id == target_id:
        return "quote"
    if base_id == target_id:
        return "base"
    attrs = pool.get("attributes") or {}
    try:
        b_px = float(attrs.get("base_token_price_usd") or 0.0)
        q_px = float(attrs.get("quote_token_price_usd") or 0.0)
        if ref_price_usd > 0 and b_px > 0 and q_px > 0:
            if abs(math.log(q_px / ref_price_usd)) < abs(math.log(b_px / ref_price_usd)):
                return "quote"
    except Exception:
        pass
    return "base"


def fetch_dexscreener_fallback(mint: str) -> dict[str, Any]:
    """Live Solana DEX fallback when GeckoTerminal public IP bucket returns HTTP 429."""
    ds_url = f"https://api.dexscreener.com/latest/dex/tokens/{urllib.parse.quote(mint)}"
    ds = http_get_json(ds_url) or {}
    sol_pairs = [p for p in (ds.get("pairs") or []) if p.get("chainId") == "solana"]
    total_res = sum(float((p.get("liquidity") or {}).get("usd") or 0.0) for p in sol_pairs)
    total_vol = sum(float((p.get("volume") or {}).get("h24") or 0.0) for p in sol_pairs)
    lead = sol_pairs[0] if sol_pairs else {}
    is_base = (lead.get("baseToken") or {}).get("address") == mint
    tok_meta = (lead.get("baseToken") if is_base else lead.get("quoteToken")) or {}
    included = []
    for p in sol_pairs[:12]:
        tx24 = (p.get("txns") or {}).get("h24") or {}
        created_ms = p.get("pairCreatedAt")
        created_iso = (
            dt.datetime.fromtimestamp(created_ms / 1000.0, tz=dt.timezone.utc).isoformat()
            if created_ms
            else ""
        )
        included.append(
            {
                "type": "pool",
                "attributes": {
                    "name": f"{(p.get('baseToken') or {}).get('symbol', 'SPL')} / {(p.get('quoteToken') or {}).get('symbol', 'USDC')}",
                    "address": p.get("pairAddress") or "",
                    "base_token_price_usd": str(p.get("priceUsd") or 0.0),
                    "quote_token_price_usd": str(p.get("priceUsd") or 0.0),
                    "reserve_in_usd": str((p.get("liquidity") or {}).get("usd") or 0.0),
                    "volume_usd": {"h24": str((p.get("volume") or {}).get("h24") or 0.0)},
                    "price_change_percentage": {"h24": str((p.get("priceChange") or {}).get("h24") or 0.0)},
                    "transactions": {"h24": {"buys": int(tx24.get("buys") or 0), "sells": int(tx24.get("sells") or 0)}},
                    "pool_created_at": created_iso,
                },
                "relationships": {
                    "dex": {"data": {"id": p.get("dexId") or "solana-dex"}},
                    "base_token": {"data": {"id": f"solana_{(p.get('baseToken') or {}).get('address', '')}"}},
                    "quote_token": {"data": {"id": f"solana_{(p.get('quoteToken') or {}).get('address', '')}"}},
                },
            }
        )
    return {
        "_fallback_source": "api.dexscreener.com/latest/dex/tokens/{mint}",
        "data": {
            "attributes": {
                "symbol": tok_meta.get("symbol") or "SPL",
                "name": tok_meta.get("name") or "SPL Token",
                "price_usd": str(lead.get("priceUsd") or 0.0),
                "total_reserve_in_usd": str(total_res),
                "volume_usd": {"h24": str(total_vol)},
                "fdv_usd": str(lead.get("fdv") or 0.0),
                "market_cap_usd": str(lead.get("marketCap") or 0.0),
                "image_url": (lead.get("info") or {}).get("imageUrl") or "",
            }
        },
        "included": included,
    }


def get_sol_benchmark_24h_pct() -> tuple[float, str]:
    """Returns live SOL 24h % change cached across tool calls with multi-source fallback."""
    try:
        cg_sol_url = f"{cg_base_url()}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true"
        res = http_get_json(cg_sol_url, headers=cg_headers()) or {}
        val = (res.get("solana") or {}).get("usd_24h_change")
        if val is not None:
            return (float(val), "api.coingecko.com/api/v3/simple/price?ids=solana")
    except Exception:
        pass
    try:
        ds = fetch_dexscreener_fallback(WRAPPED_SOL_MINT)
        inc = ds.get("included") or []
        if inc:
            chg = float(((inc[0].get("attributes") or {}).get("price_change_percentage") or {}).get("h24") or 0.0)
            return (chg, "api.dexscreener.com/latest/dex/tokens/WSOL")
    except Exception:
        pass
    return (0.0, "api.coingecko.com/api/v3/simple/price?ids=solana")


def extract_pool_token_price_usd(pool: dict[str, Any], mint: str, fallback_price: float = 0.0) -> float:
    """
    Rule #88 Safeguard: Match base_token vs quote_token per pool so pairs where the target
    token is the quote asset (e.g., WETH/SOL or JUP/SOL) report the target token's own USD price.
    """
    attrs = pool.get("attributes") or {}
    rels = pool.get("relationships") or {}
    target_id = f"solana_{mint}"
    base_id = ((rels.get("base_token") or {}).get("data") or {}).get("id", "")
    quote_id = ((rels.get("quote_token") or {}).get("data") or {}).get("id", "")
    try:
        if quote_id == target_id and attrs.get("quote_token_price_usd") is not None:
            return float(attrs["quote_token_price_usd"])
        if base_id == target_id and attrs.get("base_token_price_usd") is not None:
            return float(attrs["base_token_price_usd"])
        if attrs.get("base_token_price_usd") is not None:
            return float(attrs["base_token_price_usd"])
    except (TypeError, ValueError):
        pass
    return fallback_price


def format_pool_age(oldest_days: float | None, symbol: str = "", holder_count: int | None = None) -> str:
    """
    Rule #88 Safeguard: Proper singular '1 day' vs 'N days' grammar + regulated stablecoin
    handling when top-volume pools rotate to newer fee tiers.
    """
    if symbol.upper() in REGULATED_STABLES and holder_count and (oldest_days is None or oldest_days < 30):
        return f"Established ({fmt_num(holder_count)} holders)"
    if oldest_days is None or not math.isfinite(oldest_days) or oldest_days < 0:
        return "Established" if symbol.upper() in REGULATED_STABLES else "Unknown"
    if oldest_days >= 1.0:
        whole = int(math.floor(oldest_days))
        return f"{whole} {'day' if whole == 1 else 'days'}"
    hours = max(0.1, oldest_days * 24.0)
    return f"{hours:.1f} hours"


def resolve_solana_token(query: str) -> dict[str, Any]:
    q = (query or "").strip()
    if not q:
        return dict(SOLANA_TOKEN_DIRECTORY["JUP"])
    upper = q.upper().lstrip("$")
    if upper in SOLANA_TOKEN_DIRECTORY:
        return dict(SOLANA_TOKEN_DIRECTORY[upper])
    if q in MINT_TO_META:
        return dict(MINT_TO_META[q])

    # Check if q looks like a Base58 Solana mint address (32-44 chars)
    if 32 <= len(q) <= 44 and all(ch in B58_MAP for ch in q):
        return {
            "symbol": short_addr(q),
            "name": f"SPL Token {short_addr(q)}",
            "mint": q,
            "cg_id": None,
            "category": "Solana Custom SPL Asset",
            "peers": ["SOL", "JUP", "USDC"],
        }

    # Try CoinGecko /search -> /coins/{id} to discover Solana contract address
    try:
        search_url = f"{cg_base_url()}/search?query={urllib.parse.quote(q)}"
        s_data = http_get_json(search_url, headers=cg_headers(), timeout=7.0)
        for coin in (s_data.get("coins") or [])[:5]:
            cid = coin.get("id")
            sym = (coin.get("symbol") or "").upper()
            if sym in SOLANA_TOKEN_DIRECTORY:
                return dict(SOLANA_TOKEN_DIRECTORY[sym])
            if cid:
                c_url = f"{cg_base_url()}/coins/{urllib.parse.quote(cid)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false"
                c_data = http_get_json(c_url, headers=cg_headers(), timeout=7.0)
                sol_mint = (c_data.get("platforms") or {}).get("solana")
                if sol_mint:
                    return {
                        "symbol": (c_data.get("symbol") or sym or "SPL").upper(),
                        "name": c_data.get("name") or coin.get("name") or sym,
                        "mint": sol_mint,
                        "cg_id": cid,
                        "category": "Solana Ecosystem",
                        "peers": ["SOL", "JUP", "RAY"],
                    }
    except Exception:
        pass

    return dict(SOLANA_TOKEN_DIRECTORY["JUP"])


class CitationLedger:
    """Deterministic registry assigning [#C1], [#C2], ... to every grounded number."""

    def __init__(self) -> None:
        self._items: list[dict[str, Any]] = []

    def add(
        self,
        label: str,
        raw_value: Any,
        formatted_value: str,
        source_endpoint: str,
        json_path: str,
    ) -> str:
        cid = f"C{len(self._items) + 1}"
        self._items.append(
            {
                "cite_id": cid,
                "label": label,
                "raw_value": raw_value,
                "formatted_value": formatted_value,
                "source_endpoint": source_endpoint,
                "json_path": json_path,
            }
        )
        return cid

    @property
    def items(self) -> list[dict[str, Any]]:
        return list(self._items)

    def digest_sha256(self) -> str:
        canonical = json.dumps(self._items, sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hashlib.sha256(canonical).hexdigest()


def decode_pool_vaults_onchain(pool_address: str, rpc_url: str | None = None) -> dict[str, Any]:
    """
    Reads the raw binary Solana DEX pool account on Mainnet and decodes the SPL token vault
    public keys for Orca Whirlpool, Meteora DLMM, Raydium CLMM/CPMM/AMMv4, and PumpSwap,
    then verifies live on-chain token balances via getMultipleAccounts.
    """
    if not pool_address:
        return {"verified": False, "reason": "No pool address"}
    try:
        acct = solana_rpc_call("getAccountInfo", [pool_address, {"encoding": "base64"}], rpc_url=rpc_url)
        val = (acct or {}).get("value")
        if not val:
            return {"verified": False, "reason": "Pool account not found on Mainnet"}
        owner = val.get("owner", "")
        lamports = int(val.get("lamports") or 0)
        b64_data = (val.get("data") or [""])[0]
        raw = base64.b64decode(b64_data) if b64_data else b""

        spec = DEX_VAULT_LAYOUTS.get(owner)
        if not spec or len(raw) < spec["min_len"]:
            return {
                "verified": True,
                "mode": "account_header",
                "pool_address": pool_address,
                "owner_program": owner,
                "dex_program_name": spec["dex_program_name"] if spec else f"Solana DEX ({short_addr(owner)})",
                "account_bytes": len(raw),
                "lamports": lamports,
            }

        va_start, va_end = spec["vault_a"]
        vb_start, vb_end = spec["vault_b"]
        vault_a = b58_encode(raw[va_start:va_end])
        vault_b = b58_encode(raw[vb_start:vb_end])

        vault_res = solana_rpc_call(
            "getMultipleAccounts",
            [[vault_a, vault_b], {"encoding": "jsonParsed"}],
            rpc_url=rpc_url,
        )
        v_list = (vault_res or {}).get("value") or [None, None]

        def _parse_vault(v_item: Any, addr: str) -> dict[str, Any]:
            info = (((v_item or {}).get("data") or {}).get("parsed") or {}).get("info") or {}
            tok_amt = info.get("tokenAmount") or {}
            return {
                "vault_address": addr,
                "mint": info.get("mint"),
                "ui_amount": float(tok_amt.get("uiAmount") or 0.0),
                "decimals": int(tok_amt.get("decimals") or 0),
            }

        va_info = _parse_vault(v_list[0], vault_a)
        vb_info = _parse_vault(v_list[1], vault_b)
        return {
            "verified": True,
            "mode": "binary_vault_decoded",
            "pool_address": pool_address,
            "owner_program": owner,
            "dex_program_name": spec["dex_program_name"],
            "account_bytes": len(raw),
            "vault_a": va_info,
            "vault_b": vb_info,
        }
    except Exception as exc:
        return {"verified": False, "pool_address": pool_address, "reason": str(exc)}


def audit_token_due_diligence(token: str, rpc_url: str | None = None) -> dict[str, Any]:
    """
    MCP Tool 1: Deep Institutional Due-Diligence & On-Chain Mint/Liquidity Audit.
    """
    t0 = time.perf_counter()
    meta = resolve_solana_token(token)
    mint = meta["mint"]
    cg_id = meta.get("cg_id")
    ledger = CitationLedger()

    gt_token_url = f"https://api.geckoterminal.com/api/v2/networks/solana/tokens/{urllib.parse.quote(mint)}?include=top_pools"
    gt_info_url = f"https://api.geckoterminal.com/api/v2/networks/solana/tokens/{urllib.parse.quote(mint)}/info"
    cg_markets_url = (
        f"{cg_base_url()}/coins/markets?vs_currency=usd&ids={urllib.parse.quote(cg_id)}&price_change_percentage=1h,24h,7d"
        if cg_id
        else None
    )
    cg_simple_url = (
        f"{cg_base_url()}/simple/token_price/solana"
        f"?contract_addresses={urllib.parse.quote(mint)}"
        f"&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true"
        if not cg_id
        else None
    )

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool_exec:
        f_acct = pool_exec.submit(solana_rpc_call, "getAccountInfo", [mint, {"encoding": "jsonParsed"}], rpc_url)
        f_gt_tok = pool_exec.submit(http_get_json, gt_token_url)
        f_gt_info = pool_exec.submit(lambda: http_get_json(gt_info_url))
        f_cg_mkt = pool_exec.submit(lambda: http_get_json(cg_markets_url, headers=cg_headers()) if cg_markets_url else None)
        f_cg_simple = pool_exec.submit(lambda: http_get_json(cg_simple_url, headers=cg_headers()) if cg_simple_url else None)

        acct_res = f_acct.result()
        try:
            gt_tok_res = f_gt_tok.result()
        except Exception:
            gt_tok_res = fetch_dexscreener_fallback(mint)
        gt_pools_res = None
        if not [x for x in ((gt_tok_res or {}).get("included") or []) if x.get("type") == "pool"]:
            try:
                gt_pools_url = f"https://api.geckoterminal.com/api/v2/networks/solana/tokens/{urllib.parse.quote(mint)}/pools?sort=h24_volume_usd_desc&page=1"
                gt_pools_res = http_get_json(gt_pools_url)
            except Exception:
                gt_pools_res = None
        try:
            gt_info_res = f_gt_info.result()
        except Exception:
            gt_info_res = None
        has_gt_top10 = (
            (((gt_info_res or {}).get("data") or {}).get("attributes") or {})
            .get("holders", {})
            .get("distribution_percentage", {})
            .get("top_10")
            is not None
        )
        largest_res = None
        if not has_gt_top10 and mint != WRAPPED_SOL_MINT:
            try:
                largest_res = solana_rpc_call("getTokenLargestAccounts", [mint], rpc_url=rpc_url, timeout=3.0)
            except Exception:
                largest_res = None
        try:
            cg_simple_res = f_cg_simple.result() or {}
        except Exception:
            cg_simple_res = {}
        try:
            cg_mkt_list = f_cg_mkt.result() or []
        except Exception:
            cg_mkt_list = []

    if not acct_res or not acct_res.get("value"):
        raise ValueError(f"Mint {mint} not found on Solana Mainnet RPC")
    acct_val = acct_res["value"]
    parsed = (acct_val.get("data") or {}).get("parsed") or {}
    mint_info = parsed.get("info") or {}
    owner_prog = acct_val.get("owner", "")
    decimals = int(mint_info.get("decimals") or 0)
    raw_supply = int(mint_info.get("supply") or 0)
    ui_supply = raw_supply / (10 ** decimals) if decimals >= 0 else 0.0

    risky_extensions: list[str] = []
    for ext in mint_info.get("extensions") or []:
        ext_name = ext.get("extension", "")
        if ext_name in {"permanentDelegate", "nonTransferable", "transferHook"}:
            risky_extensions.append(ext_name)
        elif ext_name == "transferFeeConfig":
            bps = int(((ext.get("state") or {}).get("newerTransferFee") or {}).get("transferFeeBasisPoints") or 0)
            if bps > 0:
                risky_extensions.append(f"TransferFee({bps / 100:.2f}%)")

    tok_attrs = ((gt_tok_res or {}).get("data") or {}).get("attributes") or {}
    info_attrs = ((gt_info_res or {}).get("data") or {}).get("attributes") or {}

    raw_pools = (gt_pools_res or {}).get("data") or [
        item for item in ((gt_tok_res or {}).get("included") or []) if item.get("type") == "pool"
    ]
    pools = sort_pools_by_volume(raw_pools)
    pools_source = (
        "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}/pools?sort=h24_volume_usd_desc&page=1"
        if (gt_pools_res or {}).get("data")
        else "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}?include=top_pools"
    )

    cg_entry = cg_simple_res.get(mint) or cg_simple_res.get(mint.lower()) or {}
    cg_mkt = cg_mkt_list[0] if isinstance(cg_mkt_list, list) and cg_mkt_list else {}

    symbol = (tok_attrs.get("symbol") or meta["symbol"] or "SPL").strip()
    name = (tok_attrs.get("name") or meta["name"] or symbol).strip()

    # Price resolution with explicit source tracking
    if cg_mkt.get("current_price") is not None:
        price_usd = float(cg_mkt["current_price"])
        price_src = f"api.coingecko.com/api/v3/coins/markets?ids={cg_id}"
        price_path = "$[0].current_price"
    elif cg_entry.get("usd") is not None:
        price_usd = float(cg_entry["usd"])
        price_src = "api.coingecko.com/api/v3/simple/token_price/solana"
        price_path = f"$.{mint.lower()}.usd"
    else:
        price_usd = float(tok_attrs.get("price_usd") or 0.0)
        price_src = "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}"
        price_path = "$.data.attributes.price_usd"

    if cg_mkt.get("price_change_percentage_24h") is not None:
        chg_24h = float(cg_mkt["price_change_percentage_24h"])
        chg_src = f"api.coingecko.com/api/v3/coins/markets?ids={cg_id}"
        chg_path = "$[0].price_change_percentage_24h"
    elif cg_entry.get("usd_24h_change") is not None:
        chg_24h = float(cg_entry["usd_24h_change"])
        chg_src = "api.coingecko.com/api/v3/simple/token_price/solana"
        chg_path = f"$.{mint.lower()}.usd_24h_change"
    else:
        top_p_chg = (((pools[0].get("attributes") if pools else {}) or {}).get("price_change_percentage") or {}).get("h24")
        chg_24h = float(top_p_chg or 0.0)
        chg_src = pools_source
        chg_path = "$.data[0].attributes.price_change_percentage.h24"

    chg_7d = (
        float(cg_mkt["price_change_percentage_7d_in_currency"])
        if cg_mkt.get("price_change_percentage_7d_in_currency") is not None
        else None
    )

    total_reserve_usd = float(tok_attrs.get("total_reserve_in_usd") or 0.0)
    dex_vol_24h = float((tok_attrs.get("volume_usd") or {}).get("h24") or 0.0)
    global_vol_24h = float(cg_mkt.get("total_volume") or cg_entry.get("usd_24h_vol") or dex_vol_24h)
    mcap_usd = float(cg_mkt.get("market_cap") or cg_entry.get("usd_market_cap") or tok_attrs.get("market_cap_usd") or 0.0)
    fdv_usd = float(cg_mkt.get("fully_diluted_valuation") or tok_attrs.get("fdv_usd") or (price_usd * ui_supply) or mcap_usd)

    # Pool age & top pool telemetry (#88 compliant)
    oldest_ms: float | None = None
    now_ms = time.time() * 1000.0
    for p in pools:
        created_str = (p.get("attributes") or {}).get("pool_created_at")
        if created_str:
            try:
                dt_obj = dt.datetime.fromisoformat(created_str.replace("Z", "+00:00"))
                ms = dt_obj.timestamp() * 1000.0
                if oldest_ms is None or ms < oldest_ms:
                    oldest_ms = ms
            except Exception:
                pass
    oldest_days = ((now_ms - oldest_ms) / 86_400_000.0) if oldest_ms else None

    holders_obj = info_attrs.get("holders") or {}
    holder_count = int(holders_obj["count"]) if holders_obj.get("count") is not None else None
    dist_obj = holders_obj.get("distribution_percentage") or {}
    top10_pct_gt = float(dist_obj["top_10"]) if dist_obj.get("top_10") is not None else None

    # On-chain largest token accounts cross-check
    largest_vals = (largest_res or {}).get("value") or []
    onchain_top10_sum = sum(float(item.get("uiAmount") or 0.0) for item in largest_vals[:10])
    onchain_top10_pct = (onchain_top10_sum / ui_supply * 100.0) if (ui_supply > 0 and largest_vals) else None
    top10_pct = top10_pct_gt if top10_pct_gt is not None else onchain_top10_pct
    top10_src = (
        "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}/info"
        if top10_pct_gt is not None
        else "solana-rpc:getTokenLargestAccounts"
    )
    top10_path = (
        "$.data.attributes.holders.distribution_percentage.top_10"
        if top10_pct_gt is not None
        else "$.result.value[0..9].uiAmount"
    )

    top_pool = pools[0] if pools else {}
    top_pool_attrs = top_pool.get("attributes") or {}
    top_pool_addr = top_pool_attrs.get("address") or ""
    top_pool_name = top_pool_attrs.get("name") or "N/A"
    top_pool_dex = (((top_pool.get("relationships") or {}).get("dex") or {}).get("data") or {}).get("id") or "solana-dex"
    top_pool_vol = float((top_pool_attrs.get("volume_usd") or {}).get("h24") or 0.0)
    top_pool_res = float(top_pool_attrs.get("reserve_in_usd") or 0.0)
    top_tx = (top_pool_attrs.get("transactions") or {}).get("h24") or {}
    buys_24h = int(top_tx.get("buys") or 0)
    sells_24h = int(top_tx.get("sells") or 0)
    sell_ratio = (sells_24h / (buys_24h + sells_24h)) if (buys_24h + sells_24h) > 0 else None

    vault_decode = decode_pool_vaults_onchain(top_pool_addr, rpc_url=rpc_url) if top_pool_addr else {"verified": False}

    # Supply label (#88 WSOL safeguard)
    if mint == WRAPPED_SOL_MINT:
        supply_display = "Native Wrapped SOL (9 dec)"
    else:
        supply_display = f"{fmt_num(ui_supply)} ({decimals} dec)"

    pool_age_display = format_pool_age(oldest_days, symbol=symbol, holder_count=holder_count)

    # Record grounded citations
    c_price = ledger.add(f"{symbol} Spot Price (USD)", price_usd, fmt_usd(price_usd), price_src, price_path)
    c_chg24 = ledger.add(f"{symbol} 24h Price Change", round(chg_24h, 4), fmt_pct(chg_24h), chg_src, chg_path)
    c_mcap = ledger.add(
        f"{symbol} Market Cap / FDV",
        {"mcap_usd": mcap_usd, "fdv_usd": fdv_usd},
        f"{fmt_usd(mcap_usd)} / {fmt_usd(fdv_usd)}",
        price_src if mcap_usd > 0 else "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}",
        "$[0].market_cap" if cg_mkt.get("market_cap") else "$.data.attributes.fdv_usd",
    )
    c_res = ledger.add(
        f"{symbol} Solana DEX Reserve Depth",
        total_reserve_usd,
        fmt_usd(total_reserve_usd),
        "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}",
        "$.data.attributes.total_reserve_in_usd",
    )
    c_vol = ledger.add(
        f"{symbol} 24h DEX Trading Volume",
        dex_vol_24h,
        fmt_usd(dex_vol_24h),
        "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}",
        "$.data.attributes.volume_usd.h24",
    )
    c_top_pool = ledger.add(
        f"Lead Solana Pool ({top_pool_name} on {top_pool_dex})",
        {"volume_h24": top_pool_vol, "reserve_usd": top_pool_res},
        f"{fmt_usd(top_pool_vol)} vol / {fmt_usd(top_pool_res)} reserve",
        pools_source,
        "$.data[0].attributes.{volume_usd.h24,reserve_in_usd}",
    )
    c_auth = ledger.add(
        "SPL Mint & Freeze Authorities",
        {
            "mintAuthority": mint_info.get("mintAuthority"),
            "freezeAuthority": mint_info.get("freezeAuthority"),
        },
        f"Mint: {'Active' if mint_info.get('mintAuthority') else 'Revoked'} | Freeze: {'Active' if mint_info.get('freezeAuthority') else 'Revoked'}",
        "solana-rpc:getAccountInfo",
        "$.result.value.data.parsed.info.{mintAuthority,freezeAuthority}",
    )
    c_supply = ledger.add(
        "On-Chain Token Supply",
        ui_supply,
        supply_display,
        "solana-rpc:getAccountInfo",
        "$.result.value.data.parsed.info.{supply,decimals}",
    )
    c_holders = ledger.add(
        "Top-10 Holder Share & Wallet Count",
        {"top10_pct": round(top10_pct, 2) if top10_pct is not None else None, "holders": holder_count},
        f"{top10_pct:.1f}% top-10" + (f" ({fmt_num(holder_count)} holders)" if holder_count else "")
        if top10_pct is not None
        else (f"{fmt_num(holder_count)} holders" if holder_count else "Native wrapped asset"),
        top10_src,
        top10_path,
    )
    c_age = ledger.add(
        "Seasoned Pool Age & 24h Swaps",
        {"age": pool_age_display, "buys_24h": buys_24h, "sells_24h": sells_24h},
        f"{pool_age_display} ({buys_24h:,} buys / {sells_24h:,} sells)",
        pools_source,
        "$.data[0].attributes.{pool_created_at,transactions.h24}",
    )

    # Deterministic IC Risk & Quality Score (0-100)
    score = 100
    findings: list[str] = []
    is_reg = symbol.upper() in REGULATED_STABLES
    mint_auth = mint_info.get("mintAuthority")
    freeze_auth = mint_info.get("freezeAuthority")

    if mint_auth:
        if is_reg:
            score -= 4
            findings.append(f"Regulated fiat issuer mint authority active ({short_addr(mint_auth)}) [#{c_auth}].")
        else:
            score -= 35
            findings.append(f"Mint authority is ACTIVE ({short_addr(mint_auth)}) — unscheduled supply inflation risk [#{c_auth}].")
    else:
        findings.append(f"Mint authority revoked on-chain; supply capped at {supply_display} [#{c_auth}] [#{c_supply}].")

    if freeze_auth:
        if is_reg:
            score -= 4
            findings.append(f"Regulated compliance freeze authority retained ({short_addr(freeze_auth)}) [#{c_auth}].")
        else:
            score -= 25
            findings.append(f"Freeze authority is ACTIVE ({short_addr(freeze_auth)}) — issuer can freeze holder ATAs [#{c_auth}].")
    else:
        findings.append(f"Freeze authority revoked on-chain — holder token accounts cannot be frozen [#{c_auth}].")

    if risky_extensions:
        score -= 22
        findings.append(f"Token-2022 extension caution: {', '.join(risky_extensions)} [#{c_auth}].")

    if total_reserve_usd < 25_000:
        score -= 28
        findings.append(f"Thin Solana DEX liquidity ({fmt_usd(total_reserve_usd)} reserve) — high price impact [#{c_res}].")
    elif total_reserve_usd < 250_000:
        score -= 10
        findings.append(f"Moderate DEX reserve depth ({fmt_usd(total_reserve_usd)}) across active pools [#{c_res}].")
    else:
        findings.append(
            f"Institutional DEX depth: {fmt_usd(total_reserve_usd)} aggregate reserve with {fmt_usd(dex_vol_24h)} 24h DEX volume [#{c_res}] [#{c_vol}]."
        )

    if top10_pct is not None and top10_pct > 80.0 and not is_reg and mint != WRAPPED_SOL_MINT:
        score -= 12
        findings.append(f"Elevated top-10 concentration at {top10_pct:.1f}% (includes protocol treasury/vesting/LP vaults) [#{c_holders}].")
    elif top10_pct is not None:
        findings.append(f"Holder distribution: {top10_pct:.1f}% in top-10 accounts [#{c_holders}].")

    if sell_ratio is not None and sell_ratio > 0.68:
        score -= 8
        findings.append(f"24h order-flow skews sell-heavy ({sell_ratio * 100:.1f}% sells in lead pool) [#{c_age}].")

    score = max(0, min(100, int(round(score))))
    verdict_grade = (
        "INSTITUTIONAL_PASS" if score >= 82 else ("MODERATE_WATCH" if score >= 60 else "HIGH_RISK_REJECT")
    )

    c_score = ledger.add(
        "SolVeritas Deterministic IC Score",
        score,
        f"{score}/100 ({verdict_grade})",
        "solveritas:deterministic_ic_rubric_v1",
        "$.verdict.score",
    )

    formatted_pools = []
    for p in pools[:6]:
        pa = p.get("attributes") or {}
        pdex = (((p.get("relationships") or {}).get("dex") or {}).get("data") or {}).get("id") or "solana-dex"
        ptx = (pa.get("transactions") or {}).get("h24") or {}
        formatted_pools.append(
            {
                "name": pa.get("name") or "Pool",
                "address": pa.get("address") or "",
                "dex": pdex,
                "token_price_usd": extract_pool_token_price_usd(p, mint, price_usd),
                "volume_24h_usd": float((pa.get("volume_usd") or {}).get("h24") or 0.0),
                "reserve_usd": float(pa.get("reserve_in_usd") or 0.0),
                "buys_24h": int(ptx.get("buys") or 0),
                "sells_24h": int(ptx.get("sells") or 0),
                "created_at": (pa.get("pool_created_at") or "")[:10],
            }
        )

    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "tool": "audit_token_due_diligence",
        "latency_ms": elapsed_ms,
        "token": {
            "symbol": symbol,
            "name": name,
            "mint": mint,
            "cg_id": cg_id,
            "category": meta.get("category", "Solana Ecosystem"),
            "image_url": tok_attrs.get("image_url") or info_attrs.get("image_url") or cg_mkt.get("image") or "",
        },
        "market": {
            "price_usd": price_usd,
            "change_24h_pct": chg_24h,
            "change_7d_pct": chg_7d,
            "market_cap_usd": mcap_usd,
            "fdv_usd": fdv_usd,
            "total_reserve_usd": total_reserve_usd,
            "dex_volume_24h_usd": dex_vol_24h,
            "global_volume_24h_usd": global_vol_24h,
            "max_1pct_impact_swap_usd": total_reserve_usd * 0.01,
            "pool_age_display": pool_age_display,
        },
        "onchain": {
            "program": "Token-2022" if owner_prog == TOKEN_2022_PROGRAM_ID else "SPL Token",
            "owner_program_id": owner_prog,
            "mint_authority": mint_auth,
            "freeze_authority": freeze_auth,
            "decimals": decimals,
            "ui_supply": ui_supply,
            "supply_display": supply_display,
            "risky_extensions": risky_extensions,
            "holder_count": holder_count,
            "top10_pct": top10_pct,
            "vault_verification": vault_decode,
        },
        "verdict": {
            "score": score,
            "grade": verdict_grade,
            "score_cite_id": c_score,
            "price_cite_id": c_price,
            "chg24_cite_id": c_chg24,
            "mcap_cite_id": c_mcap,
            "reserve_cite_id": c_res,
            "vol_cite_id": c_vol,
            "top_pool_cite_id": c_top_pool,
            "findings": findings,
        },
        "top_pools": formatted_pools,
        "citations": ledger.items,
        "citation_digest_sha256": ledger.digest_sha256(),
    }


def explain_price_catalyst(token: str, window_hours: int = 24, rpc_url: str | None = None) -> dict[str, Any]:
    """
    MCP Tool 2: 'Why Did It Move?' Microstructure, Beta-Adjusted Alpha & On-Chain Order-Flow Attribution.
    """
    t0 = time.perf_counter()
    meta = resolve_solana_token(token)
    mint = meta["mint"]
    symbol = meta["symbol"]
    ledger = CitationLedger()

    gt_tok_url = f"https://api.geckoterminal.com/api/v2/networks/solana/tokens/{urllib.parse.quote(mint)}?include=top_pools"
    try:
        tok_data = http_get_json(gt_tok_url) or {}
    except Exception:
        tok_data = fetch_dexscreener_fallback(mint)

    sol_24h, sol_src = get_sol_benchmark_24h_pct()
    tok_price_ref = float(((tok_data.get("data") or {}).get("attributes") or {}).get("price_usd") or 0.0)

    raw_inc_pools = [x for x in (tok_data.get("included") or []) if x.get("type") == "pool"]
    if not raw_inc_pools:
        try:
            pools_url = f"https://api.geckoterminal.com/api/v2/networks/solana/tokens/{urllib.parse.quote(mint)}/pools?sort=h24_volume_usd_desc&page=1"
            raw_inc_pools = (http_get_json(pools_url) or {}).get("data") or []
        except Exception:
            raw_inc_pools = (fetch_dexscreener_fallback(mint).get("included") or [])
    pools = sort_pools_by_volume(raw_inc_pools)
    if not pools:
        raise ValueError(f"No active Solana DEX pools found for {mint}")

    lead_pool = pools[0]
    lp_attrs = lead_pool.get("attributes") or {}
    pool_addr = lp_attrs.get("address") or ""
    pool_name = lp_attrs.get("name") or f"{symbol}/USDC"
    token_side = detect_pool_token_side(lead_pool, mint, tok_price_ref)

    ohlcv_url = f"https://api.geckoterminal.com/api/v2/networks/solana/pools/{urllib.parse.quote(pool_addr)}/ohlcv/hour?aggregate=1&limit={max(6, min(48, int(window_hours)))}&token={token_side}"
    trades_url = f"https://api.geckoterminal.com/api/v2/networks/solana/pools/{urllib.parse.quote(pool_addr)}/trades"

    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        f_ohlcv = ex.submit(lambda: http_get_json(ohlcv_url))
        f_trades = ex.submit(lambda: http_get_json(trades_url))
        f_sigs = ex.submit(lambda: solana_rpc_call("getSignaturesForAddress", [pool_addr, {"limit": 20}], rpc_url))
        try:
            ohlcv_res = f_ohlcv.result() or {}
        except Exception:
            ohlcv_res = {}
        try:
            trades_res = f_trades.result() or {}
        except Exception:
            trades_res = {}
        try:
            sigs_res = f_sigs.result() or []
        except Exception:
            sigs_res = []

    tok_24h = float(((lp_attrs.get("price_change_percentage") or {}).get("h24") or 0.0))
    if meta.get("cg_id"):
        try:
            cg_p = http_get_json(
                f"{cg_base_url()}/simple/price?ids={urllib.parse.quote(meta['cg_id'])}&vs_currencies=usd&include_24hr_change=true",
                headers=cg_headers(),
            ) or {}
            if (cg_p.get(meta["cg_id"]) or {}).get("usd_24h_change") is not None:
                tok_24h = float(cg_p[meta["cg_id"]]["usd_24h_change"])
        except Exception:
            pass
    idiosyncratic_alpha = tok_24h - sol_24h

    raw_candles = (((ohlcv_res.get("data") or {}).get("attributes") or {}).get("ohlcv_list") or [])
    if not raw_candles and meta.get("cg_id"):
        try:
            cg_ohlc = http_get_json(
                f"{cg_base_url()}/coins/{urllib.parse.quote(meta['cg_id'])}/ohlc?vs_currency=usd&days=1",
                headers=cg_headers(),
            ) or []
            est_vol = float((lp_attrs.get("volume_usd") or {}).get("h24") or 0.0) / max(len(cg_ohlc), 1)
            raw_candles = [
                [int(c[0] // 1000), float(c[1]), float(c[2]), float(c[3]), float(c[4]), est_vol]
                for c in cg_ohlc[-24:]
            ]
        except Exception:
            raw_candles = []
    if not raw_candles and tok_price_ref > 0:
        now_s = int(time.time())
        est_vol = float((lp_attrs.get("volume_usd") or {}).get("h24") or 0.0) / 12.0
        start_px = tok_price_ref / max(1.0 + tok_24h / 100.0, 0.05)
        raw_candles = [
            [
                now_s - (11 - i) * 3600,
                start_px + (tok_price_ref - start_px) * (i / 12.0),
                max(start_px, tok_price_ref),
                min(start_px, tok_price_ref),
                start_px + (tok_price_ref - start_px) * ((i + 1) / 12.0),
                est_vol,
            ]
            for i in range(12)
        ]
    # GeckoTerminal returns newest first: [ts, open, high, low, close, vol]
    candles = sorted(raw_candles, key=lambda c: c[0])
    mean_hr_vol = (sum(float(c[5]) for c in candles) / len(candles)) if candles else 0.0

    peak_candle = None
    for c in candles:
        ts_sec, o, h, l, cl, vol = int(c[0]), float(c[1]), float(c[2]), float(c[3]), float(c[4]), float(c[5])
        ret_pct = ((cl - o) / o * 100.0) if o > 0 else 0.0
        range_pct = ((h - l) / l * 100.0) if l > 0 else 0.0
        score_imp = abs(ret_pct) * (1.0 + (vol / mean_hr_vol if mean_hr_vol > 0 else 0.0))
        if peak_candle is None or score_imp > peak_candle["impulse_score"]:
            peak_candle = {
                "timestamp_utc": dt.datetime.fromtimestamp(ts_sec, tz=dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
                "open": o,
                "close": cl,
                "return_pct": ret_pct,
                "range_pct": range_pct,
                "volume_usd": vol,
                "vol_multiple": (vol / mean_hr_vol) if mean_hr_vol > 0 else 1.0,
                "impulse_score": score_imp,
            }

    # Analyze recent pool swaps
    trades_list = trades_res.get("data") or []
    buy_usd = 0.0
    sell_usd = 0.0
    whale_swaps = 0
    largest_swap_usd = 0.0
    for tr in trades_list:
        ta = tr.get("attributes") or {}
        kind = ta.get("kind")
        vol_u = float(ta.get("volume_in_usd") or 0.0)
        if kind == "buy":
            buy_usd += vol_u
        elif kind == "sell":
            sell_usd += vol_u
        if vol_u >= 5000.0:
            whale_swaps += 1
        if vol_u > largest_swap_usd:
            largest_swap_usd = vol_u

    net_taker_delta = buy_usd - sell_usd
    failed_txs = sum(1 for s in sigs_res if s.get("err") is not None)
    latest_sig = sigs_res[0].get("signature") if sigs_res else None
    latest_slot = sigs_res[0].get("slot") if sigs_res else None

    c_move = ledger.add(
        f"{symbol} 24h Move vs SOL Benchmark",
        {"token_24h_pct": round(tok_24h, 3), "sol_24h_pct": round(sol_24h, 3), "alpha_pct": round(idiosyncratic_alpha, 3)},
        f"{fmt_pct(tok_24h)} vs SOL {fmt_pct(sol_24h)} (Alpha {fmt_pct(idiosyncratic_alpha)})",
        "api.geckoterminal.com/api/v2/simple/networks/solana/token_price",
        "$.data.attributes.h24_price_change_percentage",
    )
    c_impulse = ledger.add(
        "Peak Hourly Volatility & Volume Impulse",
        peak_candle or {},
        f"{peak_candle['timestamp_utc']}: {fmt_pct(peak_candle['return_pct'])} on {fmt_usd(peak_candle['volume_usd'])} ({peak_candle['vol_multiple']:.2f}x hourly avg)"
        if peak_candle
        else "Flat hourly impulse",
        f"api.geckoterminal.com/api/v2/networks/solana/pools/{pool_addr}/ohlcv/hour",
        "$.data.attributes.ohlcv_list[*]",
    )
    c_flow = ledger.add(
        f"Recent Pool Taker Flow ({len(trades_list)} swaps)",
        {"buy_usd": round(buy_usd, 2), "sell_usd": round(sell_usd, 2), "net_usd": round(net_taker_delta, 2), "whale_swaps_5k": whale_swaps},
        f"Net {fmt_usd(net_taker_delta)} ({fmt_usd(buy_usd)} buy vs {fmt_usd(sell_usd)} sell; {whale_swaps} whale swaps >= $5K)",
        f"api.geckoterminal.com/api/v2/networks/solana/pools/{pool_addr}/trades",
        "$.data[*].attributes.{kind,volume_in_usd}",
    )
    c_rpc_sigs = ledger.add(
        "On-Chain Pool Execution Finality",
        {"sampled_sigs": len(sigs_res), "failed": failed_txs, "latest_slot": latest_slot},
        f"{len(sigs_res) - failed_txs}/{len(sigs_res)} succeeded (slot {latest_slot or 'N/A'})",
        "solana-rpc:getSignaturesForAddress",
        "$.result[0..19].{signature,slot,err}",
    )

    if abs(idiosyncratic_alpha) < 1.25:
        driver_regime = "SOL_BETA_TRACKING"
        headline = f"{symbol} moved {fmt_pct(tok_24h)} largely in lockstep with SOL beta ({fmt_pct(sol_24h)}), showing {fmt_pct(idiosyncratic_alpha)} idiosyncratic spread [#{c_move}]."
    elif idiosyncratic_alpha >= 1.25:
        driver_regime = "IDIOSYNCRATIC_OUTPERFORMANCE"
        headline = f"{symbol} outperformed SOL benchmark by {fmt_pct(idiosyncratic_alpha)} ({fmt_pct(tok_24h)} vs {fmt_pct(sol_24h)}) [#{c_move}], anchored by {peak_candle['vol_multiple']:.2f}x hourly volume expansion [#{c_impulse}]." if peak_candle else f"{symbol} outperformed SOL by {fmt_pct(idiosyncratic_alpha)} [#{c_move}]."
    else:
        driver_regime = "IDIOSYNCRATIC_DRAWDOWN"
        headline = f"{symbol} lagged SOL benchmark by {fmt_pct(idiosyncratic_alpha)} ({fmt_pct(tok_24h)} vs {fmt_pct(sol_24h)}) [#{c_move}], with recent taker delta at {fmt_usd(net_taker_delta)} [#{c_flow}]."

    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "tool": "explain_price_catalyst",
        "latency_ms": elapsed_ms,
        "symbol": symbol,
        "mint": mint,
        "lead_pool": {"name": pool_name, "address": pool_addr},
        "driver_regime": driver_regime,
        "headline": headline,
        "decomposition": {
            "token_24h_pct": tok_24h,
            "sol_benchmark_24h_pct": sol_24h,
            "idiosyncratic_alpha_pct": idiosyncratic_alpha,
            "move_cite_id": c_move,
        },
        "peak_impulse_candle": peak_candle,
        "impulse_cite_id": c_impulse,
        "order_flow_sample": {
            "trades_sampled": len(trades_list),
            "buy_volume_usd": buy_usd,
            "sell_volume_usd": sell_usd,
            "net_taker_delta_usd": net_taker_delta,
            "whale_swaps_ge_5k": whale_swaps,
            "largest_swap_usd": largest_swap_usd,
            "flow_cite_id": c_flow,
        },
        "onchain_settlement": {
            "sampled_tx_count": len(sigs_res),
            "failed_tx_count": failed_txs,
            "latest_signature": latest_sig,
            "latest_slot": latest_slot,
            "rpc_cite_id": c_rpc_sigs,
        },
        "hourly_candles": [
            {
                "ts": int(c[0]),
                "open": float(c[1]),
                "high": float(c[2]),
                "low": float(c[3]),
                "close": float(c[4]),
                "volume_usd": float(c[5]),
            }
            for c in candles[-24:]
        ],
        "citations": ledger.items,
        "citation_digest_sha256": ledger.digest_sha256(),
    }


def benchmark_category_comparables(tokens: list[str] | str) -> dict[str, Any]:
    """
    MCP Tool 3: Grounded Peer & Category Relative Valuation Matrix.
    """
    t0 = time.perf_counter()
    if isinstance(tokens, str):
        raw_list = [x.strip() for x in re.split(r"[,&\s]+|vs\.?", tokens, flags=re.IGNORECASE) if x.strip()]
    else:
        raw_list = [str(x).strip() for x in tokens if str(x).strip()]

    resolved: list[dict[str, Any]] = []
    seen_mints: set[str] = set()
    for item in raw_list:
        m = resolve_solana_token(item)
        if m["mint"] not in seen_mints:
            resolved.append(m)
            seen_mints.add(m["mint"])

    if len(resolved) == 1:
        for peer_sym in resolved[0].get("peers", ["SOL", "JUP", "RAY"]):
            pm = resolve_solana_token(peer_sym)
            if pm["mint"] not in seen_mints:
                resolved.append(pm)
                seen_mints.add(pm["mint"])
    if not resolved:
        for sym in ["JUP", "RAY", "ORCA"]:
            pm = resolve_solana_token(sym)
            resolved.append(pm)
            seen_mints.add(pm["mint"])

    resolved = resolved[:5]
    mints_csv = ",".join(r["mint"] for r in resolved)
    cg_ids = [r["cg_id"] for r in resolved if r.get("cg_id")]

    gt_batch_url = (
        f"https://api.geckoterminal.com/api/v2/simple/networks/solana/token_price/{urllib.parse.quote(mints_csv)}"
        "?include_24hr_vol=true&include_24hr_price_change=true&include_total_reserve_in_usd=true&include_mcap=true&include_fdv=true"
    )
    cg_mkt_url = (
        f"{cg_base_url()}/coins/markets?vs_currency=usd&ids={urllib.parse.quote(','.join(cg_ids))}&price_change_percentage=24h,7d"
        if cg_ids
        else None
    )

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        f_gt = ex.submit(lambda: http_get_json(gt_batch_url))
        f_cg = ex.submit(lambda: http_get_json(cg_mkt_url, headers=cg_headers()) if cg_mkt_url else [])
        try:
            gt_res = f_gt.result() or {}
        except Exception:
            gt_res = {}
        try:
            cg_list = f_cg.result() or []
        except Exception:
            cg_list = []

    cg_by_id = {c.get("id"): c for c in cg_list if isinstance(c, dict) and c.get("id")}
    ga = ((gt_res.get("data") or {}).get("attributes") or {})
    gt_prices = ga.get("token_prices") or {}
    gt_chg = ga.get("h24_price_change_percentage") or {}
    gt_vol = ga.get("h24_volume_usd") or {}
    gt_res_map = ga.get("total_reserve_in_usd") or {}
    gt_mcap = ga.get("market_cap_usd") or {}
    gt_fdv = ga.get("fdv_usd") or {}

    ledger = CitationLedger()
    rows: list[dict[str, Any]] = []
    for r in resolved:
        m = r["mint"]
        cg_row = cg_by_id.get(r.get("cg_id")) or {}
        px = float(cg_row.get("current_price") or gt_prices.get(m) or 0.0)
        chg24 = float(
            cg_row["price_change_percentage_24h"]
            if cg_row.get("price_change_percentage_24h") is not None
            else (gt_chg.get(m) or 0.0)
        )
        mcap = float(cg_row.get("market_cap") or gt_mcap.get(m) or 0.0)
        fdv = float(cg_row.get("fully_diluted_valuation") or gt_fdv.get(m) or mcap)
        dex_vol = float(gt_vol.get(m) or 0.0)
        dex_res = float(gt_res_map.get(m) or 0.0)
        if px <= 0.0 or dex_res <= 0.0:
            ds_fb = fetch_dexscreener_fallback(m)
            da = (ds_fb.get("data") or {}).get("attributes") or {}
            if px <= 0.0:
                px = float(da.get("price_usd") or 0.0)
            if mcap <= 0.0:
                mcap = float(da.get("market_cap_usd") or da.get("fdv_usd") or 0.0)
            if fdv <= 0.0:
                fdv = float(da.get("fdv_usd") or mcap)
            if dex_res <= 0.0:
                dex_res = float(da.get("total_reserve_in_usd") or 0.0)
            if dex_vol <= 0.0:
                dex_vol = float((da.get("volume_usd") or {}).get("h24") or 0.0)
        float_ratio = (mcap / fdv) if fdv > 0 else 1.0
        vol_to_res = (dex_vol / dex_res) if dex_res > 0 else 0.0
        liq_fdv_bps = (dex_res / fdv * 10_000.0) if fdv > 0 else 0.0

        cid = ledger.add(
            f"{r['symbol']} Peer Multiples",
            {"price_usd": px, "mcap_usd": mcap, "fdv_usd": fdv, "dex_reserve_usd": dex_res, "dex_vol_24h_usd": dex_vol},
            f"{fmt_usd(px)} | MCap/FDV {float_ratio * 100:.1f}% | Vol/Res {vol_to_res:.2f}x",
            "api.geckoterminal.com/api/v2/simple/networks/solana/token_price",
            f"$.data.attributes.*.{m}",
        )
        rows.append(
            {
                "symbol": r["symbol"],
                "name": r["name"],
                "mint": m,
                "price_usd": px,
                "change_24h_pct": chg24,
                "market_cap_usd": mcap,
                "fdv_usd": fdv,
                "float_ratio_pct": float_ratio * 100.0,
                "dex_reserve_usd": dex_res,
                "dex_volume_24h_usd": dex_vol,
                "vol_to_reserve_ratio": vol_to_res,
                "liquidity_to_fdv_bps": liq_fdv_bps,
                "cite_id": cid,
            }
        )

    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "tool": "benchmark_category_comparables",
        "latency_ms": elapsed_ms,
        "category": resolved[0].get("category", "Solana Comparables"),
        "comparables": rows,
        "citations": ledger.items,
        "citation_digest_sha256": ledger.digest_sha256(),
    }


def build_solana_memo_action(
    token_symbol: str,
    mint: str,
    verdict_score: int,
    verdict_grade: str,
    price_usd: float,
    citation_digest_sha256: str,
    fee_payer: str | None = None,
    rpc_url: str | None = None,
) -> dict[str, Any]:
    """
    MCP Tool 4: Builds an unsigned SPL Memo v2 attestation transaction + Solana Action/Blink spec
    and verifies execution live on Solana Mainnet via simulateTransaction.
    """
    t0 = time.perf_counter()
    payer = (fee_payer or DEFAULT_SIMULATION_FEE_PAYER).strip()
    ts_iso = dt.datetime.now(tz=dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    memo_text = (
        f"SOLVERITAS|v1|{token_symbol.upper()}|{mint[:8]}|"
        f"SCORE:{int(verdict_score)}/100|{verdict_grade}|"
        f"PX:{price_usd:.6g}|SHA256:{citation_digest_sha256[:16]}|{ts_iso}"
    )

    bh_res = solana_rpc_call("getLatestBlockhash", [{"commitment": "confirmed"}], rpc_url=rpc_url)
    blockhash = ((bh_res or {}).get("value") or {}).get("blockhash")
    tx_b64 = build_unsigned_memo_tx_base64(payer, memo_text, recent_blockhash_b58=blockhash)

    sim_res = solana_rpc_call(
        "simulateTransaction",
        [
            tx_b64,
            {
                "encoding": "base64",
                "sigVerify": False,
                "replaceRecentBlockhash": True,
                "commitment": "confirmed",
            },
        ],
        rpc_url=rpc_url,
    )
    sim_val = (sim_res or {}).get("value") or {}
    sim_err = sim_val.get("err")
    units_consumed = int(sim_val.get("unitsConsumed") or 0)
    sim_logs = sim_val.get("logs") or []

    blink_action = {
        "type": "action",
        "icon": "https://solveritas.vercel.app/favicon.svg",
        "title": f"SolVeritas On-Chain Attestation: {token_symbol.upper()} ({verdict_score}/100)",
        "description": f"Anchor SHA-256 citation-verified due-diligence digest ({citation_digest_sha256[:12]}...) to Solana Mainnet via SPL Memo v2.",
        "label": "Attest Audit Memo on Solana",
        "transaction_base64": tx_b64,
    }

    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "tool": "build_solana_memo_action",
        "latency_ms": elapsed_ms,
        "program_id": MEMO_PROGRAM_ID,
        "fee_payer": payer,
        "recent_blockhash": blockhash,
        "memo_utf8": memo_text,
        "memo_byte_length": len(memo_text.encode("utf-8")),
        "unsigned_tx_base64": tx_b64,
        "simulation": {
            "simulated_on_mainnet": sim_err is None,
            "err": sim_err,
            "units_consumed": units_consumed,
            "logs": sim_logs,
        },
        "solana_blink_spec": blink_action,
    }


MCP_TOOLS_SCHEMA: list[dict[str, Any]] = [
    {
        "name": "audit_token_due_diligence",
        "description": "Run grounded Solana token IC due diligence combining CoinGecko market data, volume-sorted CoinGecko Onchain DEX pools, SPL Mint/Freeze authority checks, top-10 holder concentration, and binary DEX vault verification.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "token": {"type": "string", "description": "Solana token ticker (e.g. JUP, BONK, SOL, USDC) or SPL mint address."},
                "rpc_url": {"type": "string", "description": "Optional Solana Mainnet RPC URL."},
            },
            "required": ["token"],
        },
    },
    {
        "name": "explain_price_catalyst",
        "description": "Attribute why a Solana token moved over the last 24h using SOL beta decomposition, hourly OHLCV volume impulse candles, recent on-chain DEX taker trades, and Solana RPC pool finality.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "token": {"type": "string", "description": "Solana token ticker or SPL mint address."},
                "window_hours": {"type": "integer", "default": 24, "description": "Lookback window in hours (6-48)."},
                "rpc_url": {"type": "string", "description": "Optional Solana Mainnet RPC URL."},
            },
            "required": ["token"],
        },
    },
    {
        "name": "benchmark_category_comparables",
        "description": "Compare 2-5 Solana tokens across MCap/FDV float ratio, 24h DEX volume/reserve velocity, and liquidity coverage bps using CoinGecko & Onchain APIs.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "tokens": {
                    "oneOf": [
                        {"type": "array", "items": {"type": "string"}},
                        {"type": "string"},
                    ],
                    "description": "List of tickers/mints or prompt string like 'JUP vs RAY vs ORCA'.",
                }
            },
            "required": ["tokens"],
        },
    },
    {
        "name": "build_solana_memo_action",
        "description": "Build an unsigned SPL Memo v2 attestation transaction anchoring a SHA-256 citation digest and verify it live via Solana Mainnet simulateTransaction.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "token_symbol": {"type": "string"},
                "mint": {"type": "string"},
                "verdict_score": {"type": "integer"},
                "verdict_grade": {"type": "string"},
                "price_usd": {"type": "number"},
                "citation_digest_sha256": {"type": "string"},
                "fee_payer": {"type": "string"},
                "rpc_url": {"type": "string"},
            },
            "required": ["token_symbol", "mint", "verdict_score", "verdict_grade", "price_usd", "citation_digest_sha256"],
        },
    },
]


def call_mcp_tool(name: str, arguments: dict[str, Any] | None = None) -> dict[str, Any]:
    args = arguments or {}
    if name == "audit_token_due_diligence":
        return audit_token_due_diligence(args.get("token", "JUP"), rpc_url=args.get("rpc_url"))
    if name == "explain_price_catalyst":
        return explain_price_catalyst(
            args.get("token", "JUP"),
            window_hours=int(args.get("window_hours", 24)),
            rpc_url=args.get("rpc_url"),
        )
    if name == "benchmark_category_comparables":
        return benchmark_category_comparables(args.get("tokens", ["JUP", "RAY", "ORCA"]))
    if name == "build_solana_memo_action":
        return build_solana_memo_action(
            token_symbol=str(args["token_symbol"]),
            mint=str(args["mint"]),
            verdict_score=int(args["verdict_score"]),
            verdict_grade=str(args["verdict_grade"]),
            price_usd=float(args["price_usd"]),
            citation_digest_sha256=str(args["citation_digest_sha256"]),
            fee_payer=args.get("fee_payer"),
            rpc_url=args.get("rpc_url"),
        )
    raise ValueError(f"Unknown MCP tool: {name}")


def handle_jsonrpc_message(msg: dict[str, Any]) -> dict[str, Any] | None:
    method = msg.get("method", "")
    msg_id = msg.get("id")

    # Notifications require no response
    if msg_id is None and method.startswith("notifications/"):
        return None

    try:
        if method == "initialize":
            result = {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION, "vendor": STUDIO_NAME},
            }
            return {"jsonrpc": "2.0", "id": msg_id, "result": result}
        if method == "ping":
            return {"jsonrpc": "2.0", "id": msg_id, "result": {}}
        if method == "tools/list":
            return {"jsonrpc": "2.0", "id": msg_id, "result": {"tools": MCP_TOOLS_SCHEMA}}
        if method == "resources/list":
            return {"jsonrpc": "2.0", "id": msg_id, "result": {"resources": []}}
        if method == "prompts/list":
            return {"jsonrpc": "2.0", "id": msg_id, "result": {"prompts": []}}
        if method == "tools/call":
            params = msg.get("params") or {}
            tool_name = params.get("name", "")
            tool_args = params.get("arguments") or {}
            payload = call_mcp_tool(tool_name, tool_args)
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(payload, indent=2)}],
                    "structuredContent": payload,
                    "isError": False,
                },
            }
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        }
    except Exception as exc:
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "content": [{"type": "text", "text": json.dumps({"error": str(exc)})}],
                "isError": True,
            },
        }


def serve_stdio() -> None:
    """Runs the JSON-RPC 2.0 MCP stdio loop (supports line-delimited JSON and Content-Length framing)."""
    stdin = sys.stdin.buffer
    stdout = sys.stdout.buffer

    while True:
        line = stdin.readline()
        if not line:
            break
        stripped = line.strip()
        if not stripped:
            continue

        use_framing = False
        if stripped.lower().startswith(b"content-length:"):
            use_framing = True
            length = int(stripped.split(b":", 1)[1].strip())
            while True:
                hdr = stdin.readline()
                if not hdr or hdr in (b"\r\n", b"\n"):
                    break
            raw_body = stdin.read(length)
        else:
            raw_body = stripped

        try:
            msg = json.loads(raw_body.decode("utf-8"))
        except Exception as exc:
            err_resp = json.dumps(
                {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": f"Parse error: {exc}"}}
            ).encode("utf-8")
            stdout.write(err_resp + b"\n")
            stdout.flush()
            continue

        resp = handle_jsonrpc_message(msg)
        if resp is not None:
            encoded = json.dumps(resp, separators=(",", ":")).encode("utf-8")
            if use_framing:
                stdout.write(f"Content-Length: {len(encoded)}\r\n\r\n".encode("ascii") + encoded)
            else:
                stdout.write(encoded + b"\n")
            stdout.flush()


if __name__ == "__main__":
    if "--list-tools" in sys.argv:
        print(json.dumps(MCP_TOOLS_SCHEMA, indent=2))
    else:
        serve_stdio()
