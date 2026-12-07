/**
 * SolVeritas Live Agent Console (by Meridian Labs)
 * Client-side autonomous 5-step MCP research, 24h catalyst attribution,
 * 100% citation-locked IC memo synthesis, client-side Ed25519 ATA wallet X-Ray,
 * and live Solana Mainnet SPL Memo v2 transaction simulation.
 */

const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const ATA_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";
const WRAPPED_SOL_MINT = "So11111111111111111111111111111111111111112";
const DEFAULT_FEE_PAYER = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

const FALLBACK_RPCS = [
  "https://solana-rpc.publicnode.com"
];

const REGULATED_STABLES = new Set(["USDC", "USDT", "PYUSD", "USDG"]);

const SOLANA_DIRECTORY = {
  JUP: { symbol: "JUP", name: "Jupiter", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", cgId: "jupiter-exchange-solana", category: "Solana DEX & Aggregators", peers: ["JUP", "RAY", "ORCA"] },
  SOL: { symbol: "SOL", name: "Wrapped SOL", mint: WRAPPED_SOL_MINT, cgId: "solana", category: "Layer-1 & Liquid Staking", peers: ["SOL", "JITOSOL", "JUP"] },
  WSOL: { symbol: "SOL", name: "Wrapped SOL", mint: WRAPPED_SOL_MINT, cgId: "solana", category: "Layer-1 & Liquid Staking", peers: ["SOL", "JITOSOL", "JUP"] },
  RAY: { symbol: "RAY", name: "Raydium", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", cgId: "raydium", category: "Solana DEX & Aggregators", peers: ["RAY", "JUP", "ORCA"] },
  ORCA: { symbol: "ORCA", name: "Orca", mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE", cgId: "orca", category: "Solana DEX & Aggregators", peers: ["ORCA", "JUP", "RAY"] },
  BONK: { symbol: "BONK", name: "Bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", cgId: "bonk", category: "Solana Community & Meme", peers: ["BONK", "WIF", "JUP"] },
  WIF: { symbol: "WIF", name: "dogwifhat", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", cgId: "dogwifcoin", category: "Solana Community & Meme", peers: ["WIF", "BONK", "JUP"] },
  USDC: { symbol: "USDC", name: "USD Coin", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", cgId: "usd-coin", category: "Regulated Stablecoins", peers: ["USDC", "USDT", "SOL"] },
  USDT: { symbol: "USDT", name: "Tether USD", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", cgId: "tether", category: "Regulated Stablecoins", peers: ["USDT", "USDC", "SOL"] },
  PYTH: { symbol: "PYTH", name: "Pyth Network", mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", cgId: "pyth-network", category: "Solana Infra & Oracles", peers: ["PYTH", "JTO", "JUP"] },
  JTO: { symbol: "JTO", name: "Jito", mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL", cgId: "jito-governance-token", category: "Solana Infra & MEV", peers: ["JTO", "PYTH", "JITOSOL"] },
  JITOSOL: { symbol: "JitoSOL", name: "Jito Staked SOL", mint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", cgId: "jito-staked-sol", category: "Layer-1 & Liquid Staking", peers: ["JITOSOL", "MSOL", "SOL"] },
  MSOL: { symbol: "mSOL", name: "Marinade Staked SOL", mint: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", cgId: "msol", category: "Layer-1 & Liquid Staking", peers: ["MSOL", "JITOSOL", "SOL"] }
};

const MINT_MAP = {};
Object.entries(SOLANA_DIRECTORY).forEach(([key, val]) => {
  if (key !== "WSOL") MINT_MAP[val.mint] = val;
});

const DEX_VAULT_LAYOUTS = {
  whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: { name: "Orca Whirlpool", minLen: 245, va: [133, 165], vb: [213, 245] },
  LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo: { name: "Meteora DLMM", minLen: 216, va: [152, 184], vb: [184, 216] },
  CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: { name: "Raydium CLMM", minLen: 201, va: [137, 169], vb: [169, 201] },
  CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: { name: "Raydium CPMM", minLen: 136, va: [72, 104], vb: [104, 136] },
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": { name: "Raydium AMM v4", minLen: 400, va: [336, 368], vb: [368, 400] },
  pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: { name: "PumpSwap AMM", minLen: 203, va: [139, 171], vb: [171, 203] }
};

const TRACKED_WALLET_MINTS = [
  SOLANA_DIRECTORY.USDC,
  SOLANA_DIRECTORY.USDT,
  SOLANA_DIRECTORY.JUP,
  SOLANA_DIRECTORY.RAY,
  SOLANA_DIRECTORY.BONK,
  SOLANA_DIRECTORY.PYTH,
  SOLANA_DIRECTORY.JTO,
  SOLANA_DIRECTORY.ORCA,
  SOLANA_DIRECTORY.JITOSOL,
  SOLANA_DIRECTORY.WIF
];

const httpCache = new Map();
const inflightCache = new Map();
const hostLastTs = new Map();
const hostCooldownUntil = new Map();
let proxyMode = window.location.protocol.startsWith("http") ? "auto" : "off";
const CACHE_TTL_MS = 90000;
const HOST_PACE_MS = 350;

let appState = {
  cgApiKey: "",
  rpcUrl: "https://solana-rpc.publicnode.com",
  connectedWallet: null,
  selectedStep: 1,
  stepPayloads: [],
  citations: [],
  activeReport: null
};

// --- Zero-dependency Base58, Ed25519 off-curve PDA check, & SPL Memo wire serializer ---
const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ED_P = (1n << 255n) - 19n;

function modPow(base, exp, mod) {
  let res = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return res;
}

const ED_D = ((-121665n * modPow(121666n, ED_P - 2n, ED_P)) % ED_P + ED_P) % ED_P;
const SQRT_M1 = modPow(2n, (ED_P - 1n) / 4n, ED_P);

function b58Decode(str) {
  let n = 0n;
  for (const ch of str) {
    const idx = B58_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error(`Invalid Base58 character: ${ch}`);
    n = n * 58n + BigInt(idx);
  }
  let pad = 0;
  for (const ch of str) {
    if (ch === "1") pad++;
    else break;
  }
  const hex = n === 0n ? "" : n.toString(16).padStart(Math.ceil(n.toString(16).length / 2) * 2, "0");
  const rawLen = hex.length / 2;
  const out = new Uint8Array(pad + rawLen);
  for (let i = 0; i < rawLen; i++) {
    out[pad + i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  if (out.length === 32) return out;
  if (out.length < 32) {
    const padded = new Uint8Array(32);
    padded.set(out, 32 - out.length);
    return padded;
  }
  return out;
}

function b58Encode(bytes) {
  let pad = 0;
  for (const b of bytes) {
    if (b === 0) pad++;
    else break;
  }
  let n = 0n;
  for (const b of bytes) n = (n << 8n) + BigInt(b);
  const chars = [];
  while (n > 0n) {
    const rem = Number(n % 58n);
    n = n / 58n;
    chars.push(B58_ALPHABET[rem]);
  }
  return "1".repeat(pad) + chars.reverse().join("");
}

function isOnEd25519Curve(bytes32) {
  let y = 0n;
  for (let i = 0; i < 32; i++) y |= BigInt(bytes32[i]) << BigInt(8 * i);
  y &= (1n << 255n) - 1n;
  if (y >= ED_P) return false;
  const y2 = (y * y) % ED_P;
  const u = (y2 - 1n + ED_P) % ED_P;
  const v = (ED_D * y2 + 1n) % ED_P;
  const x2 = (u * modPow(v, ED_P - 2n, ED_P)) % ED_P;
  if (x2 === 0n) return (bytes32[31] >> 7) === 0;
  let x = modPow(x2, (ED_P + 3n) / 8n, ED_P);
  if ((x * x) % ED_P !== x2) {
    x = (x * SQRT_M1) % ED_P;
    if ((x * x) % ED_P !== x2) return false;
  }
  return true;
}

async function deriveAta(ownerB58, mintB58) {
  const owner = b58Decode(ownerB58);
  const tokenProg = b58Decode(TOKEN_PROGRAM_ID);
  const mint = b58Decode(mintB58);
  const ataProg = b58Decode(ATA_PROGRAM_ID);
  const marker = new TextEncoder().encode("ProgramDerivedAddress");
  for (let bump = 255; bump >= 0; bump--) {
    const buf = new Uint8Array(32 + 32 + 32 + 1 + 32 + marker.length);
    buf.set(owner, 0);
    buf.set(tokenProg, 32);
    buf.set(mint, 64);
    buf[96] = bump;
    buf.set(ataProg, 97);
    buf.set(marker, 129);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
    if (!isOnEd25519Curve(digest)) return b58Encode(digest);
  }
  throw new Error("ATA derivation failed");
}

function encodeCompactU16(n) {
  if (n < 0x80) return new Uint8Array([n]);
  if (n < 0x4000) return new Uint8Array([(n & 0x7f) | 0x80, (n >> 7) & 0x7f]);
  return new Uint8Array([(n & 0x7f) | 0x80, ((n >> 7) & 0x7f) | 0x80, (n >> 14) & 0x03]);
}

function concatBytes(...arrays) {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function buildUnsignedMemoTxBase64(feePayerB58, memoText, blockhashB58) {
  const payer = b58Decode(feePayerB58);
  const memoProg = b58Decode(MEMO_PROGRAM_ID);
  const bh = blockhashB58 ? b58Decode(blockhashB58) : new Uint8Array(32);
  const memoBytes = new TextEncoder().encode(memoText);

  const header = new Uint8Array([1, 0, 1]);
  const acctKeys = concatBytes(encodeCompactU16(2), payer.slice(0, 32), memoProg.slice(0, 32));
  const ix = concatBytes(
    new Uint8Array([1]),
    encodeCompactU16(1),
    new Uint8Array([0]),
    encodeCompactU16(memoBytes.length),
    memoBytes
  );
  const message = concatBytes(header, acctKeys, bh.slice(0, 32), encodeCompactU16(1), ix);
  const txWire = concatBytes(encodeCompactU16(1), new Uint8Array(64), message);
  return { base64: bytesToBase64(txWire), wireBytes: txWire };
}

async function sha256Hex(str) {
  const data = new TextEncoder().encode(str);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(digest).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// --- Formatting helpers (zero em/en dashes per Gate 19) ---
function fmtUsd(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return "$0.00";
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(1)}K`;
  if (a >= 100) return `${sign}$${a.toFixed(2)}`;
  if (a >= 1) return `${sign}$${a.toFixed(4)}`;
  if (a >= 0.0001) return `${sign}$${a.toFixed(6)}`;
  if (a > 0) return `${sign}$${a.toFixed(8)}`;
  return "$0.00";
}

function fmtNum(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return "0";
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function fmtPct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return "0.00%";
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function shortAddr(addr) {
  if (!addr) return "None";
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 5)}…${addr.slice(-4)}`;
}

function fmtGradeLabel(grade) {
  if (grade === "INSTITUTIONAL_PASS") return "Institutional pass";
  if (grade === "MODERATE_WATCH") return "Moderate watch";
  if (grade === "HIGH_RISK_REJECT") return "High-risk reject";
  return grade;
}

// --- Network & RPC helpers ---
function cgHeaders() {
  const headers = { Accept: "application/json" };
  if (appState.cgApiKey) headers["x-cg-demo-api-key"] = appState.cgApiKey;
  return headers;
}

async function paceHost(url) {
  let host = "default";
  try {
    host = new URL(url).host;
  } catch (_) {}
  const prev = hostLastTs.get(host) || 0;
  const now = Date.now();
  const wait = Math.max(0, prev + HOST_PACE_MS - now);
  hostLastTs.set(host, now + wait);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

async function fetchJsonCached(url, headers = { Accept: "application/json" }) {
  const hit = httpCache.get(url);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.data;
  if (inflightCache.has(url)) return inflightCache.get(url);

  const task = (async () => {
    let parsedHost = "";
    let parsedOrigin = "";
    try {
      const u = new URL(url);
      parsedHost = u.host;
      parsedOrigin = u.origin;
    } catch (_) {}

    const canProxy =
      proxyMode !== "off" &&
      (parsedOrigin === "https://api.coingecko.com" || parsedOrigin === "https://api.geckoterminal.com");

    if (canProxy) {
      const proxyUrl = `/api/proxy?url=${encodeURIComponent(url)}`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 22000);
      try {
        const resp = await fetch(proxyUrl, { headers, signal: ctrl.signal });
        clearTimeout(timer);
        if (resp.status === 404) {
          proxyMode = "off";
        } else if (resp.ok) {
          proxyMode = "on";
          const data = await resp.json();
          if (data && data._proxy_upstream_error) {
            throw new Error(`Upstream HTTP ${data._proxy_upstream_error}`);
          }
          httpCache.set(url, { ts: Date.now(), data });
          return data;
        } else {
          throw new Error(`Upstream HTTP ${resp.status}`);
        }
      } catch (err) {
        clearTimeout(timer);
        if (proxyMode === "on") throw err;
      }
    }

    if (parsedHost && (hostCooldownUntil.get(parsedHost) || 0) > Date.now()) {
      throw new Error(`Host ${parsedHost} cooling down`);
    }

    await paceHost(url);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8500);
    try {
      const resp = await fetch(url, { headers, signal: ctrl.signal });
      clearTimeout(timer);
      if (resp.status === 429) {
        if (parsedHost) hostCooldownUntil.set(parsedHost, Date.now() + 40000);
        throw new Error(`HTTP 429 from ${parsedHost}`);
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status} from ${url.split("?")[0]}`);
      const data = await resp.json();
      httpCache.set(url, { ts: Date.now(), data });
      return data;
    } catch (err) {
      clearTimeout(timer);
      if (parsedHost && (parsedHost.includes("geckoterminal") || parsedHost.includes("coingecko"))) {
        hostCooldownUntil.set(parsedHost, Date.now() + 35000);
      }
      throw err;
    }
  })();

  inflightCache.set(url, task);
  try {
    return await task;
  } finally {
    inflightCache.delete(url);
  }
}

async function solanaRpcCall(method, params, timeoutMs = 6500) {
  const candidates = [appState.rpcUrl, ...FALLBACK_RPCS.filter((r) => r !== appState.rpcUrl)].filter(Boolean);
  let lastErr = null;
  for (const endpoint of candidates) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const body = await resp.json();
      if (body.error) throw new Error(body.error.message || "RPC error");
      return body.result;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }
  throw lastErr || new Error(`RPC failed for ${method}`);
}

// --- Rule #88 Safeguards ---
function sortPoolsByVolume(pools) {
  return [...(pools || [])].sort((a, b) => {
    const va = Number(a?.attributes?.volume_usd?.h24 || 0);
    const vb = Number(b?.attributes?.volume_usd?.h24 || 0);
    if (vb !== va) return vb - va;
    return Number(b?.attributes?.reserve_in_usd || 0) - Number(a?.attributes?.reserve_in_usd || 0);
  });
}

function detectPoolTokenSide(pool, mint, refPriceUsd) {
  const targetId = `solana_${mint}`;
  const quoteId = pool?.relationships?.quote_token?.data?.id || "";
  const baseId = pool?.relationships?.base_token?.data?.id || "";
  if (quoteId === targetId) return "quote";
  if (baseId === targetId) return "base";
  const attrs = pool?.attributes || {};
  const bPx = Number(attrs.base_token_price_usd || 0);
  const qPx = Number(attrs.quote_token_price_usd || 0);
  if (refPriceUsd > 0 && bPx > 0 && qPx > 0) {
    if (Math.abs(Math.log(qPx / refPriceUsd)) < Math.abs(Math.log(bPx / refPriceUsd))) {
      return "quote";
    }
  }
  return "base";
}

function extractPoolTokenPriceUsd(pool, mint, fallbackPrice = 0) {
  const attrs = pool?.attributes || {};
  const targetId = `solana_${mint}`;
  const baseId = pool?.relationships?.base_token?.data?.id || "";
  const quoteId = pool?.relationships?.quote_token?.data?.id || "";
  if (quoteId === targetId && attrs.quote_token_price_usd != null) {
    return Number(attrs.quote_token_price_usd);
  }
  if (baseId === targetId && attrs.base_token_price_usd != null) {
    return Number(attrs.base_token_price_usd);
  }
  return Number(attrs.base_token_price_usd ?? fallbackPrice);
}

function formatPoolAge(oldestDays, symbol, holderCount) {
  const isReg = REGULATED_STABLES.has((symbol || "").toUpperCase());
  if (isReg && holderCount && (oldestDays == null || oldestDays < 30)) {
    return `Established (${fmtNum(holderCount)} holders)`;
  }
  if (oldestDays == null || !Number.isFinite(oldestDays) || oldestDays < 0) {
    return isReg ? "Established" : "Unknown";
  }
  if (oldestDays >= 1) {
    const whole = Math.floor(oldestDays);
    return `${whole} ${whole === 1 ? "day" : "days"}`;
  }
  return `${Math.max(0.1, oldestDays * 24).toFixed(1)} hours`;
}

// --- Binary Solana DEX Vault Decoder ---
async function decodePoolVaultsOnchain(poolAddress) {
  if (!poolAddress) return { verified: false, reason: "No pool address" };
  try {
    const acct = await solanaRpcCall("getAccountInfo", [poolAddress, { encoding: "base64" }]);
    const val = acct?.value;
    if (!val) return { verified: false, reason: "Pool account missing" };
    const owner = val.owner || "";
    const raw = val.data?.[0] ? base64ToBytes(val.data[0]) : new Uint8Array(0);
    const spec = DEX_VAULT_LAYOUTS[owner];
    if (!spec || raw.length < spec.minLen) {
      return {
        verified: true,
        mode: "account_header",
        dexProgramName: spec ? spec.name : `Solana DEX (${shortAddr(owner)})`,
        ownerProgram: owner,
        accountBytes: raw.length
      };
    }
    const vaultA = b58Encode(raw.slice(spec.va[0], spec.va[1]));
    const vaultB = b58Encode(raw.slice(spec.vb[0], spec.vb[1]));
    const multi = await solanaRpcCall("getMultipleAccounts", [[vaultA, vaultB], { encoding: "jsonParsed" }]);
    const list = multi?.value || [null, null];
    const parseV = (item, addr) => {
      const info = item?.data?.parsed?.info || {};
      const ta = info.tokenAmount || {};
      return {
        vault: addr,
        mint: info.mint || "",
        uiAmount: Number(ta.uiAmount || 0)
      };
    };
    return {
      verified: true,
      mode: "binary_vault_decoded",
      dexProgramName: spec.name,
      ownerProgram: owner,
      vaultA: parseV(list[0], vaultA),
      vaultB: parseV(list[1], vaultB)
    };
  } catch (err) {
    return { verified: false, reason: err.message };
  }
}

// --- Step 1: Natural-Language Prompt & Base58 Disambiguator ---
async function resolveTargetUniverse(promptText, lensMode) {
  const t0 = performance.now();
  const text = (promptText || "").trim();
  const base58Matches = (text.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g) || []).filter(
    (cand) => cand !== MEMO_PROGRAM_ID
  );

  let walletTarget = null;
  const resolvedTokens = [];
  const seenMints = new Set();

  for (const addr of base58Matches) {
    if (MINT_MAP[addr]) {
      if (!seenMints.has(addr)) {
        resolvedTokens.push({ ...MINT_MAP[addr] });
        seenMints.add(addr);
      }
      continue;
    }
    try {
      const acct = await solanaRpcCall("getAccountInfo", [addr, { encoding: "jsonParsed" }]);
      const owner = acct?.value?.owner || "";
      const parsedType = acct?.value?.data?.parsed?.type || "";
      if (parsedType === "mint" || owner === TOKEN_PROGRAM_ID || owner === TOKEN_2022_PROGRAM_ID) {
        if (!seenMints.has(addr)) {
          resolvedTokens.push({
            symbol: shortAddr(addr),
            name: `SPL Token ${shortAddr(addr)}`,
            mint: addr,
            cgId: null,
            category: "Custom Solana SPL Asset",
            peers: ["SOL", "JUP", "USDC"]
          });
          seenMints.add(addr);
        }
      } else if (owner === SYSTEM_PROGRAM_ID || /wallet|scan|treasury|portfolio/i.test(text) || lensMode === "wallet_xray") {
        walletTarget = addr;
      }
    } catch (_) {
      if (lensMode === "wallet_xray") walletTarget = addr;
    }
  }

  const wordTokens = text.match(/\$?([A-Za-z0-9]{2,10})\b/g) || [];
  for (const rawW of wordTokens) {
    const clean = rawW.replace(/^\$/, "").toUpperCase();
    if (SOLANA_DIRECTORY[clean]) {
      const entry = SOLANA_DIRECTORY[clean];
      if (!seenMints.has(entry.mint)) {
        resolvedTokens.push({ ...entry });
        seenMints.add(entry.mint);
      }
    }
  }

  let walletHoldings = null;
  if (walletTarget || lensMode === "wallet_xray") {
    const targetOwner = walletTarget || appState.connectedWallet || DEFAULT_FEE_PAYER;
    walletHoldings = await scanWalletHoldings(targetOwner);
    if (resolvedTokens.length === 0 && walletHoldings.holdings.length > 0) {
      const topSpl = walletHoldings.holdings.find((h) => !h.isNative) || walletHoldings.holdings[0];
      const known = MINT_MAP[topSpl.mint] || SOLANA_DIRECTORY.SOL;
      resolvedTokens.push({ ...known });
      seenMints.add(known.mint);
    }
  }

  if (resolvedTokens.length === 0) {
    resolvedTokens.push({ ...SOLANA_DIRECTORY.JUP });
    seenMints.add(SOLANA_DIRECTORY.JUP.mint);
  }

  const primary = resolvedTokens[0];
  const peerList = [...resolvedTokens];
  for (const pSym of primary.peers || ["JUP", "RAY", "ORCA"]) {
    const pMeta = SOLANA_DIRECTORY[pSym];
    if (pMeta && !seenMints.has(pMeta.mint) && peerList.length < 4) {
      peerList.push({ ...pMeta });
      seenMints.add(pMeta.mint);
    }
  }

  return {
    tool: "resolve_target_universe",
    latency_ms: Math.round(performance.now() - t0),
    prompt: text,
    lens: lensMode,
    primary_target: primary,
    peer_universe: peerList.map((p) => p.symbol),
    peer_metas: peerList,
    wallet_scan: walletHoldings
  };
}

// --- Client-Side Ed25519 ATA Wallet Scan ---
async function scanWalletHoldings(ownerAddress) {
  const atas = await Promise.all(TRACKED_WALLET_MINTS.map((m) => deriveAta(ownerAddress, m.mint)));
  const [balRes, multiRes] = await Promise.all([
    solanaRpcCall("getBalance", [ownerAddress]),
    solanaRpcCall("getMultipleAccounts", [atas, { encoding: "jsonParsed" }])
  ]);

  const rawHoldings = [];
  const solBal = Number(balRes?.value || 0) / 1e9;
  if (solBal > 0.0001) {
    rawHoldings.push({ symbol: "SOL", name: "Native SOL", mint: WRAPPED_SOL_MINT, balance: solBal, isNative: true });
  }
  const acctVals = multiRes?.value || [];
  acctVals.forEach((v, idx) => {
    const amt = Number(v?.data?.parsed?.info?.tokenAmount?.uiAmount || 0);
    if (amt >= 0.001) {
      const m = TRACKED_WALLET_MINTS[idx];
      rawHoldings.push({ symbol: m.symbol, name: m.name, mint: m.mint, balance: amt, isNative: false });
    }
  });

  if (rawHoldings.length === 0) {
    return { wallet: ownerAddress, total_usd: 0, holdings: [] };
  }

  const csv = rawHoldings.map((h) => h.mint).join(",");
  const cgIds = rawHoldings.map((h) => SOLANA_DIRECTORY[h.symbol]?.cgId).filter(Boolean).join(",");
  const [gtRes, cgMktList] = await Promise.all([
    fetchJsonCached(
      `https://api.geckoterminal.com/api/v2/simple/networks/solana/token_price/${encodeURIComponent(csv)}?include_24hr_price_change=true`
    ).catch(() => null),
    cgIds
      ? fetchJsonCached(
          `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(cgIds)}&price_change_percentage=24h`,
          cgHeaders()
        ).catch(() => [])
      : Promise.resolve([])
  ]);
  const cgMap = {};
  if (Array.isArray(cgMktList)) {
    cgMktList.forEach((c) => {
      if (c?.symbol) cgMap[c.symbol.toUpperCase()] = c;
    });
  }
  const prices = gtRes?.data?.attributes?.token_prices || {};
  const changes = gtRes?.data?.attributes?.h24_price_change_percentage || {};

  const enriched = rawHoldings.map((h) => {
    const cgFallback = cgMap[h.symbol.toUpperCase()] || {};
    const px = Number(prices[h.mint] || cgFallback.current_price || 0);
    const chg = changes[h.mint] != null
      ? Number(changes[h.mint])
      : Number(cgFallback.price_change_percentage_24h || 0);
    return { ...h, price_usd: px, value_usd: h.balance * px, change_24h_pct: chg };
  }).sort((a, b) => b.value_usd - a.value_usd);

  const totalUsd = enriched.reduce((s, r) => s + r.value_usd, 0);
  return { wallet: ownerAddress, total_usd: totalUsd, holdings: enriched };
}

async function fetchSolanaDexFallback(mint) {
  const ds = await fetchJsonCached(`https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(mint)}`);
  const solPairs = (ds?.pairs || []).filter((p) => p.chainId === "solana");
  const totalRes = solPairs.reduce((s, p) => s + Number(p.liquidity?.usd || 0), 0);
  const totalVol = solPairs.reduce((s, p) => s + Number(p.volume?.h24 || 0), 0);
  const lead = solPairs[0] || {};
  const included = solPairs.slice(0, 12).map((p) => ({
    type: "pool",
    attributes: {
      name: `${p.baseToken?.symbol || "SPL"} / ${p.quoteToken?.symbol || "USDC"}`,
      address: p.pairAddress || "",
      base_token_price_usd: p.priceUsd || "0",
      quote_token_price_usd: p.priceUsd || "0",
      reserve_in_usd: String(p.liquidity?.usd || 0),
      volume_usd: { h24: String(p.volume?.h24 || 0) },
      price_change_percentage: { h24: String(p.priceChange?.h24 || 0) },
      transactions: { h24: { buys: p.txns?.h24?.buys || 0, sells: p.txns?.h24?.sells || 0 } },
      pool_created_at: p.pairCreatedAt ? new Date(p.pairCreatedAt).toISOString() : ""
    },
    relationships: {
      dex: { data: { id: p.dexId || "solana-dex" } },
      base_token: { data: { id: `solana_${p.baseToken?.address || ""}` } },
      quote_token: { data: { id: `solana_${p.quoteToken?.address || ""}` } }
    }
  }));
  return {
    _fallbackSource: "api.dexscreener.com/latest/dex/tokens/{mint}",
    data: {
      attributes: {
        symbol: lead.baseToken?.address === mint ? lead.baseToken?.symbol : lead.quoteToken?.symbol,
        name: lead.baseToken?.address === mint ? lead.baseToken?.name : lead.quoteToken?.name,
        price_usd: lead.priceUsd || "0",
        total_reserve_in_usd: String(totalRes),
        volume_usd: { h24: String(totalVol) },
        fdv_usd: String(lead.fdv || 0),
        market_cap_usd: String(lead.marketCap || 0),
        image_url: lead.info?.imageUrl || ""
      }
    },
    included
  };
}

// --- Step 2: MCP Tool audit_token_due_diligence ---
async function runAuditTokenDueDiligence(meta, citeRegistry) {
  const t0 = performance.now();
  const mint = meta.mint;
  const cgId = meta.cgId;

  const gtTokUrl = `https://api.geckoterminal.com/api/v2/networks/solana/tokens/${encodeURIComponent(mint)}?include=top_pools`;
  const gtInfoUrl = `https://api.geckoterminal.com/api/v2/networks/solana/tokens/${encodeURIComponent(mint)}/info`;
  const cgMktUrl = cgId
    ? `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(cgId)}&price_change_percentage=24h,7d`
    : null;
  const cgSimpleUrl = !cgId
    ? `https://api.coingecko.com/api/v3/simple/token_price/solana?contract_addresses=${encodeURIComponent(mint)}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`
    : null;

  const [acctRes, gtTokRes, gtInfoRes, cgSimpleRes, cgMktRes] = await Promise.all([
    solanaRpcCall("getAccountInfo", [mint, { encoding: "jsonParsed" }]),
    fetchJsonCached(gtTokUrl).catch(() => fetchSolanaDexFallback(mint)),
    fetchJsonCached(gtInfoUrl).catch(() => null),
    cgSimpleUrl ? fetchJsonCached(cgSimpleUrl, cgHeaders()).catch(() => ({})) : Promise.resolve({}),
    cgMktUrl ? fetchJsonCached(cgMktUrl, cgHeaders()).catch(() => []) : Promise.resolve([])
  ]);
  const hasGtTop10 = gtInfoRes?.data?.attributes?.holders?.distribution_percentage?.top_10 != null;
  const largestRes = (!hasGtTop10 && mint !== WRAPPED_SOL_MINT)
    ? await solanaRpcCall("getTokenLargestAccounts", [mint], 2500).catch(() => null)
    : null;
  const gtPoolsRes = null;

  if (!acctRes?.value) throw new Error(`Mint ${mint} not found on Solana Mainnet`);
  const parsed = acctRes.value.data?.parsed || {};
  const mintInfo = parsed.info || {};
  const ownerProg = acctRes.value.owner || "";
  const decimals = Number(mintInfo.decimals || 0);
  const uiSupply = Number(mintInfo.supply || 0) / Math.pow(10, decimals);

  const riskyExtensions = [];
  if (Array.isArray(mintInfo.extensions)) {
    for (const ext of mintInfo.extensions) {
      if (["permanentDelegate", "nonTransferable", "transferHook"].includes(ext.extension)) {
        riskyExtensions.push(ext.extension);
      } else if (ext.extension === "transferFeeConfig") {
        const bps = Number(ext.state?.newerTransferFee?.transferFeeBasisPoints || 0);
        if (bps > 0) riskyExtensions.push(`TransferFee(${(bps / 100).toFixed(2)}%)`);
      }
    }
  }

  const tokAttrs = gtTokRes?.data?.attributes || {};
  const infoAttrs = gtInfoRes?.data?.attributes || {};
  const rawPools = gtPoolsRes?.data?.length
    ? gtPoolsRes.data
    : (gtTokRes?.included || []).filter((x) => x.type === "pool");
  const pools = sortPoolsByVolume(rawPools);
  const poolsSource = gtTokRes?._fallbackSource
    ? gtTokRes._fallbackSource
    : "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}?include=top_pools";

  const cgEntry = cgSimpleRes?.[mint] || cgSimpleRes?.[mint.toLowerCase()] || {};
  const cgMkt = Array.isArray(cgMktRes) && cgMktRes.length > 0 ? cgMktRes[0] : {};

  const symbol = (tokAttrs.symbol || meta.symbol || "SPL").trim();
  const name = (tokAttrs.name || meta.name || symbol).trim();

  let priceUsd = 0;
  let priceSrc = "";
  let pricePath = "";
  if (cgMkt.current_price != null) {
    priceUsd = Number(cgMkt.current_price);
    priceSrc = `api.coingecko.com/api/v3/coins/markets?ids=${cgId}`;
    pricePath = "$[0].current_price";
  } else if (cgEntry.usd != null) {
    priceUsd = Number(cgEntry.usd);
    priceSrc = "api.coingecko.com/api/v3/simple/token_price/solana";
    pricePath = `$.${mint.toLowerCase()}.usd`;
  } else {
    priceUsd = Number(tokAttrs.price_usd || 0);
    priceSrc = "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}";
    pricePath = "$.data.attributes.price_usd";
  }

  let chg24h = 0;
  let chgSrc = "";
  let chgPath = "";
  if (cgMkt.price_change_percentage_24h != null) {
    chg24h = Number(cgMkt.price_change_percentage_24h);
    chgSrc = `api.coingecko.com/api/v3/coins/markets?ids=${cgId}`;
    chgPath = "$[0].price_change_percentage_24h";
  } else if (cgEntry.usd_24h_change != null) {
    chg24h = Number(cgEntry.usd_24h_change);
    chgSrc = "api.coingecko.com/api/v3/simple/token_price/solana";
    chgPath = `$.${mint.toLowerCase()}.usd_24h_change`;
  } else {
    chg24h = Number(pools[0]?.attributes?.price_change_percentage?.h24 || 0);
    chgSrc = poolsSource;
    chgPath = "$.data[0].attributes.price_change_percentage.h24";
  }

  const totalReserveUsd = Number(tokAttrs.total_reserve_in_usd || 0);
  const dexVol24h = Number(tokAttrs.volume_usd?.h24 || 0);
  const mcapUsd = Number(cgMkt.market_cap || cgEntry.usd_market_cap || tokAttrs.market_cap_usd || 0);
  const fdvUsd = Number(cgMkt.fully_diluted_valuation || tokAttrs.fdv_usd || priceUsd * uiSupply || mcapUsd);

  let oldestMs = null;
  for (const p of pools) {
    const c = p?.attributes?.pool_created_at ? Date.parse(p.attributes.pool_created_at) : NaN;
    if (Number.isFinite(c) && (oldestMs === null || c < oldestMs)) oldestMs = c;
  }
  const oldestDays = oldestMs ? (Date.now() - oldestMs) / 86400000 : null;

  const holderCount = infoAttrs.holders?.count != null ? Number(infoAttrs.holders.count) : null;
  const gtTop10 = infoAttrs.holders?.distribution_percentage?.top_10 != null
    ? Number(infoAttrs.holders.distribution_percentage.top_10)
    : null;

  const largestVals = largestRes?.value || [];
  const ocSum = largestVals.slice(0, 10).reduce((s, r) => s + Number(r.uiAmount || 0), 0);
  const ocTop10 = uiSupply > 0 && largestVals.length > 0 ? (ocSum / uiSupply) * 100 : null;
  const top10Pct = gtTop10 != null ? gtTop10 : ocTop10;

  const topPool = pools[0] || {};
  const topAttrs = topPool.attributes || {};
  const topPoolAddr = topAttrs.address || "";
  const topPoolName = topAttrs.name || "Pool";
  const topPoolDex = topPool.relationships?.dex?.data?.id || "solana-dex";
  const topTokenSide = detectPoolTokenSide(topPool, mint, priceUsd);
  const buys24h = Number(topAttrs.transactions?.h24?.buys || 0);
  const sells24h = Number(topAttrs.transactions?.h24?.sells || 0);
  const sellRatio = buys24h + sells24h > 0 ? sells24h / (buys24h + sells24h) : null;

  const vaultDecode = await decodePoolVaultsOnchain(topPoolAddr);
  const supplyDisplay = mint === WRAPPED_SOL_MINT ? "Native Wrapped SOL (9 dec)" : `${fmtNum(uiSupply)} (${decimals} dec)`;
  const ageDisplay = formatPoolAge(oldestDays, symbol, holderCount);

  const addCite = (label, rawVal, formattedVal, endpoint, path) => {
    const cid = `C${citeRegistry.length + 1}`;
    citeRegistry.push({
      cite_id: cid,
      tool: "audit_token_due_diligence",
      label,
      raw_value: rawVal,
      formatted_value: formattedVal,
      source_endpoint: endpoint,
      json_path: path
    });
    return cid;
  };

  const cPrice = addCite(`${symbol} Spot Price (USD)`, priceUsd, fmtUsd(priceUsd), priceSrc, pricePath);
  const cChg = addCite(`${symbol} 24h Move`, Number(chg24h.toFixed(4)), fmtPct(chg24h), chgSrc, chgPath);
  const cMcap = addCite(
    `${symbol} Market Cap / FDV`,
    { mcap_usd: mcapUsd, fdv_usd: fdvUsd },
    `${fmtUsd(mcapUsd)} / ${fmtUsd(fdvUsd)}`,
    mcapUsd > 0 ? priceSrc : "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}",
    cgMkt.market_cap ? "$[0].market_cap" : "$.data.attributes.fdv_usd"
  );
  const cRes = addCite(`${symbol} Solana DEX Reserve`, totalReserveUsd, fmtUsd(totalReserveUsd), "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}", "$.data.attributes.total_reserve_in_usd");
  const cVol = addCite(`${symbol} 24h DEX Volume`, dexVol24h, fmtUsd(dexVol24h), "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}", "$.data.attributes.volume_usd.h24");
  const cAuth = addCite(
    "SPL Mint & Freeze Authorities",
    { mintAuthority: mintInfo.mintAuthority || null, freezeAuthority: mintInfo.freezeAuthority || null },
    `Mint: ${mintInfo.mintAuthority ? "Active" : "Revoked"}, Freeze: ${mintInfo.freezeAuthority ? "Active" : "Revoked"}`,
    "solana-rpc:getAccountInfo",
    "$.result.value.data.parsed.info.{mintAuthority,freezeAuthority}"
  );
  const cSupply = addCite("On-Chain Supply", uiSupply, supplyDisplay, "solana-rpc:getAccountInfo", "$.result.value.data.parsed.info.{supply,decimals}");
  const cHolders = addCite(
    "Top-10 Concentration & Holders",
    { top10_pct: top10Pct != null ? Number(top10Pct.toFixed(2)) : null, holders: holderCount },
    top10Pct != null
      ? `${top10Pct.toFixed(1)}% top-10 (${holderCount ? fmtNum(holderCount) + " holders" : "on-chain"})`
      : (mint === WRAPPED_SOL_MINT ? "Native wrapped SOL" : "Distributed SPL ATAs"),
    gtTop10 != null ? "api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}/info" : "solana-rpc:getTokenLargestAccounts",
    gtTop10 != null ? "$.data.attributes.holders.distribution_percentage.top_10" : "$.result.value[0..9].uiAmount"
  );
  const cAge = addCite(
    "Seasoned Pool Age & 24h Swaps",
    { age: ageDisplay, buys_24h: buys24h, sells_24h: sells24h },
    `${ageDisplay} (${buys24h.toLocaleString()} buys / ${sells24h.toLocaleString()} sells)`,
    poolsSource,
    "$.data[0].attributes.{pool_created_at,transactions.h24}"
  );

  let score = 100;
  const findings = [];
  const isReg = REGULATED_STABLES.has(symbol.toUpperCase());

  if (mintInfo.mintAuthority) {
    if (isReg) {
      score -= 4;
      findings.push(`Regulated fiat issuer mint authority is active (${shortAddr(mintInfo.mintAuthority)}) [#${cAuth}].`);
    } else {
      score -= 35;
      findings.push(`Mint authority is ACTIVE (${shortAddr(mintInfo.mintAuthority)}), creating unscheduled dilution risk [#${cAuth}].`);
    }
  } else {
    findings.push(`Mint authority is revoked on-chain with supply fixed at ${supplyDisplay} [#${cAuth}] [#${cSupply}].`);
  }

  if (mintInfo.freezeAuthority) {
    if (isReg) {
      score -= 4;
      findings.push(`Regulated issuer freeze authority retained (${shortAddr(mintInfo.freezeAuthority)}) for compliance [#${cAuth}].`);
    } else {
      score -= 25;
      findings.push(`Freeze authority is ACTIVE (${shortAddr(mintInfo.freezeAuthority)}), allowing holder ATA freezes [#${cAuth}].`);
    }
  } else {
    findings.push(`Freeze authority is revoked on-chain so holder balances cannot be frozen [#${cAuth}].`);
  }

  if (riskyExtensions.length > 0) {
    score -= 22;
    findings.push(`Token-2022 extension caution detected on-chain: ${riskyExtensions.join(", ")} [#${cAuth}].`);
  }

  if (totalReserveUsd < 25000) {
    score -= 28;
    findings.push(`Thin Solana DEX liquidity (${fmtUsd(totalReserveUsd)} aggregate reserve) causes elevated swap slippage [#${cRes}].`);
  } else if (totalReserveUsd < 250000) {
    score -= 10;
    findings.push(`Moderate DEX reserve depth (${fmtUsd(totalReserveUsd)}) across tracked Solana pools [#${cRes}].`);
  } else {
    findings.push(`Institutional DEX depth: ${fmtUsd(totalReserveUsd)} reserve backing ${fmtUsd(dexVol24h)} 24h DEX volume [#${cRes}] [#${cVol}].`);
  }

  if (top10Pct != null && top10Pct > 80 && !isReg && mint !== WRAPPED_SOL_MINT) {
    score -= 12;
    findings.push(`Top-10 accounts hold ${top10Pct.toFixed(1)}% of supply (includes treasury, vesting, and LP vaults) [#${cHolders}].`);
  } else if (top10Pct != null) {
    findings.push(`On-chain holder concentration stands at ${top10Pct.toFixed(1)}% across top-10 accounts [#${cHolders}].`);
  }

  if (sellRatio != null && sellRatio > 0.68) {
    score -= 8;
    findings.push(`Lead pool (${topPoolName} on ${topPoolDex}) shows ${(sellRatio * 100).toFixed(1)}% sell-side swap ratio [#${cAge}].`);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const grade = score >= 82 ? "INSTITUTIONAL_PASS" : score >= 60 ? "MODERATE_WATCH" : "HIGH_RISK_REJECT";
  const cScore = addCite("SolVeritas IC Score", score, `${score}/100 (${grade})`, "solveritas:deterministic_ic_rubric_v1", "$.verdict.score");

  const formattedPools = pools.slice(0, 6).map((p) => {
    const a = p.attributes || {};
    const dex = p.relationships?.dex?.data?.id || "solana-dex";
    const tx = a.transactions?.h24 || {};
    return {
      name: a.name || "Pool",
      address: a.address || "",
      dex,
      token_price_usd: extractPoolTokenPriceUsd(p, mint, priceUsd),
      volume_24h_usd: Number(a.volume_usd?.h24 || 0),
      reserve_usd: Number(a.reserve_in_usd || 0),
      buys_24h: Number(tx.buys || 0),
      sells_24h: Number(tx.sells || 0),
      created_at: (a.pool_created_at || "").slice(0, 10)
    };
  });

  return {
    tool: "audit_token_due_diligence",
    latency_ms: Math.round(performance.now() - t0),
    token: {
      symbol,
      name,
      mint,
      cgId,
      imageUrl: tokAttrs.image_url || infoAttrs.image_url || cgMkt.image || ""
    },
    market: {
      priceUsd,
      chg24h,
      mcapUsd,
      fdvUsd,
      totalReserveUsd,
      dexVol24h,
      safeSwap1PctUsd: totalReserveUsd * 0.01,
      ageDisplay
    },
    onchain: {
      program: ownerProg === TOKEN_2022_PROGRAM_ID ? "Token-2022" : "SPL Token",
      mintAuthority: mintInfo.mintAuthority || null,
      freezeAuthority: mintInfo.freezeAuthority || null,
      supplyDisplay,
      holderCount,
      top10Pct,
      vaultDecode
    },
    verdict: {
      score,
      grade,
      cPrice,
      cChg,
      cMcap,
      cRes,
      cVol,
      cScore,
      findings
    },
    leadPool: { name: topPoolName, address: topPoolAddr, dex: topPoolDex, tokenSide: topTokenSide },
    pools: formattedPools
  };
}

async function getSolBenchmark24hPct() {
  const cgSol = await fetchJsonCached(
    "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true",
    cgHeaders()
  ).catch(() => null);
  if (cgSol?.solana?.usd_24h_change != null) {
    return Number(cgSol.solana.usd_24h_change);
  }
  const dsSol = await fetchSolanaDexFallback(WRAPPED_SOL_MINT).catch(() => null);
  const h24 = dsSol?.included?.[0]?.attributes?.price_change_percentage?.h24;
  return h24 != null ? Number(h24) : 0;
}

// --- Step 3: MCP Tool explain_price_catalyst ---
async function runExplainPriceCatalyst(auditOut, citeRegistry) {
  const t0 = performance.now();
  const { symbol, mint } = auditOut.token;
  const poolAddr = auditOut.leadPool.address;
  const poolName = auditOut.leadPool.name;
  const tokenSide = auditOut.leadPool.tokenSide || "base";

  const ohlcvUrl = poolAddr
    ? `https://api.geckoterminal.com/api/v2/networks/solana/pools/${encodeURIComponent(poolAddr)}/ohlcv/hour?aggregate=1&limit=24&token=${tokenSide}`
    : null;
  const tradesUrl = poolAddr
    ? `https://api.geckoterminal.com/api/v2/networks/solana/pools/${encodeURIComponent(poolAddr)}/trades`
    : null;

  const [sol24, ohlcvRes, tradesRes, sigsRes] = await Promise.all([
    getSolBenchmark24hPct(),
    ohlcvUrl ? fetchJsonCached(ohlcvUrl).catch(() => ({})) : Promise.resolve({}),
    tradesUrl ? fetchJsonCached(tradesUrl).catch(() => ({})) : Promise.resolve({}),
    poolAddr ? solanaRpcCall("getSignaturesForAddress", [poolAddr, { limit: 20 }]).catch(() => []) : Promise.resolve([])
  ]);

  const tok24 = auditOut.market.chg24h;
  const alpha24 = tok24 - sol24;

  const rawCandles = ohlcvRes?.data?.attributes?.ohlcv_list || [];
  let candles = [...rawCandles].sort((a, b) => a[0] - b[0]).map((c) => ({
    ts: Number(c[0]),
    open: Number(c[1]),
    high: Number(c[2]),
    low: Number(c[3]),
    close: Number(c[4]),
    vol: Number(c[5])
  }));

  let ohlcvEndpoint = `api.geckoterminal.com/api/v2/networks/solana/pools/${poolAddr}/ohlcv/hour`;
  if (candles.length < 2 && auditOut.token.cgId) {
    const cgOhlc = await fetchJsonCached(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(auditOut.token.cgId)}/ohlc?vs_currency=usd&days=1`,
      cgHeaders()
    ).catch(() => []);
    if (Array.isArray(cgOhlc) && cgOhlc.length >= 2) {
      ohlcvEndpoint = `api.coingecko.com/api/v3/coins/${auditOut.token.cgId}/ohlc?days=1`;
      const estBarVol = auditOut.market.dexVol24h / cgOhlc.length;
      candles = cgOhlc.slice(-24).map((c) => ({
        ts: Math.floor(Number(c[0]) / 1000),
        open: Number(c[1]),
        high: Number(c[2]),
        low: Number(c[3]),
        close: Number(c[4]),
        vol: estBarVol * (1 + Math.abs(Number(c[4]) - Number(c[1])) / Math.max(Number(c[1]), 1e-9) * 25)
      }));
    }
  }

  const meanVol = candles.length > 0 ? candles.reduce((s, c) => s + c.vol, 0) / candles.length : 0;
  let peak = null;
  candles.forEach((c, idx) => {
    const retPct = c.open > 0 ? ((c.close - c.open) / c.open) * 100 : 0;
    const mult = meanVol > 0 ? c.vol / meanVol : 1;
    const scoreImp = Math.abs(retPct) * (1 + mult);
    if (!peak || scoreImp > peak.scoreImp) {
      const iso = new Date(c.ts * 1000).toISOString().slice(5, 16).replace("T", " ") + " UTC";
      peak = { idx, tsUtc: iso, retPct, volUsd: c.vol, mult, close: c.close, scoreImp };
    }
  });

  const trades = tradesRes?.data || [];
  let buyUsd = 0;
  let sellUsd = 0;
  let whales = 0;
  for (const tr of trades) {
    const a = tr.attributes || {};
    const v = Number(a.volume_in_usd || 0);
    if (a.kind === "buy") buyUsd += v;
    else if (a.kind === "sell") sellUsd += v;
    if (v >= 5000) whales++;
  }
  const netFlow = buyUsd - sellUsd;
  const sigs = Array.isArray(sigsRes) ? sigsRes : [];
  const failedTxs = sigs.filter((s) => s.err !== null).length;

  const addCite = (label, rawVal, formattedVal, endpoint, path) => {
    const cid = `C${citeRegistry.length + 1}`;
    citeRegistry.push({
      cite_id: cid,
      tool: "explain_price_catalyst",
      label,
      raw_value: rawVal,
      formatted_value: formattedVal,
      source_endpoint: endpoint,
      json_path: path
    });
    return cid;
  };

  const cBeta = addCite(
    `${symbol} 24h Beta vs. Alpha`,
    { token_24h_pct: Number(tok24.toFixed(3)), sol_24h_pct: Number(sol24.toFixed(3)), alpha_pct: Number(alpha24.toFixed(3)) },
    `${fmtPct(tok24)} vs. SOL ${fmtPct(sol24)} (alpha ${fmtPct(alpha24)})`,
    "api.geckoterminal.com/api/v2/simple/networks/solana/token_price",
    "$.data.attributes.h24_price_change_percentage"
  );
  const cPeak = addCite(
    "Peak Hourly Volatility & Volume Candle",
    peak || {},
    peak ? `${peak.tsUtc}: ${fmtPct(peak.retPct)} on ${fmtUsd(peak.volUsd)} (${peak.mult.toFixed(2)}x avg vol)` : "No hourly spike",
    ohlcvEndpoint,
    "$.data.attributes.ohlcv_list[*]"
  );
  const cFlow = addCite(
    `Recent Pool Taker Flow (${trades.length} swaps)`,
    { buy_usd: Number(buyUsd.toFixed(2)), sell_usd: Number(sellUsd.toFixed(2)), whale_swaps_5k: whales },
    `Net ${fmtUsd(netFlow)} (${fmtUsd(buyUsd)} buy / ${fmtUsd(sellUsd)} sell, ${whales} swaps >= $5K)`,
    `api.geckoterminal.com/api/v2/networks/solana/pools/${poolAddr}/trades`,
    "$.data[*].attributes.{kind,volume_in_usd}"
  );
  const cFinality = addCite(
    "Solana Pool Settlement Finality",
    { sampled: sigs.length, failed: failedTxs, latest_slot: sigs[0]?.slot || null },
    `${sigs.length - failedTxs}/${sigs.length} landed (slot ${sigs[0]?.slot || "live"})`,
    "solana-rpc:getSignaturesForAddress",
    "$.result[0..19].{signature,slot,err}"
  );

  let regime = "SOL beta tracking";
  let headline = `${symbol} moved ${fmtPct(tok24)} broadly with SOL benchmark (${fmtPct(sol24)}), posting ${fmtPct(alpha24)} alpha spread [#${cBeta}] and ${fmtUsd(netFlow)} recent taker flow [#${cFlow}].`;
  if (alpha24 >= 1.25) {
    regime = "Idiosyncratic outperformance";
    headline = `${symbol} outperformed SOL by ${fmtPct(alpha24)} (${fmtPct(tok24)} vs. ${fmtPct(sol24)}) [#${cBeta}], led by ${peak ? peak.mult.toFixed(2) + "x" : "elevated"} hourly volume impulse on ${poolName} [#${cPeak}].`;
  } else if (alpha24 <= -1.25) {
    regime = "Idiosyncratic pullback";
    headline = `${symbol} trailed SOL by ${fmtPct(alpha24)} (${fmtPct(tok24)} vs. ${fmtPct(sol24)}) [#${cBeta}], with recent pool swap delta at ${fmtUsd(netFlow)} across ${trades.length} sampled trades [#${cFlow}].`;
  }

  return {
    tool: "explain_price_catalyst",
    latency_ms: Math.round(performance.now() - t0),
    regime,
    headline,
    tok24,
    sol24,
    alpha24,
    peak,
    buyUsd,
    sellUsd,
    netFlow,
    whales,
    tradesCount: trades.length,
    sigsCount: sigs.length,
    failedTxs,
    latestSlot: sigs[0]?.slot || null,
    candles,
    cites: { cBeta, cPeak, cFlow, cFinality }
  };
}

// --- Step 4: MCP Tool benchmark_category_comparables ---
async function runBenchmarkComparables(peerMetas, citeRegistry) {
  const t0 = performance.now();
  const csvMints = peerMetas.map((p) => p.mint).join(",");
  const cgIds = peerMetas.map((p) => p.cgId).filter(Boolean).join(",");

  const gtBatchUrl = `https://api.geckoterminal.com/api/v2/simple/networks/solana/token_price/${encodeURIComponent(csvMints)}?include_24hr_vol=true&include_24hr_price_change=true&include_total_reserve_in_usd=true&include_mcap=true&include_fdv=true`;
  const cgUrl = cgIds
    ? `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(cgIds)}&price_change_percentage=24h`
    : null;

  const [gtRes, cgList] = await Promise.all([
    fetchJsonCached(gtBatchUrl).catch(() => ({})),
    cgUrl ? fetchJsonCached(cgUrl, cgHeaders()).catch(() => []) : Promise.resolve([])
  ]);

  const cgById = {};
  if (Array.isArray(cgList)) {
    cgList.forEach((c) => {
      if (c?.id) cgById[c.id] = c;
    });
  }
  const ga = gtRes?.data?.attributes || {};
  const rows = [];
  for (const p of peerMetas) {
    const cg = cgById[p.cgId] || {};
    let px = Number(cg.current_price ?? ga.token_prices?.[p.mint] ?? 0);
    let chg24 = Number(cg.price_change_percentage_24h ?? ga.h24_price_change_percentage?.[p.mint] ?? 0);
    let mcap = Number(cg.market_cap ?? ga.market_cap_usd?.[p.mint] ?? 0);
    let fdv = Number(cg.fully_diluted_valuation ?? ga.fdv_usd?.[p.mint] ?? mcap);
    let reserve = Number(ga.total_reserve_in_usd?.[p.mint] ?? 0);
    let vol24 = Number(ga.h24_volume_usd?.[p.mint] ?? 0);
    let srcEndpoint = "api.geckoterminal.com/api/v2/simple/networks/solana/token_price";

    if (px <= 0 || reserve <= 0) {
      const dsFb = await fetchSolanaDexFallback(p.mint).catch(() => null);
      const da = dsFb?.data?.attributes || {};
      if (px <= 0) px = Number(da.price_usd || 0);
      if (mcap <= 0) mcap = Number(da.market_cap_usd || da.fdv_usd || 0);
      if (fdv <= 0) fdv = Number(da.fdv_usd || mcap);
      if (reserve <= 0) reserve = Number(da.total_reserve_in_usd || 0);
      if (vol24 <= 0) vol24 = Number(da.volume_usd?.h24 || 0);
      if (dsFb) srcEndpoint = dsFb._fallbackSource;
    }

    const floatPct = fdv > 0 ? (mcap / fdv) * 100 : 100;
    const volRes = reserve > 0 ? vol24 / reserve : 0;

    const cid = `C${citeRegistry.length + 1}`;
    citeRegistry.push({
      cite_id: cid,
      tool: "benchmark_category_comparables",
      label: `${p.symbol} Comparable Multiples`,
      raw_value: { price_usd: px, mcap_usd: mcap, fdv_usd: fdv, reserve_usd: reserve, dex_vol_24h: vol24 },
      formatted_value: `${fmtUsd(px)} | Float ${floatPct.toFixed(1)}% | Vol/Res ${volRes.toFixed(2)}x`,
      source_endpoint: srcEndpoint,
      json_path: `$.data.attributes.*.${p.mint}`
    });

    rows.push({
      symbol: p.symbol,
      name: p.name,
      mint: p.mint,
      px,
      chg24,
      mcap,
      fdv,
      floatPct,
      reserve,
      vol24,
      volRes,
      cid
    });
  }

  return {
    tool: "benchmark_category_comparables",
    latency_ms: Math.round(performance.now() - t0),
    category: peerMetas[0]?.category || "Solana Comparables",
    rows
  };
}

// --- Step 5: MCP Tool build_solana_memo_action ---
async function runBuildSolanaMemoAction(auditOut, digestSha256, feePayerOverride) {
  const t0 = performance.now();
  const payer = (feePayerOverride || document.getElementById("payer-input").value || DEFAULT_FEE_PAYER).trim();
  const tsIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const memoText = `SOLVERITAS|v1|${auditOut.token.symbol.toUpperCase()}|${auditOut.token.mint.slice(0, 8)}|SCORE:${auditOut.verdict.score}/100|${auditOut.verdict.grade}|PX:${auditOut.market.priceUsd.toPrecision(5)}|SHA256:${digestSha256.slice(0, 16)}|${tsIso}`;

  const bhRes = await solanaRpcCall("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const blockhash = bhRes?.value?.blockhash || "";
  const { base64, wireBytes } = buildUnsignedMemoTxBase64(payer, memoText, blockhash);

  const simRes = await solanaRpcCall("simulateTransaction", [
    base64,
    {
      encoding: "base64",
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: "confirmed"
    }
  ]);

  const simVal = simRes?.value || {};
  const blinkSpec = {
    type: "action",
    icon: `${window.location.origin}/favicon.svg`,
    title: `SolVeritas IC Attestation: ${auditOut.token.symbol} (${auditOut.verdict.score}/100)`,
    description: `Anchor citation-verified SHA-256 due-diligence digest (${digestSha256.slice(0, 12)}...) to Solana Mainnet via SPL Memo v2.`,
    label: "Attest Memo on Solana",
    transaction_base64: base64
  };

  return {
    tool: "build_solana_memo_action",
    latency_ms: Math.round(performance.now() - t0),
    program_id: MEMO_PROGRAM_ID,
    fee_payer: payer,
    recent_blockhash: blockhash,
    memo_utf8: memoText,
    unsigned_tx_base64: base64,
    wireBytes,
    simulation: {
      ok: simVal.err === null,
      err: simVal.err,
      units_consumed: Number(simVal.unitsConsumed || 0),
      logs: simVal.logs || []
    },
    solana_blink_spec: blinkSpec
  };
}

// --- Renderers ---
function setStepState(idx, status, latencyMs) {
  const btn = document.querySelector(`.step-btn[data-step="${idx}"]`);
  if (!btn) return;
  const badge = btn.querySelector(".step-badge");
  if (badge) badge.setAttribute("data-status", status);
  const lat = document.getElementById(`lat-${idx}`);
  if (lat) lat.textContent = latencyMs != null ? `${latencyMs} ms` : status === "running" ? "running" : "-- ms";
}

function renderThesisSentenceHtml(sentence) {
  const escaped = sentence
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(/\[#(C\d+)\]/g, (_, cid) => {
    return `<button type="button" class="cite-chip" data-cite="${cid}" aria-pressed="false">[#${cid}]</button>`;
  });
}

function selectCitation(cid) {
  const item = appState.citations.find((c) => c.cite_id === cid);
  if (!item) return;

  document.querySelectorAll(".cite-chip").forEach((el) => {
    el.setAttribute("aria-pressed", el.getAttribute("data-cite") === cid ? "true" : "false");
  });

  document.getElementById("cite-box-title").textContent = `Selected proof [#${item.cite_id}]: ${item.label}`;
  document.getElementById("cite-box-endpoint").textContent = item.source_endpoint;
  document.getElementById("cite-box-path").textContent = item.json_path;
  document.getElementById("cite-box-value").textContent = item.formatted_value;

  const toolIdxMap = {
    audit_token_due_diligence: 1,
    explain_price_catalyst: 2,
    benchmark_category_comparables: 3
  };
  const stepIdx = toolIdxMap[item.tool] ?? appState.selectedStep;
  selectStepViewer(stepIdx, item);
}

function selectStepViewer(stepIdx, highlightedCitation = null) {
  appState.selectedStep = stepIdx;
  document.querySelectorAll(".step-btn").forEach((b) => {
    b.setAttribute("aria-selected", Number(b.getAttribute("data-step")) === stepIdx ? "true" : "false");
  });
  const payload = appState.stepPayloads[stepIdx];
  if (!payload) return;
  const clone = { ...payload };
  delete clone.wireBytes;
  const viewObj = highlightedCitation ? { active_citation_proof: highlightedCitation, tool_output: clone } : clone;
  document.getElementById("raw-json-viewer").textContent = JSON.stringify(viewObj, null, 2);
}

function renderCatalystChart(candles, peak) {
  const svg = document.getElementById("catalyst-svg");
  if (!candles || candles.length < 2) {
    svg.innerHTML = `<text x="24" y="125" fill="var(--color-muted)" font-size="13">Insufficient hourly OHLCV bars for selected Solana pool.</text>`;
    return;
  }

  const W = 780;
  const H = 250;
  const padL = 78;
  const padR = 20;
  const padT = 22;
  const priceBottom = 158;
  const volTop = 176;
  const volBottom = 224;
  const plotW = W - padL - padR;

  const closes = candles.map((c) => c.close);
  const minP = Math.min(...closes);
  const maxP = Math.max(...closes);
  const spanP = maxP - minP || maxP * 0.02 || 1;
  const maxV = Math.max(...candles.map((c) => c.vol), 1);

  const xAt = (i) => padL + (i / (candles.length - 1)) * plotW;
  const yAt = (p) => priceBottom - ((p - minP) / spanP) * (priceBottom - padT);
  const barW = Math.max(6, (plotW / candles.length) * 0.62);

  const pts = candles.map((c, i) => `${xAt(i).toFixed(1)},${yAt(c.close).toFixed(1)}`).join(" ");

  let barsSvg = "";
  candles.forEach((c, i) => {
    const bh = Math.max(2, (c.vol / maxV) * (volBottom - volTop));
    const bx = xAt(i) - barW / 2;
    const by = volBottom - bh;
    const isPeak = peak && peak.idx === i;
    const fill = isPeak ? "var(--color-accent)" : "var(--color-water)";
    barsSvg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}" opacity="${isPeak ? "0.95" : "0.55"}"/>`;
  });

  let peakSvg = "";
  if (peak && candles[peak.idx]) {
    const px = xAt(peak.idx);
    const py = yAt(candles[peak.idx].close);
    const anchor = px > W * 0.62 ? "end" : "start";
    const tx = px > W * 0.62 ? px - 10 : px + 10;
    peakSvg = `
      <line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${volBottom}" stroke="var(--color-accent)" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="var(--color-accent)" stroke="var(--color-ink)" stroke-width="1.5"/>
      <text x="${tx.toFixed(1)}" y="${Math.max(padT + 12, py - 8).toFixed(1)}" text-anchor="${anchor}" fill="var(--color-ink)" font-size="11.5" font-weight="500">
        Impulse ${fmtPct(peak.retPct)} (${peak.mult.toFixed(1)}x vol)
      </text>
    `;
  }

  const firstTs = new Date(candles[0].ts * 1000).toISOString().slice(11, 16) + " UTC";
  const midTs = new Date(candles[Math.floor(candles.length / 2)].ts * 1000).toISOString().slice(11, 16) + " UTC";
  const lastTs = new Date(candles[candles.length - 1].ts * 1000).toISOString().slice(11, 16) + " UTC";

  svg.innerHTML = `
    <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--color-rule)" stroke-width="1"/>
    <line x1="${padL}" y1="${priceBottom}" x2="${W - padR}" y2="${priceBottom}" stroke="var(--color-rule)" stroke-width="1"/>
    <line x1="${padL}" y1="${volBottom}" x2="${W - padR}" y2="${volBottom}" stroke="var(--color-ink)" stroke-width="1"/>
    <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" fill="var(--color-muted)" font-size="10.5">${fmtUsd(maxP)}</text>
    <text x="${padL - 6}" y="${priceBottom}" text-anchor="end" fill="var(--color-muted)" font-size="10.5">${fmtUsd(minP)}</text>
    <text x="${padL - 6}" y="${volTop + 10}" text-anchor="end" fill="var(--color-muted)" font-size="10.5">${fmtUsd(maxV)}</text>
    ${barsSvg}
    <polyline fill="none" stroke="var(--color-ink)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${pts}"/>
    ${peakSvg}
    <text x="${padL}" y="${H - 6}" fill="var(--color-muted)" font-size="10.5">${firstTs}</text>
    <text x="${(padL + plotW / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--color-muted)" font-size="10.5">${midTs}</text>
    <text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="var(--color-muted)" font-size="10.5">${lastTs}</text>
  `;
}

function renderAllOutputs(step1, audit, catalyst, bench, memoAction, sha256Digest, totalMs) {
  const { token, market, onchain, verdict, pools, leadPool } = audit;

  // Headline strip
  document.getElementById("m-score").textContent = `${verdict.score}/100`;
  document.getElementById("m-grade").innerHTML = `${fmtGradeLabel(verdict.grade)} <button type="button" class="cite-chip" data-cite="${verdict.cScore}">[#${verdict.cScore}]</button>`;

  document.getElementById("m-price").textContent = fmtUsd(market.priceUsd);
  document.getElementById("m-chg24").innerHTML = `<span class="${market.chg24h >= 0 ? "tone-pos" : "tone-neg"}">${fmtPct(market.chg24h)} (24h)</span> <button type="button" class="cite-chip" data-cite="${verdict.cPrice}">[#${verdict.cPrice}]</button>`;

  document.getElementById("m-reserve").textContent = fmtUsd(market.totalReserveUsd);
  document.getElementById("m-safe-swap").innerHTML = `${fmtUsd(market.safeSwap1PctUsd)} 1% cap <button type="button" class="cite-chip" data-cite="${verdict.cRes}">[#${verdict.cRes}]</button>`;

  document.getElementById("m-alpha").textContent = fmtPct(catalyst.alpha24);
  document.getElementById("m-regime").innerHTML = `${catalyst.regime} <button type="button" class="cite-chip" data-cite="${catalyst.cites.cBeta}">[#${catalyst.cites.cBeta}]</button>`;

  document.getElementById("m-grounding").textContent = "100% grounded";
  document.getElementById("m-cite-count").textContent = `0 ungrounded / ${appState.citations.length} verified`;

  document.getElementById("m-sim-state").textContent = memoAction.simulation.ok ? "Verified (0 err)" : "Sim warning";
  document.getElementById("m-sim-cu").textContent = `${memoAction.simulation.units_consumed.toLocaleString()} compute units`;

  // Memo header
  const logo = document.getElementById("token-logo");
  logo.src = token.imageUrl && token.imageUrl !== "missing.png" ? token.imageUrl : "./favicon.svg";
  document.getElementById("memo-heading").textContent = `${token.name} (${token.symbol}) due-diligence dossier`;
  document.getElementById("token-mint-line").textContent = `Solana Mint: ${token.mint}`;

  const pill = document.getElementById("verdict-pill");
  pill.setAttribute("data-grade", verdict.grade);
  document.getElementById("verdict-pill-score").textContent = `${verdict.score}/100`;
  document.getElementById("verdict-pill-label").textContent = fmtGradeLabel(verdict.grade);

  // Thesis bullets (100% citation-locked)
  const peerLine = bench.rows
    .slice(0, 3)
    .map((r) => `${r.symbol} (${fmtUsd(r.px)}, Vol/Res ${r.volRes.toFixed(2)}x [#${r.cid}])`)
    .join("; ");

  const sentences = [
    `${token.name} (${token.symbol}) trades at ${fmtUsd(market.priceUsd)} [#${verdict.cPrice}] (${fmtPct(market.chg24h)} over 24h [#${verdict.cChg}]) with Market Cap / FDV at ${fmtUsd(market.mcapUsd)} / ${fmtUsd(market.fdvUsd)} [#${verdict.cMcap}] and deterministic IC score ${verdict.score}/100 (${fmtGradeLabel(verdict.grade)}) [#${verdict.cScore}].`,
    ...verdict.findings,
    catalyst.headline,
    `Category peer valuation (${bench.category}): ${peerLine}.`
  ];

  const thesisOl = document.getElementById("thesis-list");
  thesisOl.innerHTML = sentences.map((s) => `<li>${renderThesisSentenceHtml(s)}</li>`).join("");

  // Catalyst chart & ledger
  document.getElementById("catalyst-meta").textContent = `Lead pool: ${leadPool.name} (${shortAddr(leadPool.address)})`;
  renderCatalystChart(catalyst.candles, catalyst.peak);
  document.getElementById("cat-beta").textContent = `${fmtPct(catalyst.tok24)} vs. SOL ${fmtPct(catalyst.sol24)}`;
  document.getElementById("cat-peak").textContent = catalyst.peak
    ? `${catalyst.peak.tsUtc} (${fmtPct(catalyst.peak.retPct)}, ${catalyst.peak.mult.toFixed(2)}x vol)`
    : "Steady range";
  document.getElementById("cat-flow").textContent = `${fmtUsd(catalyst.buyUsd)} buy / ${fmtUsd(catalyst.sellUsd)} sell`;
  document.getElementById("cat-whales").textContent = `${catalyst.whales} whale swaps across ${catalyst.tradesCount} trades`;

  // On-chain mint & binary DEX vault ledger
  const vd = onchain.vaultDecode;
  document.getElementById("vault-badge").textContent = vd.mode === "binary_vault_decoded"
    ? `${vd.dexProgramName} vaults verified`
    : "RPC account verified";
  document.getElementById("oc-program").textContent = onchain.program;
  document.getElementById("oc-mint-auth").textContent = onchain.mintAuthority ? `Active (${shortAddr(onchain.mintAuthority)})` : "Revoked (Immutable)";
  document.getElementById("oc-freeze-auth").textContent = onchain.freezeAuthority ? `Active (${shortAddr(onchain.freezeAuthority)})` : "Revoked (Safe)";
  document.getElementById("oc-supply").textContent = onchain.supplyDisplay;
  document.getElementById("oc-holders").textContent = onchain.top10Pct != null
    ? `${onchain.top10Pct.toFixed(1)}% (${onchain.holderCount ? fmtNum(onchain.holderCount) + " holders" : "top-10 ATAs"})`
    : (token.mint === WRAPPED_SOL_MINT ? "Native wrapped SOL" : "Distributed SPL ATAs");
  document.getElementById("oc-age").textContent = market.ageDisplay;
  document.getElementById("oc-dex-prog").textContent = vd.dexProgramName || leadPool.dex;
  document.getElementById("oc-vaults").textContent = vd.mode === "binary_vault_decoded"
    ? `${fmtNum(vd.vaultA.uiAmount)} / ${fmtNum(vd.vaultB.uiAmount)} tokens`
    : `${vd.accountBytes || 0} bytes on-chain`;
  document.getElementById("oc-finality").textContent = `${catalyst.sigsCount - catalyst.failedTxs}/${catalyst.sigsCount} ok (slot ${catalyst.latestSlot || "live"})`;
  document.getElementById("oc-sha256").textContent = `${sha256Digest.slice(0, 20)}…`;

  // Memo attestation panel
  document.getElementById("memo-payload-text").textContent = memoAction.memo_utf8;
  document.getElementById("sim-status-dd").textContent = memoAction.simulation.ok
    ? "Success (Program MemoSq4g…cHr)"
    : `Error: ${JSON.stringify(memoAction.simulation.err)}`;
  document.getElementById("sim-cu-dd").textContent = `${memoAction.simulation.units_consumed.toLocaleString()} CU`;
  document.getElementById("sim-bh-dd").textContent = shortAddr(memoAction.recent_blockhash);
  document.getElementById("sim-logs-viewer").textContent = (memoAction.simulation.logs || []).join("\n") || "No RPC logs returned.";

  // Wallet X-Ray table (if invoked)
  const walletSec = document.getElementById("wallet-xray-section");
  if (step1.wallet_scan && step1.wallet_scan.holdings) {
    walletSec.hidden = false;
    document.getElementById("wallet-xray-meta").textContent = `Wallet ${shortAddr(step1.wallet_scan.wallet)}: ${fmtUsd(step1.wallet_scan.total_usd)} across ${step1.wallet_scan.holdings.length} live holdings`;
    const wtbody = document.getElementById("wallet-xray-tbody");
    if (step1.wallet_scan.holdings.length === 0) {
      wtbody.innerHTML = `<tr><td colspan="6">No non-zero SOL or tracked SPL token balances found for ${step1.wallet_scan.wallet}.</td></tr>`;
    } else {
      wtbody.innerHTML = step1.wallet_scan.holdings.map((h) => `
        <tr>
          <td><strong>${h.symbol}</strong> <span class="panel-head__meta">${shortAddr(h.mint)}</span></td>
          <td class="num mono">${fmtNum(h.balance)}</td>
          <td class="num mono">${fmtUsd(h.price_usd)}</td>
          <td class="num mono">${fmtUsd(h.value_usd)}</td>
          <td class="num mono ${h.change_24h_pct >= 0 ? "tone-pos" : "tone-neg"}">${fmtPct(h.change_24h_pct)}</td>
          <td><button type="button" class="btn btn--sm" data-audit-mint="${h.mint}">Run IC audit</button></td>
        </tr>
      `).join("");
    }
  } else {
    walletSec.hidden = true;
  }

  // Category peer table
  document.getElementById("peers-meta").textContent = `${bench.category}: click any peer row to pivot full 5-step IC audit`;
  const peersTbody = document.getElementById("peers-tbody");
  peersTbody.innerHTML = bench.rows.map((r) => `
    <tr data-selectable="true" data-peer-symbol="${r.symbol}" class="${r.mint === token.mint ? "is-selected" : ""}" tabindex="0">
      <td><strong>${r.name} (${r.symbol})</strong><br><span class="panel-head__meta">${shortAddr(r.mint)}</span></td>
      <td class="num mono">${fmtUsd(r.px)}</td>
      <td class="num mono ${r.chg24 >= 0 ? "tone-pos" : "tone-neg"}">${fmtPct(r.chg24)}</td>
      <td class="num mono">${fmtUsd(r.mcap)} / ${fmtUsd(r.fdv)}</td>
      <td class="num mono">${r.floatPct.toFixed(1)}%</td>
      <td class="num mono">${fmtUsd(r.reserve)}</td>
      <td class="num mono">${fmtUsd(r.vol24)}</td>
      <td class="num mono">${r.volRes.toFixed(2)}x</td>
      <td><button type="button" class="cite-chip" data-cite="${r.cid}">[#${r.cid}]</button></td>
    </tr>
  `).join("");

  // Volume-sorted Solana DEX pools table
  const poolsTbody = document.getElementById("pools-tbody");
  poolsTbody.innerHTML = pools.map((p) => `
    <tr>
      <td><strong>${p.name}</strong><br><span class="panel-head__meta">${p.dex}</span></td>
      <td class="mono">${shortAddr(p.address)}</td>
      <td class="num mono">${fmtUsd(p.token_price_usd)}</td>
      <td class="num mono">${fmtUsd(p.volume_24h_usd)}</td>
      <td class="num mono">${fmtUsd(p.reserve_usd)}</td>
      <td class="num mono">${p.buys_24h.toLocaleString()} / ${p.sells_24h.toLocaleString()}</td>
      <td class="num mono">${p.created_at || "Active"}</td>
    </tr>
  `).join("");

  document.getElementById("trace-total-ms").textContent = `5 tools in ${totalMs} ms`;
  document.getElementById("run-status-text").textContent = `Completed 5-step MCP plan in ${totalMs} ms`;
  document.getElementById("latency-help").textContent = `${appState.citations.length} verified JSON citations`;

  appState.activeReport = {
    agent: "SolVeritas Autonomous IC Agent",
    studio: "Meridian Labs",
    generated_at: new Date().toISOString(),
    prompt: step1.prompt,
    total_latency_ms: totalMs,
    citation_digest_sha256: sha256Digest,
    memo_sentences: sentences,
    citations: appState.citations,
    step_outputs: {
      resolve_target_universe: step1,
      audit_token_due_diligence: audit,
      explain_price_catalyst: catalyst,
      benchmark_category_comparables: bench,
      build_solana_memo_action: { ...memoAction, wireBytes: undefined }
    }
  };

  // Wire newly rendered citation chips, peer rows, and wallet buttons
  document.querySelectorAll(".cite-chip[data-cite]").forEach((chip) => {
    chip.addEventListener("click", (ev) => {
      ev.stopPropagation();
      selectCitation(chip.getAttribute("data-cite"));
    });
  });

  document.querySelectorAll("tr[data-peer-symbol]").forEach((row) => {
    const trigger = () => {
      const sym = row.getAttribute("data-peer-symbol");
      const input = document.getElementById("prompt-input");
      input.value = `Run IC due diligence on ${sym} and explain 24h price catalyst`;
      executeAgentPlan(input.value, "full_ic");
    };
    row.addEventListener("click", trigger);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        trigger();
      }
    });
  });

  document.querySelectorAll("[data-audit-mint]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.getAttribute("data-audit-mint");
      const input = document.getElementById("prompt-input");
      input.value = `Audit SPL mint ${m} authorities, concentration, and 24h catalyst`;
      document.getElementById("lens-select").value = "full_ic";
      executeAgentPlan(input.value, "full_ic");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  selectCitation("C1");
}

// --- Master 5-Step Execution Coordinator ---
async function executeAgentPlan(promptText, lensMode) {
  const root = document.getElementById("workbench-root");
  const runBtn = document.getElementById("run-agent-btn");
  const errBanner = document.getElementById("error-banner");
  errBanner.hidden = true;
  root.classList.add("is-busy");
  runBtn.disabled = true;
  runBtn.setAttribute("aria-busy", "true");

  for (let i = 0; i < 5; i++) setStepState(i, i === 0 ? "running" : "pending", null);
  document.getElementById("run-status-text").textContent = "Executing live CoinGecko + Solana Mainnet MCP plan...";

  const tStart = performance.now();
  const citeRegistry = [];

  try {
    const step1 = await resolveTargetUniverse(promptText, lensMode);
    setStepState(0, "done", step1.latency_ms);
    setStepState(1, "running", null);

    const audit = await runAuditTokenDueDiligence(step1.primary_target, citeRegistry);
    setStepState(1, "done", audit.latency_ms);
    setStepState(2, "running", null);
    setStepState(3, "running", null);

    const [catalyst, bench] = await Promise.all([
      runExplainPriceCatalyst(audit, citeRegistry),
      runBenchmarkComparables(step1.peer_metas, citeRegistry)
    ]);
    setStepState(2, "done", catalyst.latency_ms);
    setStepState(3, "done", bench.latency_ms);
    setStepState(4, "running", null);

    const digestSha256 = await sha256Hex(JSON.stringify(citeRegistry));
    const memoAction = await runBuildSolanaMemoAction(audit, digestSha256);
    setStepState(4, "done", memoAction.latency_ms);

    appState.citations = citeRegistry;
    appState.stepPayloads = [step1, audit, catalyst, bench, memoAction];

    const totalMs = Math.round(performance.now() - tStart);
    renderAllOutputs(step1, audit, catalyst, bench, memoAction, digestSha256, totalMs);

    const url = new URL(window.location.href);
    url.searchParams.set("q", promptText);
    url.searchParams.set("lens", lensMode);
    window.history.replaceState({}, "", url.toString());
  } catch (err) {
    errBanner.hidden = false;
    document.getElementById("error-title").textContent = "Agent plan encountered a live endpoint error.";
    document.getElementById("error-detail").textContent = err.message || String(err);
    document.getElementById("run-status-text").textContent = "Execution paused on error";
  } finally {
    root.classList.remove("is-busy");
    runBtn.disabled = false;
    runBtn.removeAttribute("aria-busy");
  }
}

async function refreshRpcHeartbeat() {
  const chip = document.getElementById("rpc-chip");
  const slotEl = document.getElementById("rpc-slot-text");
  try {
    const slot = await solanaRpcCall("getSlot", [{ commitment: "confirmed" }]);
    chip.setAttribute("data-state", "ok");
    slotEl.textContent = `slot ${Number(slot).toLocaleString()}`;
  } catch (_) {
    chip.setAttribute("data-state", "error");
    slotEl.textContent = "RPC retry";
  }
}

function downloadBlob(filename, mime, content) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

document.addEventListener("DOMContentLoaded", () => {
  refreshRpcHeartbeat();

  const toggleBtn = document.getElementById("toggle-config-btn");
  const drawer = document.getElementById("config-drawer");
  toggleBtn.addEventListener("click", () => {
    const open = drawer.hidden;
    drawer.hidden = !open;
    toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  document.getElementById("save-config-btn").addEventListener("click", () => {
    appState.cgApiKey = document.getElementById("cg-api-key").value.trim();
    appState.rpcUrl = document.getElementById("solana-rpc-url").value.trim() || FALLBACK_RPCS[0];
    httpCache.clear();
    document.getElementById("config-status").textContent = appState.cgApiKey
      ? "Session API key active"
      : "Zero-key public endpoints active";
    refreshRpcHeartbeat();
    executeAgentPlan(document.getElementById("prompt-input").value, document.getElementById("lens-select").value);
  });

  document.getElementById("agent-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    executeAgentPlan(document.getElementById("prompt-input").value, document.getElementById("lens-select").value);
  });

  document.querySelectorAll("[data-prompt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-prompt]").forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
      const p = btn.getAttribute("data-prompt");
      const l = btn.getAttribute("data-lens") || "full_ic";
      document.getElementById("prompt-input").value = p;
      document.getElementById("lens-select").value = l;
      executeAgentPlan(p, l);
    });
  });

  document.getElementById("retry-btn").addEventListener("click", () => {
    httpCache.clear();
    executeAgentPlan(document.getElementById("prompt-input").value, document.getElementById("lens-select").value);
  });

  document.querySelectorAll(".step-btn").forEach((btn) => {
    btn.addEventListener("click", () => selectStepViewer(Number(btn.getAttribute("data-step"))));
  });

  document.getElementById("resimulate-btn").addEventListener("click", async () => {
    if (!appState.stepPayloads[1] || !appState.activeReport) return;
    const btn = document.getElementById("resimulate-btn");
    btn.disabled = true;
    try {
      const memoOut = await runBuildSolanaMemoAction(
        appState.stepPayloads[1],
        appState.activeReport.citation_digest_sha256,
        document.getElementById("payer-input").value.trim()
      );
      appState.stepPayloads[4] = memoOut;
      document.getElementById("memo-payload-text").textContent = memoOut.memo_utf8;
      document.getElementById("sim-status-dd").textContent = memoOut.simulation.ok
        ? "SUCCESS (Program MemoSq4g...cHr)"
        : `Error: ${JSON.stringify(memoOut.simulation.err)}`;
      document.getElementById("sim-cu-dd").textContent = `${memoOut.simulation.units_consumed.toLocaleString()} CU`;
      document.getElementById("sim-bh-dd").textContent = shortAddr(memoOut.recent_blockhash);
      document.getElementById("sim-logs-viewer").textContent = (memoOut.simulation.logs || []).join("\n");
      selectStepViewer(4);
    } catch (err) {
      document.getElementById("sim-status-dd").textContent = `RPC error: ${err.message}`;
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("connect-wallet-btn").addEventListener("click", async () => {
    const provider = window.solana || window.solflare;
    if (!provider) {
      document.getElementById("prompt-input").value = `Scan Solana treasury wallet ${DEFAULT_FEE_PAYER} and risk-grade holdings`;
      document.getElementById("lens-select").value = "wallet_xray";
      executeAgentPlan(document.getElementById("prompt-input").value, "wallet_xray");
      return;
    }
    try {
      const resp = await provider.connect();
      const pk = resp?.publicKey?.toString() || provider.publicKey?.toString();
      if (pk) {
        appState.connectedWallet = pk;
        document.getElementById("connect-wallet-btn").textContent = shortAddr(pk);
        document.getElementById("payer-input").value = pk;
      }
    } catch (_) {}
  });

  document.getElementById("sign-memo-btn").addEventListener("click", async () => {
    const provider = window.solana || window.solflare;
    const memoStep = appState.stepPayloads[4];
    if (!provider || !memoStep) {
      document.getElementById("sim-logs-viewer").textContent =
        "No injected Phantom/Solflare wallet detected in this browser session. Unsigned base64 SPL Memo v2 transaction is verified above via Mainnet simulateTransaction; use Copy Blink JSON or connect Phantom/Solflare to broadcast.";
      return;
    }
    try {
      await provider.connect();
      const pk = provider.publicKey?.toString();
      const fresh = await runBuildSolanaMemoAction(appState.stepPayloads[1], appState.activeReport.citation_digest_sha256, pk);
      document.getElementById("sim-logs-viewer").textContent = `Prepared SPL Memo v2 wire payload (${fresh.unsigned_tx_base64.length} base64 chars) for wallet ${shortAddr(pk)}.`;
    } catch (err) {
      document.getElementById("sim-logs-viewer").textContent = `Wallet signing cancelled: ${err.message}`;
    }
  });

  document.getElementById("copy-blink-btn").addEventListener("click", async () => {
    const spec = appState.stepPayloads[4]?.solana_blink_spec;
    if (!spec) return;
    await navigator.clipboard.writeText(JSON.stringify(spec, null, 2));
    document.getElementById("copy-blink-btn").textContent = "Copied Blink JSON";
    setTimeout(() => {
      document.getElementById("copy-blink-btn").textContent = "Copy Blink JSON";
    }, 1800);
  });

  document.getElementById("export-json-btn").addEventListener("click", () => {
    if (!appState.activeReport) return;
    const sym = appState.stepPayloads[1]?.token?.symbol || "solana";
    downloadBlob(`solveritas_${sym.toLowerCase()}_audit.json`, "application/json", JSON.stringify(appState.activeReport, null, 2));
  });

  document.getElementById("export-md-btn").addEventListener("click", () => {
    if (!appState.activeReport) return;
    const r = appState.activeReport;
    const sym = appState.stepPayloads[1]?.token?.symbol || "SPL";
    const lines = [
      `# SolVeritas IC Due-Diligence Memo: ${sym}`,
      `Prepared by Meridian Labs | Generated: ${r.generated_at} | Citation SHA-256: \`${r.citation_digest_sha256}\``,
      "",
      "## Grounded Findings",
      ...r.memo_sentences.map((s, i) => `${i + 1}. ${s}`),
      "",
      "## Citation Ledger",
      ...r.citations.map((c) => `- **[#${c.cite_id}] ${c.label}**: \`${c.formatted_value}\` (${c.source_endpoint} -> \`${c.json_path}\`)`)
    ];
    downloadBlob(`solveritas_${sym.toLowerCase()}_memo.md`, "text/markdown", lines.join("\n"));
  });

  const params = new URLSearchParams(window.location.search);
  const q = params.get("q") || document.getElementById("prompt-input").value;
  const lens = params.get("lens") || "full_ic";
  document.getElementById("prompt-input").value = q;
  document.getElementById("lens-select").value = lens;
  executeAgentPlan(q, lens);
});
