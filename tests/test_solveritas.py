import json
import pathlib
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import agent_cli
import mcp_server as sv


class TestSolVeritasSuite(unittest.TestCase):
    def test_01_mcp_jsonrpc_protocol_and_stdio_framing(self) -> None:
        init_resp = sv.handle_jsonrpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertIsNotNone(init_resp)
        self.assertEqual(init_resp["result"]["serverInfo"]["name"], "solveritas-mcp")
        self.assertEqual(init_resp["result"]["serverInfo"]["vendor"], "Meridian Labs")

        list_resp = sv.handle_jsonrpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        tools = [t["name"] for t in list_resp["result"]["tools"]]
        self.assertEqual(
            tools,
            [
                "audit_token_due_diligence",
                "explain_price_catalyst",
                "benchmark_category_comparables",
                "build_solana_memo_action",
            ],
        )

        # Verify real subprocess stdio Content-Length framing
        req_bytes = json.dumps({"jsonrpc": "2.0", "id": 99, "method": "tools/list"}).encode("utf-8")
        framed = f"Content-Length: {len(req_bytes)}\r\n\r\n".encode("ascii") + req_bytes
        proc = subprocess.run(
            [sys.executable, str(ROOT / "mcp_server.py")],
            input=framed,
            capture_output=True,
            timeout=15,
            check=True,
        )
        self.assertIn(b"Content-Length:", proc.stdout)
        body = proc.stdout.split(b"\r\n\r\n", 1)[1]
        parsed = json.loads(body.decode("utf-8"))
        self.assertEqual(parsed["id"], 99)
        self.assertEqual(len(parsed["result"]["tools"]), 4)

    def test_02_rule88_pool_sorting_and_quote_pricing_safeguards(self) -> None:
        unsorted_pools = [
            {"attributes": {"name": "TINY/USDC", "volume_usd": {"h24": "120.5"}, "reserve_in_usd": "900.0"}},
            {"attributes": {"name": "TIE_LOW_RES", "volume_usd": {"h24": "500000"}, "reserve_in_usd": "100000"}},
            {"attributes": {"name": "LEAD/USDC", "volume_usd": {"h24": "500000"}, "reserve_in_usd": "2500000"}},
        ]
        ranked = sv.sort_pools_by_volume(unsorted_pools)
        self.assertEqual([p["attributes"]["name"] for p in ranked], ["LEAD/USDC", "TIE_LOW_RES", "TINY/USDC"])

        # Quote-side token pricing check (e.g. WETH/SOL pricing SOL accurately)
        mock_pool = {
            "attributes": {"base_token_price_usd": "3100.00", "quote_token_price_usd": "148.25"},
            "relationships": {
                "base_token": {"data": {"id": "solana_7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs"}},
                "quote_token": {"data": {"id": f"solana_{sv.WRAPPED_SOL_MINT}"}},
            },
        }
        self.assertAlmostEqual(sv.extract_pool_token_price_usd(mock_pool, sv.WRAPPED_SOL_MINT), 148.25)

        # Singular '1 day' vs 'N days' + regulated stablecoin age handling
        self.assertEqual(sv.format_pool_age(1.2, "JUP", 500_000), "1 day")
        self.assertEqual(sv.format_pool_age(14.9, "JUP", 500_000), "14 days")
        self.assertTrue(sv.format_pool_age(1.0, "USDC", 9_700_000).startswith("Established"))

    def test_03_live_audit_jup_and_binary_dex_vault_verification(self) -> None:
        out = sv.audit_token_due_diligence("JUP")
        self.assertEqual(out["token"]["mint"], "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN")
        self.assertGreater(out["market"]["price_usd"], 0.0)
        self.assertGreater(out["market"]["total_reserve_usd"], 100_000.0)
        self.assertIsNone(out["onchain"]["mint_authority"])
        self.assertIsNone(out["onchain"]["freeze_authority"])
        self.assertGreaterEqual(out["verdict"]["score"], 80)
        self.assertTrue(out["onchain"]["vault_verification"]["verified"])
        vols = [p["volume_24h_usd"] for p in out["top_pools"]]
        self.assertEqual(vols, sorted(vols, reverse=True))

    def test_04_live_usdc_regulated_authority_and_pool_age(self) -> None:
        out = sv.audit_token_due_diligence("USDC")
        self.assertIsNotNone(out["onchain"]["freeze_authority"])
        self.assertNotIn("1 days", out["market"]["pool_age_display"])
        vols = [p["volume_24h_usd"] for p in out["top_pools"]]
        self.assertEqual(vols, sorted(vols, reverse=True))

    def test_05_live_explain_price_catalyst_bonk(self) -> None:
        cat = sv.explain_price_catalyst("BONK", window_hours=24)
        dec = cat["decomposition"]
        self.assertAlmostEqual(
            dec["token_24h_pct"] - dec["sol_benchmark_24h_pct"],
            dec["idiosyncratic_alpha_pct"],
            places=5,
        )
        self.assertGreater(len(cat["hourly_candles"]), 4)
        self.assertIsNotNone(cat["peak_impulse_candle"])
        self.assertGreater(cat["onchain_settlement"]["sampled_tx_count"], 0)

    def test_06_live_benchmark_category_comparables(self) -> None:
        bench = sv.benchmark_category_comparables(["JUP", "RAY", "ORCA"])
        self.assertEqual(len(bench["comparables"]), 3)
        for row in bench["comparables"]:
            self.assertGreater(row["price_usd"], 0.0)
            self.assertTrue(row["cite_id"].startswith("C"))

    def test_07_live_solana_mainnet_memo_simulate_transaction(self) -> None:
        memo_res = sv.build_solana_memo_action(
            token_symbol="JUP",
            mint="JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
            verdict_score=96,
            verdict_grade="INSTITUTIONAL_PASS",
            price_usd=0.50,
            citation_digest_sha256="a" * 64,
        )
        self.assertEqual(memo_res["program_id"], sv.MEMO_PROGRAM_ID)
        self.assertTrue(memo_res["simulation"]["simulated_on_mainnet"])
        self.assertIsNone(memo_res["simulation"]["err"])
        self.assertGreater(memo_res["simulation"]["units_consumed"], 0)
        joined_logs = "\n".join(memo_res["simulation"]["logs"])
        self.assertIn(sv.MEMO_PROGRAM_ID, joined_logs)

    def test_08_autonomous_cli_citation_grounding_and_identity_hygiene(self) -> None:
        report = agent_cli.run_autonomous_research("Run IC due diligence on JUP vs RAY")
        self.assertTrue(report["grounding_audit"]["grounded"])
        self.assertEqual(report["grounding_audit"]["dangling_citations"], [])
        self.assertEqual(report["grounding_audit"]["uncited_numeric_sentences"], [])
        self.assertEqual(report["studio"], "Meridian Labs")

        # Verify Rule #110 identity hygiene & zero committed API keys
        env_text = (ROOT / ".env.example").read_text(encoding="utf-8")
        self.assertIn("COINGECKO_DEMO_API_KEY=\n", env_text)
        forbidden_tokens = ("raj" + "at", "nar" + "cos")
        for path in ROOT.rglob("*"):
            if path.is_file() and path.suffix in {".py", ".js", ".html", ".css", ".md", ".json"}:
                low = path.read_text(encoding="utf-8", errors="ignore").lower()
                for bad in forbidden_tokens:
                    self.assertNotIn(bad, low, f"Forbidden token found in {path.name}")


if __name__ == "__main__":
    unittest.main()
