/**
 * SolVeritas Read-Only Market Data Edge Cache Proxy (Meridian Labs)
 * Strictly allowlists GET requests to official CoinGecko v3 and GeckoTerminal v2 endpoints
 * with Vercel CDN caching (s-maxage=60, stale-while-revalidate=300) to prevent browser CORS/429 errors.
 */

const ALLOWED_ORIGINS = new Set([
  "https://api.coingecko.com",
  "https://pro-api.coingecko.com",
  "https://api.geckoterminal.com"
]);

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const rawTarget = req.query?.url;
  if (!rawTarget || typeof rawTarget !== "string") {
    res.status(400).json({ error: "Missing url query parameter" });
    return;
  }

  let parsed;
  try {
    parsed = new URL(rawTarget);
  } catch (_) {
    res.status(400).json({ error: "Invalid URL" });
    return;
  }

  if (!ALLOWED_ORIGINS.has(parsed.origin)) {
    res.status(403).json({ error: "Origin not allowlisted" });
    return;
  }

  const headers = {
    Accept: "application/json",
    "User-Agent": "solveritas-console/1.0 (Meridian Labs)"
  };
  const clientCgKey = req.headers["x-cg-demo-api-key"];
  if (clientCgKey && typeof clientCgKey === "string") {
    headers["x-cg-demo-api-key"] = clientCgKey;
  } else if (process.env.COINGECKO_DEMO_API_KEY) {
    headers["x-cg-demo-api-key"] = process.env.COINGECKO_DEMO_API_KEY;
  }

  try {
    const upstream = await fetch(parsed.toString(), { headers });
    const text = await upstream.text();
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    if (upstream.ok) {
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      res.status(200).send(text);
    } else {
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ _proxy_upstream_error: upstream.status });
    }
  } catch (err) {
    res.status(200).json({ _proxy_upstream_error: 502, detail: String(err.message || err) });
  }
};
