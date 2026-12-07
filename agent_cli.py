#!/usr/bin/env python3
"""
SolVeritas Autonomous CLI Agent (by Meridian Labs)
Executes a multi-step grounded research & on-chain verification plan using SolVeritas MCP tools,
produces a 100% Citation-Locked IC Memo & "Why Did It Move?" report, verifies zero ungrounded
numeric claims, and simulates an SPL Memo v2 attestation on Solana Mainnet.

Usage:
  python agent_cli.py "Run IC due diligence on JUP vs RAY"
  python agent_cli.py "Why did BONK move in the last 24h?" --json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
from typing import Any

import mcp_server as sv


def parse_prompt_targets(prompt: str) -> tuple[str, list[str]]:
    """Extracts primary target and optional comparison tickers/mints from natural-language prompt."""
    text = (prompt or "").strip()
    if not text:
        return ("JUP", ["JUP", "RAY", "ORCA"])

    # Detect explicit 32-44 char Base58 Solana mints
    mints = [tok for tok in re.findall(r"\b[1-9A-HJ-NP-Za-km-z]{32,44}\b", text) if tok not in {"MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"}]
    found: list[str] = list(mints)

    upper_words = re.findall(r"\$?([A-Za-z0-9]{2,10})\b", text)
    for w in upper_words:
        u = w.upper()
        if u in sv.SOLANA_TOKEN_DIRECTORY and u not in found:
            found.append(u)

    if not found:
        found = ["JUP"]

    primary = found[0]
    peers = list(found)
    if len(peers) == 1:
        meta = sv.resolve_solana_token(primary)
        for p in meta.get("peers", ["SOL", "JUP", "RAY"]):
            if p not in peers:
                peers.append(p)
    return (primary, peers[:4])


def reindex_citations(*tool_outputs: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    """Merges per-tool citations into a unified sequential [#C1..#CN] ledger."""
    unified: list[dict[str, Any]] = []
    remap_per_tool: list[dict[str, str]] = []
    for out in tool_outputs:
        local_map: dict[str, str] = {}
        for item in out.get("citations") or []:
            new_id = f"C{len(unified) + 1}"
            local_map[item["cite_id"]] = new_id
            merged = dict(item)
            merged["cite_id"] = new_id
            merged["tool"] = out.get("tool", "mcp")
            unified.append(merged)
        remap_per_tool.append(local_map)
    return unified, remap_per_tool


def rewrite_cite_tags(text: str, mapping: dict[str, str]) -> str:
    def _repl(match: re.Match[str]) -> str:
        old = match.group(1)
        return f"[#{mapping.get(old, old)}]"

    return re.sub(r"\[#(C\d+)\]", _repl, text)


def verify_citation_grounding(sentences: list[str], citations: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Audits every memo sentence containing quantitative claims to verify:
      1. Every referenced [#Ck] exists in the live CitationLedger.
      2. Every quantitative sentence carries at least one valid [#Ck] proof tag.
    """
    valid_ids = {c["cite_id"] for c in citations}
    referenced_ids: list[str] = []
    dangling_ids: list[str] = []
    uncited_sentences: list[str] = []

    for sent in sentences:
        tags = re.findall(r"\[#(C\d+)\]", sent)
        for t in tags:
            if t in valid_ids:
                if t not in referenced_ids:
                    referenced_ids.append(t)
            else:
                dangling_ids.append(t)
        # Strip [#Ck] tags and check if remaining text has numeric measurements
        stripped = re.sub(r"\[#C\d+\]", "", sent)
        has_num = bool(re.search(r"(\$[\d,.]+|[\d,.]+%|\b\d+\.\d+x\b)", stripped))
        if has_num and not tags:
            uncited_sentences.append(sent)

    return {
        "grounded": len(dangling_ids) == 0 and len(uncited_sentences) == 0,
        "verified_citation_count": len(citations),
        "referenced_citation_count": len(referenced_ids),
        "dangling_citations": dangling_ids,
        "uncited_numeric_sentences": uncited_sentences,
    }


def run_autonomous_research(prompt: str, fee_payer: str | None = None, rpc_url: str | None = None) -> dict[str, Any]:
    t_start = time.perf_counter()
    primary, peers = parse_prompt_targets(prompt)

    audit = sv.call_mcp_tool("audit_token_due_diligence", {"token": primary, "rpc_url": rpc_url})
    catalyst = sv.call_mcp_tool("explain_price_catalyst", {"token": primary, "window_hours": 24, "rpc_url": rpc_url})
    bench = sv.call_mcp_tool("benchmark_category_comparables", {"tokens": peers})

    citations, remaps = reindex_citations(audit, catalyst, bench)
    m_audit, m_cat, m_bench = remaps[0], remaps[1], remaps[2]

    canonical_bytes = json.dumps(citations, sort_keys=True, separators=(",", ":")).encode("utf-8")
    unified_sha256 = hashlib.sha256(canonical_bytes).hexdigest()

    tok = audit["token"]
    mkt = audit["market"]
    vd = audit["verdict"]

    memo_action = sv.call_mcp_tool(
        "build_solana_memo_action",
        {
            "token_symbol": tok["symbol"],
            "mint": tok["mint"],
            "verdict_score": vd["score"],
            "verdict_grade": vd["grade"],
            "price_usd": mkt["price_usd"],
            "citation_digest_sha256": unified_sha256,
            "fee_payer": fee_payer,
            "rpc_url": rpc_url,
        },
    )

    memo_sentences: list[str] = [
        rewrite_cite_tags(
            f"{tok['name']} ({tok['symbol']}) trades at {sv.fmt_usd(mkt['price_usd'])} [#{vd['price_cite_id']}] ({sv.fmt_pct(mkt['change_24h_pct'])} 24h [#{vd['chg24_cite_id']}]) with Market Cap / FDV at {sv.fmt_usd(mkt['market_cap_usd'])} / {sv.fmt_usd(mkt['fdv_usd'])} [#{vd['mcap_cite_id']}] and deterministic IC score {vd['score']}/100 ({vd['grade']}) [#{vd['score_cite_id']}].",
            m_audit,
        ),
        *[rewrite_cite_tags(f, m_audit) for f in vd["findings"]],
        rewrite_cite_tags(catalyst["headline"], m_cat),
    ]

    if bench.get("comparables"):
        peer_parts = [
            f"{row['symbol']} ({sv.fmt_usd(row['price_usd'])}, Vol/Res {row['vol_to_reserve_ratio']:.2f}x [#{m_bench[row['cite_id']]}])"
            for row in bench["comparables"][:3]
        ]
        memo_sentences.append("Category peer benchmark: " + "; ".join(peer_parts) + ".")

    grounding_check = verify_citation_grounding(memo_sentences, citations)

    return {
        "agent": "SolVeritas Autonomous IC Agent",
        "studio": sv.STUDIO_NAME,
        "prompt": prompt,
        "total_latency_ms": int((time.perf_counter() - t_start) * 1000),
        "primary_target": tok,
        "peer_universe": peers,
        "tool_trace": [
            {"step": 1, "tool": "audit_token_due_diligence", "latency_ms": audit["latency_ms"]},
            {"step": 2, "tool": "explain_price_catalyst", "latency_ms": catalyst["latency_ms"]},
            {"step": 3, "tool": "benchmark_category_comparables", "latency_ms": bench["latency_ms"]},
            {"step": 4, "tool": "build_solana_memo_action", "latency_ms": memo_action["latency_ms"]},
        ],
        "memo_sentences": memo_sentences,
        "grounding_audit": grounding_check,
        "citation_digest_sha256": unified_sha256,
        "citations": citations,
        "solana_action": memo_action,
        "raw_outputs": {
            "audit": audit,
            "catalyst": catalyst,
            "comparables": bench,
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="SolVeritas Citation-Verified Solana Due-Diligence Agent (Meridian Labs)")
    parser.add_argument("prompt", nargs="?", default="Run IC due diligence on JUP vs RAY and explain 24h catalyst")
    parser.add_argument("--json", action="store_true", help="Emit structured JSON report")
    parser.add_argument("--rpc", default=None, help="Custom Solana Mainnet RPC URL")
    args = parser.parse_args()

    report = run_autonomous_research(args.prompt, rpc_url=args.rpc)
    if args.json:
        print(json.dumps(report, indent=2))
        return

    print(f"=== SolVeritas IC Memo ({report['studio']}) | {report['total_latency_ms']} ms ===")
    print(f"Prompt: {report['prompt']}")
    print(
        f"Grounding Check: {'PASS (0 ungrounded claims)' if report['grounding_audit']['grounded'] else 'FAIL'} "
        f"| {report['grounding_audit']['verified_citation_count']} live citations | SHA256: {report['citation_digest_sha256'][:16]}..."
    )
    print("\n--- Grounded Investment Committee Findings ---")
    for idx, line in enumerate(report["memo_sentences"], 1):
        print(f"  {idx}. {line}")
    sim = report["solana_action"]["simulation"]
    print("\n--- Solana Mainnet SPL Memo v2 Simulation ---")
    print(f"  Memo Payload : {report['solana_action']['memo_utf8']}")
    print(f"  Mainnet Sim  : {'SUCCESS' if sim['simulated_on_mainnet'] else 'ERROR'} ({sim['units_consumed']} CU)")


if __name__ == "__main__":
    main()
