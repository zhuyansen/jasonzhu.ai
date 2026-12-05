#!/usr/bin/env python3
"""Monthly AI Answer Index Runner — reuses backlink_guard.asked (same AIsa layer as panel_run.py).

Queries 4 real AI search surfaces (ChatGPT web scraper, Perplexity Sonar, Gemini App scraper,
Google AI Mode SERP) across a 20-question buyer bank, then scores every tracked brand for:
  - Presence % (named in text or domain cited)
  - Recommended % (listed as a bolded primary option / top shortlist)
  - First-Pick % (earliest/top listed brand in the answer)
  - Share of Voice % (brand presences / sum of all tracked brand presences)
  - Per-Engine breakdown (ChatGPT, Perplexity, Gemini App, Google AI Mode)
  - Per-Question × Engine matrix (Recommended / Mentioned / Absent)

Public repository hygiene (matching ops/geo/PANEL.md):
  - ONLY aggregated statistics, brand scores, and question×engine matrix states are written to
    the repo JSON/CSV. Paid raw answer text and third-party cited URLs are written exclusively
    to --full (outside git, e.g. /tmp/...).

Usage:
  PYTHONPATH=/Users/zhuyansen/content/backlink-guard python3 ops/geo/indexes/run_answer_index.py \
    --config ops/geo/indexes/payments-mor/questions.json \
    --engines chatgpt:2,perplexity:2,gemini_app:2,ai_mode:2 \
    --max-usd 1.8 \
    --issue 2026-11 \
    --out-json src/data/indexes/payments-mor-2026-11.json \
    --out-csv ops/geo/indexes/payments-mor/payments-mor-answer-index-2026-11.csv \
    --full /tmp/payments-mor-full-2026-11.json
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

CST = timezone(timedelta(hours=8))
OWN = "jasonzhu.ai"
NAMES = ["Jason Zhu", "JasonZhu.AI"]
ENGINE_ORDER = ["chatgpt", "perplexity", "gemini_app", "ai_mode", "claude"]
ENGINE_LABELS = {
    "chatgpt": "ChatGPT",
    "perplexity": "Perplexity",
    "gemini_app": "Gemini",
    "ai_mode": "Google AI Mode",
    "claude": "Claude",
}
MIN_CHARS = 180
REFUSAL_RE = re.compile(
    r"safety (filters?|checks?)|can(no|['’])t help with that|unable to (help|assist) with",
    re.I,
)
BOLD_ITEM_RE = re.compile(
    r"(?:^\s*(?:[-*+]|\d+[.)]|#{2,4})\s+|\|\s*)\*\*([^*\n]{2,60})\*\*",
    re.M,
)
HEADING_ITEM_RE = re.compile(r"^\s*#{2,4}\s+(?:\d+[.)]\s*)?([^\n#]{2,60})", re.M)


def parse_engines(spec: str) -> dict[str, int]:
    plan: dict[str, int] = {}
    for part in filter(None, (p.strip() for p in spec.split(","))):
        name, _, n = part.partition(":")
        plan[name.strip()] = max(1, int(n or 1))
    return plan


def answer_status(text: str, cited: list) -> str:
    text = text or ""
    if not cited and REFUSAL_RE.search(text[:400]):
        return "refused"
    if not cited and len(text.strip()) < MIN_CHARS:
        return "empty"
    return "answered"


def compile_brand_patterns(brands: list[dict]) -> list[dict]:
    compiled = []
    for b in brands:
        word_boundary = set(a.lower() for a in b.get("word_boundary_aliases", []))
        patterns = []
        for alias in b.get("aliases", [b["name"]]):
            al = alias.strip()
            if not al:
                continue
            esc = re.escape(al)
            if al.lower() in word_boundary or len(al) <= 5:
                pat = re.compile(rf"(?<![a-z0-9]){esc}(?![a-z0-9])", re.I)
            else:
                pat = re.compile(rf"(?<![a-z0-9]){esc}(?![a-z0-9])", re.I)
            patterns.append(pat)
        compiled.append(b | {"_patterns": patterns, "_domain": b["domain"].lower()})
    return compiled


def match_brand_in_text(text: str, brand: dict) -> int | None:
    """Return earliest character offset where brand is mentioned in text, or None."""
    best: int | None = None
    for pat in brand["_patterns"]:
        m = pat.search(text)
        if m and (best is None or m.start() < best):
            best = m.start()
    return best


def extract_primary_slots(text: str, listed_names: list[str]) -> list[str]:
    """Extract bolded bullet/table/heading names that represent shortlisted recommendations."""
    slots: list[str] = []
    for item in listed_names or []:
        s = item.strip()
        if s and s not in slots:
            slots.append(s)
    for m in BOLD_ITEM_RE.finditer(text or ""):
        s = m.group(1).strip(" :`*")
        if s and s not in slots:
            slots.append(s)
    for m in HEADING_ITEM_RE.finditer(text or ""):
        s = m.group(1).strip(" :`*")
        if s and s not in slots:
            slots.append(s)
    return slots


def score_answer(ans: dict, brands: list[dict]) -> dict:
    """Score one AI answer across all tracked brands without storing raw answer text."""
    text = ans.get("text") or ""
    cited = ans.get("cited") or []
    cited_sites = {str(p.get("site") or "").lower().removeprefix("www.") for p in cited if p.get("site")}
    status = answer_status(text, cited)
    slots = extract_primary_slots(text, ans.get("names") or [])

    present: list[str] = []
    recommended: list[str] = []
    first_pos: dict[str, int] = {}
    slot_rank: dict[str, int] = {}

    if status == "answered":
        for b in brands:
            bid = b["id"]
            pos = match_brand_in_text(text, b)
            cited_hit = b["_domain"] in cited_sites
            if pos is not None or cited_hit:
                present.append(bid)
                if pos is not None:
                    first_pos[bid] = pos

            # Check if brand appears as a shortlisted/bolded recommendation
            for idx, slot in enumerate(slots):
                if match_brand_in_text(slot, b) is not None:
                    recommended.append(bid)
                    slot_rank[bid] = idx
                    break

    first_pick: str | None = None
    if slot_rank:
        first_pick = min(slot_rank, key=lambda bid: slot_rank[bid])
    elif first_pos:
        first_pick = min(first_pos, key=lambda bid: first_pos[bid])

    return {
        "question_id": ans["question_id"],
        "engine": ans["engine"],
        "sample": ans.get("sample", 0),
        "status": status,
        "present": sorted(set(present)),
        "recommended": sorted(set(recommended)),
        "first_pick": first_pick,
        "cited_jasonzhu": bool(ans.get("cited_you")),
        "named_jasonzhu": bool(ans.get("named_you")),
    }


def build_report(
    cfg: dict,
    scored_rows: list[dict],
    plan: dict[str, int],
    issue: str,
    run_date: str,
    cost_usd: float,
    errors_count: int,
    left_out_count: int,
) -> dict:
    valid_rows = [r for r in scored_rows if r["status"] == "answered"]
    total_valid = len(valid_rows)
    engines_present = [e for e in ENGINE_ORDER if e in plan]

    # Per-engine valid counts
    engine_valid_counts = {
        e: sum(1 for r in valid_rows if r["engine"] == e) for e in engines_present
    }

    # Brand totals
    presence_count: Counter[str] = Counter()
    rec_count: Counter[str] = Counter()
    first_count: Counter[str] = Counter()
    engine_presence: dict[str, Counter[str]] = defaultdict(Counter)
    engine_rec: dict[str, Counter[str]] = defaultdict(Counter)

    for r in valid_rows:
        e = r["engine"]
        for bid in r["present"]:
            presence_count[bid] += 1
            engine_presence[bid][e] += 1
        for bid in r["recommended"]:
            rec_count[bid] += 1
            engine_rec[bid][e] += 1
        if r["first_pick"]:
            first_count[r["first_pick"]] += 1

    total_brand_presences = sum(presence_count.values()) or 1

    # Question coverage (at least half of valid answers for that question mention the brand)
    q_ids = [q["id"] for q in cfg["questions"]]
    by_q: dict[str, list[dict]] = defaultdict(list)
    for r in valid_rows:
        by_q[r["question_id"]].append(r)

    brand_rankings = []
    for b in cfg["brands"]:
        bid = b["id"]
        pres = presence_count[bid]
        rec = rec_count[bid]
        fp = first_count[bid]

        q_covered = 0
        for qid in q_ids:
            qrows = by_q.get(qid, [])
            if qrows and sum(1 for r in qrows if bid in r["present"]) * 2 >= len(qrows):
                q_covered += 1

        by_engine = {}
        for e in engines_present:
            en = engine_valid_counts[e]
            ep = engine_presence[bid][e]
            er = engine_rec[bid][e]
            by_engine[e] = {
                "presence_count": ep,
                "valid_answers": en,
                "presence_pct": round((ep / en) * 100, 1) if en else 0.0,
                "recommended_pct": round((er / en) * 100, 1) if en else 0.0,
            }

        brand_rankings.append(
            {
                "id": bid,
                "name": b["name"],
                "domain": b["domain"],
                "is_mor": b.get("is_mor", ""),
                "presence_count": pres,
                "presence_pct": round((pres / total_valid) * 100, 1) if total_valid else 0.0,
                "recommended_count": rec,
                "recommended_pct": round((rec / total_valid) * 100, 1) if total_valid else 0.0,
                "first_pick_count": fp,
                "first_pick_pct": round((fp / total_valid) * 100, 1) if total_valid else 0.0,
                "share_of_voice_pct": round((pres / total_brand_presences) * 100, 1),
                "questions_covered": q_covered,
                "questions_total": len(q_ids),
                "by_engine": by_engine,
                "real_world": b.get("real_world") or None,
            }
        )

    # Sort primarily by presence_pct desc, then recommended_pct desc, then first_pick_pct desc
    brand_rankings.sort(
        key=lambda x: (x["presence_pct"], x["recommended_pct"], x["first_pick_pct"]),
        reverse=True,
    )

    # Per-question × engine matrix (top brands + status per tracked brand)
    brand_name_map = {b["id"]: b["name"] for b in cfg["brands"]}
    question_matrix = []
    for q in cfg["questions"]:
        qid = q["id"]
        qrows = by_q.get(qid, [])
        engines_cell = {}
        for e in engines_present:
            erows = [r for r in qrows if r["engine"] == e]
            # For each tracked brand on this (q, engine): "recommended" | "mentioned" | "absent"
            brand_states = {}
            top_list_counts: Counter[str] = Counter()
            for r in erows:
                for bid in r["recommended"]:
                    top_list_counts[bid] += 2
                for bid in r["present"]:
                    top_list_counts[bid] += 1
            for b in cfg["brands"]:
                bid = b["id"]
                rec_hits = sum(1 for r in erows if bid in r["recommended"])
                pres_hits = sum(1 for r in erows if bid in r["present"])
                if rec_hits > 0:
                    brand_states[bid] = "recommended"
                elif pres_hits > 0:
                    brand_states[bid] = "mentioned"
                else:
                    brand_states[bid] = "absent"

            top_brands = [
                brand_name_map[bid]
                for bid, _ in top_list_counts.most_common(3)
            ]
            engines_cell[e] = {
                "valid_answers": len(erows),
                "top_brands": top_brands,
                "brand_states": brand_states,
            }

        question_matrix.append(
            {
                "id": qid,
                "category": q["category"],
                "category_label": q["category_label"],
                "question": q["question"],
                "engines": engines_cell,
            }
        )

    jasonzhu_cited = sum(1 for r in valid_rows if r["cited_jasonzhu"])
    jasonzhu_named = sum(1 for r in valid_rows if r["named_jasonzhu"])

    return {
        "slug": cfg["slug"],
        "issue": issue,
        "date": run_date,
        "title": cfg["title"],
        "subtitle": cfg["subtitle"],
        "datasets": cfg.get("datasets", {}),
        "methodology": {
            "questions_count": len(q_ids),
            "engines": [
                {
                    "id": e,
                    "label": ENGINE_LABELS.get(e, e),
                    "samples_per_question": plan[e],
                    "valid_answers": engine_valid_counts[e],
                }
                for e in engines_present
            ],
            "total_answers_attempted": len(scored_rows),
            "total_valid_answers": total_valid,
            "errors": errors_count,
            "left_out": left_out_count,
            "cost_usd": round(cost_usd, 4),
            "location": "US (English, logged-out)",
            "jasonzhu_cited_answers": jasonzhu_cited,
            "jasonzhu_named_answers": jasonzhu_named,
        },
        "rankings": brand_rankings,
        "questions": question_matrix,
    }


def write_csv(report: dict, out_csv: Path) -> None:
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    engines = [e["id"] for e in report["methodology"]["engines"]]
    headers = [
        "rank",
        "platform",
        "domain",
        "merchant_of_record",
        "ai_presence_pct",
        "ai_recommended_pct",
        "ai_first_pick_pct",
        "share_of_voice_pct",
        "questions_covered_of_20",
        *[f"{e}_presence_pct" for e in engines],
        "real_new_sellers_since_2025",
        "real_ai_product_share_pct",
        "real_fee_20usd_taken",
    ]
    with out_csv.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(headers)
        for idx, b in enumerate(report["rankings"], start=1):
            rw = b.get("real_world") or {}
            w.writerow(
                [
                    idx,
                    b["name"],
                    b["domain"],
                    b["is_mor"],
                    b["presence_pct"],
                    b["recommended_pct"],
                    b["first_pick_pct"],
                    b["share_of_voice_pct"],
                    b["questions_covered"],
                    *[b["by_engine"].get(e, {}).get("presence_pct", 0.0) for e in engines],
                    rw.get("new_sellers_since_2025", ""),
                    rw.get("ai_product_share_pct", ""),
                    rw.get("fee_20usd_taken", ""),
                ]
            )


def history_entry(report: dict, board: str) -> dict:
    """往期文件里的一期：只留页面「往期对比」要用的数（每家的出现率、推荐名单率、首推率）和这期的 CSV 存档地址。
    board = 题库所在目录名（payments-mor），存档 CSV 在 ops/geo/indexes/<board>/<board>-answer-index-<期>.csv（工作流这么存的）。"""
    m = report["methodology"]
    return {
        "issue": report["issue"],
        "date": report["date"],
        "total_valid_answers": m["total_valid_answers"],
        "engines": [e["id"] for e in m["engines"]],
        "csv": f"https://github.com/zhuyansen/jasonzhu.ai/blob/main/ops/geo/indexes/{board}/{board}-answer-index-{report['issue']}.csv",
        "brands": [
            {"id": r["id"], "name": r["name"], "presence_pct": r["presence_pct"],
             "recommended_pct": r["recommended_pct"], "first_pick_pct": r["first_pick_pct"]}
            for r in report["rankings"]
        ],
    }


def upsert_history(path: Path, report: dict, board: str) -> None:
    """把这一期写进往期文件：同一期重跑就替换，按期数排序（页面按这个顺序一期一列）。"""
    data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"slug": report["slug"], "issues": []}
    issues = [i for i in data.get("issues") or [] if i.get("issue") != report["issue"]] + [history_entry(report, board)]
    data["issues"] = sorted(issues, key=lambda i: i["issue"])
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def refuse_reason(report: dict, plan: dict[str, int], n_questions: int) -> str | None:
    """采样不够就不发布，线上保留上一期。和 ops/geo/leaderboard_build.py 的 refuse_reason 同一个规矩
    （2026-12-05 起；起因是 12-03 月榜那次 360 次请求全报错，照样提交了全 0 的空榜）。"""
    m = report["methodology"]
    valid = int(m.get("total_valid_answers") or 0)
    expected = n_questions * sum(int(v) for v in plan.values())
    if valid == 0:
        return "0 条有效回答"
    if expected and valid * 2 < expected:
        return f"有效回答 {valid} 条，不到预期 {expected} 条的一半"
    for e in m.get("engines") or []:
        exp_e = n_questions * int(plan.get(e["id"], 0))
        if exp_e and int(e.get("valid_answers") or 0) * 2 < exp_e:
            return f"{e.get('label') or e['id']} 只有 {e.get('valid_answers') or 0} 条有效回答，不到它那份 {exp_e} 条的一半"
    if not any(r.get("presence_count") for r in report.get("rankings") or []):
        return "回答里一个品牌都没提到"
    return None


def load_env_key_if_missing() -> None:
    if os.environ.get("AISA_API_KEY"):
        return
    fallback = Path("/Users/zhuyansen/content/mkfast-app/.env")
    if fallback.exists():
        m = re.search(r"^AISA_API_KEY=(.+)$", fallback.read_text(encoding="utf-8"), re.M)
        if m:
            os.environ["AISA_API_KEY"] = m.group(1).strip().strip("\"'")


def main(argv: list[str] | None = None) -> int:
    if "--selftest" in (sys.argv[1:] if argv is None else argv):
        return selftest()
    ap = argparse.ArgumentParser(description="Run a monthly AI Answer Index using backlink_guard.asked")
    ap.add_argument("--config", required=True, help="Path to questions.json")
    ap.add_argument(
        "--engines",
        default="chatgpt:2,perplexity:2,gemini_app:2,ai_mode:2",
        help="Engine:samples comma list",
    )
    ap.add_argument("--max-usd", type=float, default=2.0, help="Hard USD cap")
    ap.add_argument("--issue", default="", help="Issue tag, e.g. 2026-11")
    ap.add_argument("--limit", type=int, default=0, help="Only run first N questions (testing)")
    ap.add_argument("--fresh", action="store_true", help="Bypass 7-day local cache")
    ap.add_argument("--out-json", required=True, help="Public aggregated JSON path")
    ap.add_argument("--out-csv", default="", help="Public CSV path (for Zenodo)")
    ap.add_argument("--full", default="", help="Private full answers JSON path (outside git)")
    ap.add_argument("--rescore-from", default="", help="Re-score an existing --full JSON without calling APIs")
    ap.add_argument("--workers", type=int, default=6, help="Concurrent API workers for backlink_guard.asked")
    ap.add_argument("--latest-json", default="", help="Also write the same report here (the page imports the latest issue from it)")
    ap.add_argument("--history-json", default="", help="Add (or replace) this issue in the past-issues file the page compares months with")
    ap.add_argument("--selftest", action="store_true", help="Run offline checks and exit (needs no other flags)")
    args = ap.parse_args(argv)

    cfg = json.loads(Path(args.config).read_text(encoding="utf-8"))
    if args.limit > 0:
        cfg["questions"] = cfg["questions"][: args.limit]
    compiled_brands = compile_brand_patterns(cfg["brands"])
    by_text = {" ".join(q["question"].split()): q for q in cfg["questions"]}

    now_cst = datetime.now(CST)
    run_date = now_cst.strftime("%Y-%m-%d")
    issue = args.issue or now_cst.strftime("%Y-%m")
    plan = parse_engines(args.engines)

    if args.rescore_from:
        raw = json.loads(Path(args.rescore_from).read_text(encoding="utf-8"))
        answers = raw.get("answers", [])
        cost_usd = float(raw.get("cost_usd", 0.0))
        errors = raw.get("errors", [])
        left_out = raw.get("left_out", [])
        if raw.get("engines"):
            # 本脚本 --full 存的是 {引擎: 轮次}；leaderboard_build.py run-aisa --raw-out 存的是引擎列表 + rounds
            eng = raw["engines"]
            plan = {e: int(raw.get("rounds") or 2) for e in eng} if isinstance(eng, list) else {k: int(v) for k, v in eng.items()}
    else:
        load_env_key_if_missing()
        if not os.environ.get("AISA_API_KEY") and not os.environ.get("DATAFORSEO_B64"):
            raise SystemExit("Neither DATAFORSEO_B64 nor AISA_API_KEY is set.")

        bg_path = Path("/Users/zhuyansen/content/backlink-guard")
        if bg_path.exists() and str(bg_path) not in sys.path:
            sys.path.insert(0, str(bg_path))
        from backlink_guard import asked as bg
        bg.WORKERS = max(1, args.workers)
        # 配了 DATAFORSEO_B64 就直连 DataForSEO（同一套接口，不经 AIsa），见 ops/geo/dfs_direct.py
        sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
        from dfs_direct import use_dataforseo_direct
        if use_dataforseo_direct():
            print("Sampling DataForSEO directly (not through AIsa)", file=sys.stderr, flush=True)

        questions_text = [" ".join(q["question"].split()) for q in cfg["questions"]]
        spent_micro = 0
        answers = []
        errors = []
        left_out = []

        for n in sorted(set(plan.values()), reverse=True):
            engines = [e for e, k in plan.items() if k == n]
            cap = args.max_usd - spent_micro / 1e6
            if cap <= 0:
                left_out += [f"{e} (budget exhausted)" for e in engines]
                continue
            print(
                f"Querying {engines} × {len(questions_text)} questions × {n} sample(s) (workers={bg.WORKERS}, cap ${cap:.2f})...",
                file=sys.stderr,
                flush=True,
            )
            res = bg.asked(
                OWN,
                questions_text,
                names=NAMES,
                engines=engines,
                samples=n,
                max_usd=cap,
                fresh=args.fresh,
            )
            spent_micro += res["cost"]
            answers += res["answers"]
            errors += res["errors"]
            left_out += res["left_out"]

        cost_usd = spent_micro / 1e6
        answers = [
            x | {"question_id": by_text[" ".join(x["question"].split())]["id"]}
            for x in answers
            if " ".join(x["question"].split()) in by_text
        ]

        if args.full:
            Path(args.full).parent.mkdir(parents=True, exist_ok=True)
            Path(args.full).write_text(
                json.dumps(
                    {
                        "issue": issue,
                        "date": run_date,
                        "engines": plan,
                        "cost_usd": round(cost_usd, 4),
                        "errors": errors,
                        "left_out": left_out,
                        "answers": answers,
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )

    scored_rows = [score_answer(ans, compiled_brands) for ans in answers]
    report = build_report(
        cfg=cfg,
        scored_rows=scored_rows,
        plan=plan,
        issue=issue,
        run_date=run_date,
        cost_usd=cost_usd,
        errors_count=len(errors),
        left_out_count=len(left_out),
    )

    why = refuse_reason(report, plan, len(cfg["questions"]))
    if why:
        print(f"[拒绝发布] {cfg['slug']} {issue}：{why}。不写 JSON、不写 CSV，线上保留上一期。", file=sys.stderr, flush=True)
        return 2

    out_json = Path(args.out_json)
    out_json.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    out_json.write_text(body, encoding="utf-8")
    if args.latest_json:
        Path(args.latest_json).parent.mkdir(parents=True, exist_ok=True)
        Path(args.latest_json).write_text(body, encoding="utf-8")
    if args.history_json:
        upsert_history(Path(args.history_json), report, Path(args.config).resolve().parent.name)

    if args.out_csv:
        write_csv(report, Path(args.out_csv))

    m = report["methodology"]
    print(
        f"\n=== {cfg['slug']} ({issue}) ===\n"
        f"Valid answers: {m['total_valid_answers']}/{m['total_answers_attempted']} "
        f"(errors={m['errors']}, left_out={m['left_out']}, cost=${m['cost_usd']:.2f})\n"
        f"jasonzhu.ai cited={m['jasonzhu_cited_answers']}, named={m['jasonzhu_named_answers']}\n"
    )
    print(f"{'Rank':<4} {'Platform':<20} {'Presence':>9} {'Shortlist':>10} {'FirstPick':>10} {'SOV':>7} {'Q/20':>5}")
    print("-" * 70)
    for i, b in enumerate(report["rankings"], start=1):
        print(
            f"{i:<4} {b['name']:<20} {b['presence_pct']:>8.1f}% {b['recommended_pct']:>9.1f}% "
            f"{b['first_pick_pct']:>9.1f}% {b['share_of_voice_pct']:>6.1f}% {b['questions_covered']:>5}"
        )
    return 0


def selftest() -> int:
    """离线自测：用真题库拼假回答，走 --rescore-from 这条路（月度工作流用的就是它）。"""
    import tempfile

    cfg_path = Path(__file__).resolve().parent / "payments-mor" / "questions.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    tail = " Both handle global sales tax as merchant of record; the choice mostly depends on fees, payout countries and how much tax work you want to hand off." * 2

    def raw_file(td: str, name: str, engines: list[str], text: str, rounds: int = 2) -> str:
        answers = [
            {"question": q["question"], "question_id": q["id"], "engine": e, "sample": i, "text": text, "cited": [], "names": []}
            for q in cfg["questions"] for e in engines for i in range(1, rounds + 1)
        ]
        path = Path(td) / name
        # 和 leaderboard_build.py run-aisa --raw-out 一样的结构：引擎列表 + rounds
        path.write_text(json.dumps({"board": "payments-mor", "period": "2026-12", "engines": engines, "rounds": rounds,
                                    "cost_usd": 0.1, "errors": [], "left_out": [], "answers": answers}), encoding="utf-8")
        return str(path)

    with tempfile.TemporaryDirectory() as td:
        out = lambda n: str(Path(td) / n)
        base = ["--config", str(cfg_path), "--issue", "2026-12"]
        good = raw_file(td, "good.json", ["chatgpt", "perplexity"], "Top picks:\n1. **Paddle** — MoR.\n2. **Stripe** — PSP." + tail)
        rc = main(base + ["--rescore-from", good, "--out-json", out("ok.json"), "--latest-json", out("latest.json"), "--out-csv", out("ok.csv"),
                          "--history-json", out("history.json")])
        assert rc == 0, rc
        # 往期文件：同一期重跑是替换不是追加，下一期按期数排在后面
        main(base + ["--rescore-from", good, "--out-json", out("ok.json"), "--history-json", out("history.json")])
        main(["--config", str(cfg_path), "--issue", "2027-01", "--rescore-from", good, "--out-json", out("jan.json"), "--history-json", out("history.json")])
        hist = json.loads(Path(out("history.json")).read_text(encoding="utf-8"))
        assert [i["issue"] for i in hist["issues"]] == ["2026-12", "2027-01"], hist["issues"]
        assert hist["issues"][0]["brands"][0].keys() >= {"id", "presence_pct", "recommended_pct", "first_pick_pct"}
        assert hist["issues"][0]["csv"].endswith("/payments-mor/payments-mor-answer-index-2026-12.csv")
        rep = json.loads(Path(out("ok.json")).read_text(encoding="utf-8"))
        assert Path(out("latest.json")).read_text(encoding="utf-8") == Path(out("ok.json")).read_text(encoding="utf-8")
        assert Path(out("ok.csv")).exists()
        assert rep["methodology"]["total_valid_answers"] == 80, rep["methodology"]["total_valid_answers"]
        by = {r["id"]: r for r in rep["rankings"]}
        assert by["paddle"]["presence_pct"] == 100.0 and by["paddle"]["first_pick_pct"] == 100.0 and by["stripe"]["recommended_pct"] == 100.0

        refused = {
            "回答全是空的": raw_file(td, "empty.json", ["chatgpt", "perplexity"], ""),
            "没有品牌被提到": raw_file(td, "nobrand.json", ["chatgpt", "perplexity"], "It depends on your situation." + tail),
        }
        # 一个引擎全挂：计划里有 perplexity，回答里只有 chatgpt
        half = json.loads(Path(good).read_text(encoding="utf-8"))
        half["answers"] = [a for a in half["answers"] if a["engine"] == "chatgpt"]
        Path(out("half.json")).write_text(json.dumps(half), encoding="utf-8")
        refused["一个引擎全挂"] = out("half.json")
        for label, path in refused.items():
            target = out(f"refused-{len(label)}.json")
            rc = main(base + ["--rescore-from", path, "--out-json", target, "--latest-json", out("latest-refused.json"),
                              "--history-json", out("history-refused.json")])
            assert rc == 2, (label, rc)
            assert not Path(target).exists() and not Path(out("latest-refused.json")).exists() and not Path(out("history-refused.json")).exists(), \
                f"{label}：拒绝了还写了文件"
    print("run_answer_index selftest ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
