#!/usr/bin/env python3
"""月度 AI 可见度公开榜单提取器（支持选题 A「收款/MoR」与选题 B「中国出海 AI 工具」）。

设计原则（吸收 GrowthX AI CheckThat.ai + daydream AI Visibility Leaderboard 最佳实践）：
  1. 多轮采样抗噪：聚合本月多份周度 panel-full.json 或多轮实时采样 JSON，输出：
     - mention_rate_pct（品牌提及率）
     - cited_rate_pct（品牌官网直引率）
     - first_mention_rate_pct（答案中首个推荐品牌占比）
     - ci95_low / ci95_high（Wilson 95% 置信区间）
     - round_min_pct / round_max_pct（跨轮次/跨周最小-最大波动区间，透明展示 59% 单日抽样噪声）
  2. 绝对克制护栏（Self-Rank Guard）：关联品牌/自家站点自动标注 `is_affiliated: true`，默认只排第三方赛道品牌，绝不把自己排第一。
  3. 隐私合规：仅把聚合统计写入公开仓库 `src/generated/ai-visibility-leaderboard.json` 与 `public/data/ai-visibility/*.csv`，
     原始 AI 回答文本与付费接口原始日志绝不进入公开仓库（仅可写本地 `--raw-out /Users/zhuyansen/出海/specs/...`）。
  4. 零伪造红线：未喂入真实采样文件时，自动导出 `status: "awaiting_first_run"` 骨架（不含任何假数字），页面透明展示题库与方法论原型。
  5. 采样失败不覆盖线上（2026-12-05 起）：有效回答为 0、少于预期的一半、任何一个引擎少于它那份的一半、或者没有一个品牌被提到，
     run-aisa / run-live 都不写 JSON 和 CSV、以 2 退出，线上保留上一期已发布的数据。aggregate 没有「预期」，
     拿上一期已发布的回答数当参照，少于一半就拒绝（确实要发就加 --allow-smaller）。init-skeleton 不会把已发布的榜改成空骨架。
     「有效回答」和周面板（panel_run.py 的 status_of）同一个口径：空白、过短又没引用的、被安全过滤拒答的都不算，也不进分母。

用法：
  python3 ops/geo/leaderboard_build.py --selftest
  # 初始化原型骨架（零假数据，生成 src/generated/ai-visibility-leaderboard.json + CSV 模板）
  python3 ops/geo/leaderboard_build.py init-skeleton
  # 用 1–4 份真实 panel-full.json 聚合出真实月榜（选题 A 或选题 B）
  python3 ops/geo/leaderboard_build.py aggregate --board payments-mor --period 2026-11 --inputs /tmp/panel-full-w1.json /tmp/panel-full-w2.json
  # 针对独立题库（如选题 B）跑预算封顶的多轮实时采样（默认 3 轮，预算上限 --max-usd 0.60）
  python3 ops/geo/leaderboard_build.py run-live --board china-ai-global --period 2026-11 --rounds 3 --max-usd 0.60 --raw-out /Users/zhuyansen/出海/specs/lb-china-ai-raw-2026-11.json
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import os
import re
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
CONFIG_DIR = ROOT / "ops" / "geo" / "leaderboard-configs"
OUT_JSON = ROOT / "src" / "generated" / "ai-visibility-leaderboard.json"
OUT_CSV_DIR = ROOT / "public" / "data" / "ai-visibility"
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
SITE = "https://jasonzhu.ai"


def wilson_ci95(hits: int, n: int) -> tuple[float, float]:
    """计算二项比例的 Wilson 95% 置信区间（返回 0–100 百分比，保留 1 位小数）。"""
    if n <= 0:
        return 0.0, 0.0
    z = 1.959963984540054
    p = hits / n
    denom = 1.0 + (z * z) / n
    center = (p + (z * z) / (2.0 * n)) / denom
    half = (z * math.sqrt((p * (1.0 - p) + (z * z) / (4.0 * n)) / n)) / denom
    lo = max(0.0, (center - half) * 100.0)
    hi = min(100.0, (center + half) * 100.0)
    return round(lo, 1), round(hi, 1)


def host_of(url: str) -> str:
    try:
        h = (urllib.parse.urlsplit(url).hostname or "").lower()
        return h[4:] if h.startswith("www.") else h
    except Exception:
        return ""


def compile_brand_patterns(brands: list[dict[str, Any]]) -> list[dict[str, Any]]:
    compiled = []
    for b in brands:
        pats = []
        for alias in b.get("aliases") or [b["name"]]:
            a = alias.strip()
            if not a:
                continue
            # 英文短词使用严格词边界，避免误命中子串（例如 polar 命中 bipolar）
            esc = re.escape(a)
            pats.append(re.compile(rf"(?<![A-Za-z0-9]){esc}(?![A-Za-z0-9])", re.I))
        domains = {d.lower().lstrip("www.") for d in (b.get("domains") or [])}
        compiled.append({**b, "_pats": pats, "_domains": domains})
    return compiled


def find_first_pos(text: str, pats: list[re.Pattern[str]]) -> int | None:
    best: int | None = None
    for pat in pats:
        m = pat.search(text)
        if m:
            pos = m.start()
            if best is None or pos < best:
                best = pos
    return best


def normalize_answers(raw_obj: Any, source_label: str) -> list[dict[str, Any]]:
    """兼容 panel-full.json（answers / rows）与 leaderboard_build run-live 的原始采样结构。"""
    rows = raw_obj if isinstance(raw_obj, list) else (raw_obj.get("answers") or raw_obj.get("rows") or [])
    out: list[dict[str, Any]] = []
    for r in rows:
        if not isinstance(r, dict):
            continue
        qid = str(r.get("question_id") or r.get("id") or "").strip()
        engine = str(r.get("engine") or "unknown").strip().lower()
        text = str(r.get("answer") or r.get("text") or r.get("content") or r.get("response") or "")
        round_key = f"{source_label}#s{r.get('sample', r.get('round', 0))}"
        cited_hosts: set[str] = set()
        for c in r.get("cited") or r.get("citations") or []:
            u = c.get("url") if isinstance(c, dict) else str(c)
            h = host_of(u)
            if h:
                cited_hosts.add(h)
        out.append({
            "question_id": qid,
            "engine": engine,
            "round_key": round_key,
            "text": text,
            "cited_hosts": cited_hosts,
        })
    return out


# 和 ops/geo/panel_run.py 的 status_of 同一个口径：没有任何引用、正文又短于 MIN_CHARS 的，或者被安全过滤拒答的，不算有效回答
MIN_CHARS = 200
REFUSAL = re.compile(r"safety (filters?|checks?)|can(no|['’])t help with that|unable to (help|assist) with", re.I)


def is_valid_answer(r: dict[str, Any]) -> bool:
    """接口返回成功但正文是空的（上游抓取失败时会这样）也会变成一行回答，这种不能算进样本。"""
    if r.get("cited_hosts"):
        return True
    text = r.get("text") or ""
    return len(text) >= MIN_CHARS and not REFUSAL.search(text[:400])


def aggregate_board(
    config: dict[str, Any],
    raw_records: list[dict[str, Any]],
    period: str,
    prev_board: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """按榜单配置聚合多轮回答，计算推荐率、官网直引率、首位率、95% CI、跨轮波动区间与环比变化。"""
    allowed_qids = {q["id"] for q in config.get("questions") or []}
    prefixes = tuple(config.get("question_filter_prefixes") or [])

    matched = [
        r for r in raw_records
        if ((r["question_id"] in allowed_qids) or (prefixes and r["question_id"].startswith(prefixes))) and is_valid_answer(r)
    ]
    brands = compile_brand_patterns(config.get("brands") or [])
    affiliated_set = {x.lower() for x in (config.get("affiliated_brands") or [])}

    prev_rates: dict[str, float] = {}
    prev_period = ""
    prev_engines: list[str] = []
    if prev_board and prev_board.get("status") == "published":
        if prev_board.get("period") != period:
            prev_period = str(prev_board.get("period") or "")
            prev_engines = list((prev_board.get("methodology") or {}).get("engines") or [])
            for r in prev_board.get("rankings") or []:
                prev_rates[r["brand_id"]] = float(r.get("mention_rate_pct") or 0.0)
        else:
            # 同一期重跑（比如上次一张榜没采到、手动再跑一次）：环比对的是历史里更早的那一期，不能丢
            older = sorted((h for h in prev_board.get("history") or [] if h.get("period") and h["period"] < period), key=lambda h: h["period"])
            if older:
                prev_period = str(older[-1]["period"])
                prev_engines = list(older[-1].get("engines") or [])
                prev_rates = {k: float(v or 0.0) for k, v in (older[-1].get("top_rates") or {}).items()}

    n_total = len(matched)
    engines = sorted({r["engine"] for r in matched})
    # 两期问的引擎不一样，推荐率不能直接比，不算环比（china-ai-global 11 月只问了 Perplexity，12 月起问 4 个引擎）
    mom_note = ""
    if prev_rates and prev_engines and n_total > 0 and sorted(set(prev_engines)) != engines:
        mom_note = (f"上一期（{prev_period}）问的是 {', '.join(sorted(set(prev_engines)))}，这一期是 {', '.join(engines)}，"
                    "引擎不同，推荐率不能直接比，不算环比")
        prev_rates, prev_period = {}, ""
    answers_by_engine = {e: sum(1 for r in matched if r["engine"] == e) for e in engines}
    rounds = sorted({r["round_key"] for r in matched})
    qids_covered = sorted({r["question_id"] for r in matched})

    # 统计每个品牌的总体 / 分引擎 / 分轮次命中
    mentions: dict[str, int] = defaultdict(int)
    citations: dict[str, int] = defaultdict(int)
    first_picks: dict[str, int] = defaultdict(int)
    by_engine_hits: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    by_engine_total: dict[str, int] = defaultdict(int)
    by_round_hits: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    by_round_total: dict[str, int] = defaultdict(int)

    for rec in matched:
        eng = rec["engine"]
        rk = rec["round_key"]
        by_engine_total[eng] += 1
        by_round_total[rk] += 1

        # 找出所有命中品牌及其首次出现位置（判断 First-Mention 首位推荐）
        positions: list[tuple[int, str]] = []
        for b in brands:
            bid = b["id"]
            pos = find_first_pos(rec["text"], b["_pats"])
            domain_hit = any(
                h == d or h.endswith("." + d)
                for h in rec["cited_hosts"]
                for d in b["_domains"]
            )
            if pos is not None or domain_hit:
                mentions[bid] += 1
                by_engine_hits[bid][eng] += 1
                by_round_hits[bid][rk] += 1
            if domain_hit:
                citations[bid] += 1
            if pos is not None:
                positions.append((pos, bid))
        if positions:
            positions.sort(key=lambda x: x[0])
            first_picks[positions[0][1]] += 1

    rankings: list[dict[str, Any]] = []
    for b in brands:
        bid = b["id"]
        m_cnt = mentions[bid]
        c_cnt = citations[bid]
        f_cnt = first_picks[bid]
        m_pct = round((m_cnt / n_total) * 100.0, 1) if n_total else 0.0
        c_pct = round((c_cnt / n_total) * 100.0, 1) if n_total else 0.0
        f_pct = round((f_cnt / n_total) * 100.0, 1) if n_total else 0.0
        ci_lo, ci_hi = wilson_ci95(m_cnt, n_total)

        round_pcts = [
            round((by_round_hits[bid].get(rk, 0) / by_round_total[rk]) * 100.0, 1)
            for rk in rounds
            if by_round_total[rk] > 0
        ]
        r_min = min(round_pcts) if round_pcts else 0.0
        r_max = max(round_pcts) if round_pcts else 0.0

        eng_breakdown = {
            e: round((by_engine_hits[bid].get(e, 0) / by_engine_total[e]) * 100.0, 1)
            for e in engines
            if by_engine_total[e] > 0
        }
        is_aff = (bid.lower() in affiliated_set) or any(d in affiliated_set for d in b["_domains"])
        mom_delta = round(m_pct - prev_rates[bid], 1) if (n_total > 0 and bid in prev_rates) else None
        rankings.append({
            "brand_id": bid,
            "name": b["name"],
            "origin": b.get("origin", "global_incumbent"),
            "category": b.get("category", ""),
            "domains": b.get("domains") or [],
            "is_affiliated": is_aff,
            "mentions": m_cnt,
            "mention_rate_pct": m_pct,
            "mom_delta": mom_delta,
            "ci95_low": ci_lo,
            "ci95_high": ci_hi,
            "round_min_pct": r_min,
            "round_max_pct": r_max,
            "cited_rate_pct": c_pct,
            "first_mention_rate_pct": f_pct,
            "by_engine": eng_breakdown,
        })

    # 按推荐率降序，再按首位推荐率与官网直引率排序；关联品牌强制后置披露，绝不自吹第一
    rankings.sort(key=lambda x: (x["is_affiliated"], -x["mention_rate_pct"], -x["first_mention_rate_pct"], -x["cited_rate_pct"], x["name"]))
    for idx, row in enumerate(rankings, start=1):
        row["rank"] = idx

    # 保留最近 12 个月的历史快照摘要（用于跨月环比追踪）
    history = list((prev_board or {}).get("history") or [])
    if n_total > 0:
        snap = {
            "period": period,
            "total_answers": n_total,
            "engines": engines,
            "top_rates": {r["brand_id"]: r["mention_rate_pct"] for r in rankings},
        }
        history = [h for h in history if h.get("period") != period]
        history.append(snap)
        history = history[-12:]

    return {
        "id": config["id"],
        "status": "published" if n_total > 0 else "awaiting_first_run",
        "period": period,
        "prev_period": prev_period,
        # 这张榜自己的更新日期。文件顶上的 generated_at 是哪张榜一更新就变，页面的 dateModified 用这个
        "updated_at": datetime.now(timezone(timedelta(hours=8))).date().isoformat() if n_total > 0 else None,
        "title_en": config["title_en"],
        "title_zh": config["title_zh"],
        "subtitle_en": config["subtitle_en"],
        "subtitle_zh": config["subtitle_zh"],
        "cadence": config.get("cadence", "monthly"),
        "methodology": {
            "frozen_questions": len(config.get("questions") or []),
            "questions_sampled": len(qids_covered),
            "total_answers": n_total,
            "rounds": len(rounds),
            "engines": engines,
            "answers_by_engine": answers_by_engine,
            **({"mom_note": mom_note} if mom_note else {}),
            "self_rank_policy": "Affiliated domains/products are disclosed and excluded from #1 self-promotion.",
            "noise_disclosure": "AI recommendations vary up to ~50-60% across single-day runs; we publish Wilson 95% CI and cross-round min-max spread.",
        },
        "questions_preview": config.get("questions") or [],
        "rankings": rankings,
        "history": history,
        "csv_path": f"/data/ai-visibility/{config['id']}.csv",
    }


def write_board_csv(board: dict[str, Any], out_dir: Path = OUT_CSV_DIR) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    p = out_dir / f"{board['id']}.csv"
    fieldnames = [
        "period", "status", "rank", "brand_id", "name", "origin", "category",
        "mention_rate_pct", "ci95_low", "ci95_high", "round_min_pct", "round_max_pct",
        "cited_rate_pct", "first_mention_rate_pct", "total_answers", "rounds", "is_affiliated",
    ]
    with p.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        for r in board["rankings"]:
            w.writerow({
                "period": board["period"],
                "status": board["status"],
                "rank": r["rank"],
                "brand_id": r["brand_id"],
                "name": r["name"],
                "origin": r["origin"],
                "category": r["category"],
                "mention_rate_pct": r["mention_rate_pct"],
                "ci95_low": r["ci95_low"],
                "ci95_high": r["ci95_high"],
                "round_min_pct": r["round_min_pct"],
                "round_max_pct": r["round_max_pct"],
                "cited_rate_pct": r["cited_rate_pct"],
                "first_mention_rate_pct": r["first_mention_rate_pct"],
                "total_answers": board["methodology"]["total_answers"],
                "rounds": board["methodology"]["rounds"],
                "is_affiliated": r["is_affiliated"],
            })
    return p


def load_all_configs(cfg_dir: Path | None = None) -> dict[str, dict[str, Any]]:
    out = {}
    for p in sorted((cfg_dir or CONFIG_DIR).glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        out[d["id"]] = d
    return out


def save_generated(boards: dict[str, dict[str, Any]], out_json: Path = OUT_JSON) -> None:
    now_iso = datetime.now(timezone(timedelta(hours=8))).date().isoformat()
    payload = {
        "schema_version": 1,
        "generated_at": now_iso,
        "license": "CC BY 4.0",
        "boards": [boards[k] for k in sorted(boards.keys())],
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_existing_boards(out_json: Path | None = None) -> dict[str, dict[str, Any]]:
    """文件不存在才返回空。解析不了（截断、带合并冲突标记）就报错停住：
    以前这里吞掉异常当成「没有榜」，一张榜正常发布时会把另一张写成空骨架。"""
    out_json = out_json or OUT_JSON
    if not out_json.exists():
        return {}
    data = json.loads(out_json.read_text(encoding="utf-8"))
    return {b["id"]: b for b in data.get("boards") or []}


# 有效回答不到预期的一半，就当这次采样失败
MIN_COVERAGE = 0.5


def refuse_reason(
    board: dict[str, Any],
    expected_answers: int = 0,
    expected_per_engine: dict[str, int] | None = None,
) -> str | None:
    """这一期的采样够不够格写进公开榜单。够格返回 None，不够返回原因。

    2026-12-03 的月度任务里 AIsa 那边 360 次请求全部报错、0 条有效回答，脚本照样把结果写成
    `awaiting_first_run` 的空壳并提交，线上 11 月已发布的两张榜被清成 0.0%（/geo 首屏直接显示「#1 Canva · 0.0%」）。
    上游出错必须停住，不能把 0 条当成一期新数据。

    分引擎也要够：ChatGPT 和 Gemini App 走的是 AIsa 同一个抓取产品，它一挂就是两个引擎同时没数，
    总数刚好一半能过线，榜单却只剩两个引擎。和周面板标 incomplete 的规则一样，任何一个引擎少于它那份的一半就拒绝；
    确实只想用剩下的引擎发，就在工作流的 engines 里把挂掉的去掉再跑，页面上的方法说明会跟着变。"""
    m = board["methodology"]
    n = int(m["total_answers"])
    if n == 0:
        return "一条有效回答都没有"
    if expected_answers and n < expected_answers * MIN_COVERAGE:
        return f"有效回答只有 {n} 条，不到预期 {expected_answers} 条的一半"
    got = m.get("answers_by_engine") or {}
    for engine, expected in sorted((expected_per_engine or {}).items()):
        if expected and int(got.get(engine, 0)) < expected * MIN_COVERAGE:
            return f"{engine} 只有 {int(got.get(engine, 0))} 条有效回答，不到它预期 {expected} 条的一半"
    if not any(r.get("mentions") for r in board.get("rankings") or []):
        return f"{n} 条回答里没有一个品牌被提到（多半是回答被截断、被拒答，或者题目和品牌表对不上）"
    return None


def publish_board(
    configs: dict[str, dict[str, Any]],
    board: dict[str, Any],
    expected_answers: int = 0,
    out_json: Path | None = None,
    out_csv_dir: Path | None = None,
    expected_per_engine: dict[str, int] | None = None,
) -> Path | None:
    """把一张榜写进公开 JSON 和 CSV；采样不够格时什么都不写，返回 None（调用方以 2 退出）。"""
    out_json = out_json or OUT_JSON
    out_csv_dir = out_csv_dir or OUT_CSV_DIR
    why = refuse_reason(board, expected_answers, expected_per_engine)
    if why:
        prev = load_existing_boards(out_json).get(board["id"]) or {}
        kept = f"线上保留 {prev.get('period')} 那一期" if prev.get("status") == "published" else "线上原样不动"
        print(f"[拒绝发布] {board['id']} {board['period']}：{why}。不写 JSON、不写 CSV，{kept}。", flush=True)
        return None
    boards = load_existing_boards(out_json)
    for cid, c in configs.items():
        if cid not in boards:
            boards[cid] = aggregate_board(c, [], period=board["period"])
    boards[board["id"]] = board
    save_generated(boards, out_json)
    if (configs.get(board["id"]) or {}).get("write_csv") is False:
        # 这张榜的公开 CSV 由别的脚本出（payments-mor：run_answer_index.py，列不一样），这里不覆盖
        return out_csv_dir / f"{board['id']}.csv"
    return write_board_csv(board, out_csv_dir)


def error_summary(errors: list[Any]) -> str:
    """报错按引擎和 HTTP 状态码计数。不打报错原文：上游返回的错误正文会被拼进去，
    里面可能带账号、余额之类的信息，而 Actions 日志是公开的（原文在加密存档里）。"""
    counts: dict[str, int] = defaultdict(int)
    for e in errors:
        text = str(e)
        engine = text.split(" ", 1)[0] if " " in text else "?"
        code = re.search(r"HTTP (\d{3})", text)
        counts[f"{engine} {code.group(1) if code else '其他'}"] += 1
    return "，".join(f"{k} × {v}" for k, v in sorted(counts.items(), key=lambda kv: -kv[1])) or "无"


def load_env_key(name: str) -> str:
    if os.environ.get(name):
        return os.environ[name]
    for p in (Path.home() / ".claude" / ".env", ROOT / ".env.local", ROOT / ".env"):
        if not p.exists():
            continue
        for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if s and not s.startswith("#") and "=" in s:
                k, v = s.split("=", 1)
                if k.strip() == name:
                    return v.strip().strip('"').strip("'")
    return ""


def openrouter_sample(api_key: str, model: str, question: str, retries: int = 3) -> dict[str, Any]:
    import time

    payload = {
        "model": model,
        "messages": [{"role": "user", "content": question}],
        "max_tokens": 700,
        "temperature": 0.2,
    }
    body_bytes = json.dumps(payload).encode("utf-8")
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(
                OPENROUTER_URL,
                method="POST",
                data=body_bytes,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": SITE,
                    "X-Title": "jasonzhu-ai-visibility-index",
                },
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            msg = (data.get("choices") or [{}])[0].get("message") or {}
            usage = data.get("usage") or {}
            cites = []
            for c in data.get("citations") or []:
                cites.append(c if isinstance(c, str) else c.get("url", ""))
            for ann in msg.get("annotations") or []:
                uc = ann.get("url_citation") or {}
                if uc.get("url"):
                    cites.append(uc["url"])
            return {
                "text": msg.get("content") or "",
                "citations": [c for c in cites if c],
                "cost_usd": float(usage.get("cost") or 0.0),
            }
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(1.5 * attempt)
    raise RuntimeError(f"OpenRouter failed after {retries} retries: {last_err}")


def cmd_run_live(args: argparse.Namespace) -> int:
    from concurrent.futures import ThreadPoolExecutor, as_completed

    configs = load_all_configs()
    if args.board not in configs:
        raise SystemExit(f"未知榜单 ID: {args.board}（可选：{', '.join(configs.keys())}）")
    cfg = configs[args.board]
    api_key = load_env_key("OPENROUTER_API_KEY")
    if not api_key:
        raise SystemExit("缺少 OPENROUTER_API_KEY（检查环境变量或 ~/.claude/.env）")

    models = [m.strip() for m in args.models.split(",") if m.strip()]
    jobs = [
        (rnd, model, q)
        for rnd in range(1, args.rounds + 1)
        for model in models
        for q in cfg["questions"]
    ]
    total_cost = 0.0
    errors = 0
    raw_answers: list[dict[str, Any]] = []

    def _run_one(job: tuple[int, str, dict[str, Any]]) -> dict[str, Any]:
        rnd, model, q = job
        res = openrouter_sample(api_key, model, q["question"])
        return {
            "question_id": q["id"],
            "engine": model.split("/")[0],
            "model": model,
            "round": rnd,
            "text": res["text"],
            "citations": res["citations"],
            "cost_usd": res["cost_usd"],
        }

    # 分批并发（每批 4 路），既提速 4 倍又能精确卡住 --max-usd 预算上限
    batch_size = max(1, min(args.workers, 6))
    for i in range(0, len(jobs), batch_size):
        if total_cost >= args.max_usd:
            print(f"[budget] 达到预算上限 ${total_cost:.4f} >= ${args.max_usd:.2f}，停止采样", flush=True)
            break
        batch = jobs[i : i + batch_size]
        with ThreadPoolExecutor(max_workers=batch_size) as ex:
            futs = [ex.submit(_run_one, j) for j in batch]
            for f in as_completed(futs):
                try:
                    item = f.result()
                    total_cost += item.pop("cost_usd", 0.0)
                    raw_answers.append(item)
                except Exception as exc:
                    errors += 1
                    print(f"[warn] 单题采样失败（已跳过）: {exc}", flush=True)
        print(
            f"[{args.board}] 进度 {min(i + batch_size, len(jobs))}/{len(jobs)} | 成功 {len(raw_answers)} | 失败 {errors} | 累计 ${total_cost:.4f}",
            flush=True,
        )

    if args.raw_out:
        rp = Path(args.raw_out)
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(
            json.dumps(
                {"board": args.board, "period": args.period, "cost_usd": round(total_cost, 4), "errors": errors, "answers": raw_answers},
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"已将原始采样写入本地（不进公开库）：{rp}", flush=True)

    normalized = normalize_answers(raw_answers, source_label="live")
    board = aggregate_board(cfg, normalized, period=args.period, prev_board=load_existing_boards(OUT_JSON).get(args.board))
    per_engine: dict[str, int] = defaultdict(int)
    for _, model, _ in jobs:
        per_engine[model.split("/")[0]] += 1
    csv_p = publish_board(configs, board, expected_answers=len(jobs), expected_per_engine=dict(per_engine))
    if csv_p is None:
        print(f"[{args.board}] 采样失败 {errors} 次，花费=${total_cost:.4f}", flush=True)
        return 2
    print(f"完成实时采样聚合：{args.board}，样本={board['methodology']['total_answers']}，花费=${total_cost:.4f}，CSV={csv_p}", flush=True)
    return 0


def cmd_run_aisa(args: argparse.Namespace) -> int:
    """使用仓库标准 backlink-guard（AIsa）跑 4 引擎多轮采样：ChatGPT + Gemini App + Google AI Mode + Perplexity。"""
    try:
        from backlink_guard import asked as bg
    except ImportError:
        raise SystemExit('缺少 backlink-guard：pip install "backlink-guard>=0.12,<0.13"')
    # 配了 DATAFORSEO_B64 就直连 DataForSEO（同一套接口，不经 AIsa；AIsa 余额 11-30 前后见底），见 ops/geo/dfs_direct.py
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from dfs_direct import use_dataforseo_direct
    if use_dataforseo_direct():
        print("采样直连 DataForSEO（不经 AIsa）", flush=True)

    configs = load_all_configs()
    if args.board not in configs:
        raise SystemExit(f"未知榜单 ID: {args.board}（可选：{', '.join(configs.keys())}）")
    cfg = configs[args.board]
    qs = cfg["questions"]
    # 轮次：命令行没给就用榜单配置里的（payments-mor 2 轮，和 11 月那期一样；没写的默认 3 轮）
    rounds = int(args.rounds or cfg.get("rounds") or 3)
    by_text = {q["question"]: q for q in qs}
    engines = [e.strip() for e in args.engines.split(",") if e.strip()]
    unknown = [e for e in engines if e not in bg.ENGINES]
    if unknown:
        raise SystemExit(f"backlink-guard 不支持这些引擎：{unknown}")

    res = bg.asked(
        "jasonzhu.ai",
        [q["question"] for q in qs],
        names=["Jason Zhu", "JasonZhu.AI"],
        engines=engines,
        samples=rounds,
        max_usd=args.max_usd,
        fresh=True,
    )
    spent_usd = round(float(res.get("cost") or 0.0) / 1e6, 4)
    answers = [x | {"question_id": by_text[x["question"]]["id"]} for x in (res.get("answers") or []) if x.get("question") in by_text]
    errors = res.get("errors") or []
    left_out = res.get("left_out") or []

    if args.raw_out:
        rp = Path(args.raw_out)
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(
            json.dumps(
                {
                    "board": args.board,
                    "period": args.period,
                    "engines": engines,
                    "rounds": rounds,
                    "cost_usd": spent_usd,
                    "errors": errors,
                    "left_out": left_out,
                    "answers": answers,
                },
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )
        print(f"已将原始采样写入临时文件（加密存档，绝不进公开库）：{rp}", flush=True)

    normalized = normalize_answers(answers, source_label="aisa")
    board = aggregate_board(cfg, normalized, period=args.period, prev_board=load_existing_boards(OUT_JSON).get(args.board))
    csv_p = publish_board(
        configs,
        board,
        expected_answers=len(qs) * len(engines) * rounds,
        expected_per_engine={e: len(qs) * rounds for e in engines},
    )
    if csv_p is None:
        print(f"[{args.board}] 报错 {len(errors)} 条（{error_summary(errors)}）| 没问的 {len(left_out)} | 花费 ${spent_usd:.4f}", flush=True)
        return 2
    print(
        f"完成 4 引擎采样聚合：{args.board} | 引擎={','.join(board['methodology']['engines'])} "
        f"| 样本={board['methodology']['total_answers']} | 报错={len(errors)} | 花费=${spent_usd:.4f} | CSV={csv_p}",
        flush=True,
    )
    return 0


def cmd_aggregate(args: argparse.Namespace) -> int:
    """用本地的采样文件聚合一期。没有「预期回答数」，拿上一期已发布的回答数当参照，少于一半就拒绝（--allow-smaller 跳过）。"""
    configs = load_all_configs()
    if args.board not in configs:
        raise SystemExit(f"未知榜单 ID: {args.board}")
    all_recs: list[dict[str, Any]] = []
    for idx, inp in enumerate(args.inputs, start=1):
        raw = json.loads(Path(inp).read_text(encoding="utf-8"))
        all_recs.extend(normalize_answers(raw, source_label=f"f{idx}"))
    prev = load_existing_boards(OUT_JSON).get(args.board)
    board = aggregate_board(configs[args.board], all_recs, period=args.period, prev_board=prev)
    reference = 0
    if prev and prev.get("status") == "published" and not getattr(args, "allow_smaller", False):
        reference = int((prev.get("methodology") or {}).get("total_answers") or 0)
    csv_p = publish_board(configs, board, expected_answers=reference)
    if csv_p is None:
        if reference:
            print(f"（参照的是已发布的 {prev.get('period')} 那一期：{reference} 条。确实要发更小的样本，加 --allow-smaller）", flush=True)
        return 2
    print(f"聚合完成：{args.board}（{board['status']}，样本={board['methodology']['total_answers']}），输出 {OUT_JSON} 与 {csv_p}")
    return 0


def cmd_init_skeleton(configs: dict[str, dict[str, Any]], period: str) -> int:
    """给还没有数据的榜写零假数据骨架；已经发布过的榜原样保留。"""
    boards = load_existing_boards(OUT_JSON)
    made = []
    for cid, cfg in configs.items():
        if (boards.get(cid) or {}).get("status") == "published":
            print(f"{cid} 已有发布的数据（{boards[cid].get('period')}），不改成空骨架")
            continue
        b = aggregate_board(cfg, [], period=period)
        boards[cid] = b
        write_board_csv(b, OUT_CSV_DIR)
        made.append(cid)
    save_generated(boards, OUT_JSON)
    print(f"已初始化 {len(made)} 个榜单零假数据骨架：{OUT_JSON}")
    return 0


def selftest() -> int:
    lo, hi = wilson_ci95(6, 10)
    assert 25.0 < lo < 35.0 and 80.0 < hi < 90.0, (lo, hi)

    cfg = {
        "id": "test-board",
        "title_en": "Test Board",
        "title_zh": "测试榜",
        "subtitle_en": "Sub",
        "subtitle_zh": "副标题",
        "affiliated_brands": ["jasonzhu.ai"],
        "question_filter_prefixes": ["q-"],
        "questions": [{"id": "q-1", "category": "MoR", "question": "Best MoR?"}],
        "brands": [
            {"id": "paddle", "name": "Paddle", "origin": "global_incumbent", "category": "MoR", "domains": ["paddle.com"], "aliases": ["paddle"]},
            {"id": "creem", "name": "Creem", "origin": "challenger", "category": "MoR", "domains": ["creem.io"], "aliases": ["creem"]},
            {"id": "polar", "name": "Polar", "origin": "challenger", "category": "MoR", "domains": ["polar.sh"], "aliases": ["polar"]},
        ],
    }
    raw = normalize_answers([
        {"question_id": "q-1", "engine": "chatgpt", "sample": 1, "text": "Paddle is the top choice, followed by Creem. Note: bipolar is unrelated.", "cited": [{"url": "https://www.paddle.com/pricing"}]},
        {"question_id": "q-1", "engine": "perplexity", "sample": 2, "text": "Creem and Paddle both work well for AI SaaS.", "cited": [{"url": "https://creem.io/fees"}]},
    ], source_label="w1")
    board = aggregate_board(cfg, raw, period="2026-11")
    assert board["status"] == "published"
    by_id = {r["brand_id"]: r for r in board["rankings"]}
    # Polar must NOT match "bipolar"!
    assert by_id["polar"]["mentions"] == 0, by_id["polar"]
    assert by_id["paddle"]["mention_rate_pct"] == 100.0
    assert by_id["paddle"]["cited_rate_pct"] == 50.0
    assert by_id["paddle"]["first_mention_rate_pct"] == 50.0
    assert by_id["creem"]["first_mention_rate_pct"] == 50.0
    assert by_id["paddle"]["round_min_pct"] == 100.0 and by_id["paddle"]["round_max_pct"] == 100.0

    # Verify MoM delta computation（两期同样的引擎才算环比，见下面「引擎不一样」那条）
    board_dec = aggregate_board(cfg, raw, period="2026-12", prev_board=board)
    assert board_dec["prev_period"] == "2026-11"
    dec_by_id = {r["brand_id"]: r for r in board_dec["rankings"]}
    assert dec_by_id["paddle"]["mom_delta"] == 0.0
    assert len(board_dec["history"]) == 2

    # 空采样、采样不到一半都不许发布；已发布的那一期原样留在文件里（2026-12-03 事故）
    import tempfile

    assert refuse_reason(board) is None
    empty = aggregate_board(cfg, [], period="2026-12", prev_board=board)
    assert empty["status"] == "awaiting_first_run" and refuse_reason(empty) == "一条有效回答都没有"
    assert refuse_reason(board_dec, expected_answers=12) is not None  # 1 条 / 预期 12 条
    assert refuse_reason(board, expected_answers=4) is None           # 2 条 / 预期 4 条，刚好一半
    with tempfile.TemporaryDirectory() as td:
        tj, tc = Path(td) / "lb.json", Path(td) / "csv"
        assert publish_board({cfg["id"]: cfg}, board, out_json=tj, out_csv_dir=tc) is not None
        before = tj.read_text(encoding="utf-8")
        assert publish_board({cfg["id"]: cfg}, empty, out_json=tj, out_csv_dir=tc) is None
        assert tj.read_text(encoding="utf-8") == before, "空采样改动了已发布的榜单文件"
        kept = load_existing_boards(tj)[cfg["id"]]
        assert kept["status"] == "published" and kept["period"] == "2026-11"
        assert "2026-11,published" in (tc / "test-board.csv").read_text(encoding="utf-8")

    # 重演 12-03 和几种更隐蔽的坏情况：run-aisa 以 2 退出时，已发布的 JSON / CSV 一个字节都不能变
    import sys
    import types

    global OUT_JSON, OUT_CSV_DIR, CONFIG_DIR
    saved = (OUT_JSON, OUT_CSV_DIR, CONFIG_DIR, sys.modules.get("backlink_guard"))
    long_tail = " Both handle global sales tax as merchant of record, and the choice mostly depends on fees and payout countries." * 2
    with tempfile.TemporaryDirectory() as td:
        try:
            OUT_JSON, OUT_CSV_DIR, CONFIG_DIR = Path(td) / "lb.json", Path(td) / "csv", Path(td) / "cfg"
            CONFIG_DIR.mkdir()
            (CONFIG_DIR / "test-board.json").write_text(json.dumps(cfg), encoding="utf-8")
            assert publish_board({cfg["id"]: cfg}, board) is not None

            def snapshot() -> tuple[str, str]:
                return OUT_JSON.read_text(encoding="utf-8"), (OUT_CSV_DIR / "test-board.csv").read_text(encoding="utf-8")

            def fake_guard(answers: list[dict[str, Any]], errors: list[str]) -> types.ModuleType:
                pkg, mod = types.ModuleType("backlink_guard"), types.ModuleType("backlink_guard.asked")
                mod.ENGINES = {"chatgpt": {}, "perplexity": {}}
                mod.asked = lambda *a, **k: {"cost": 0, "answers": answers, "errors": errors, "left_out": []}
                pkg.asked = mod
                return pkg

            def answers(engines: tuple[str, ...], text: str) -> list[dict[str, Any]]:
                return [{"question": "Best MoR?", "engine": e, "sample": i, "text": text, "cited": []} for e in engines for i in (1, 2, 3)]

            ns = argparse.Namespace(board="test-board", period="2026-12", rounds=3, engines="chatgpt,perplexity", max_usd=1.0, raw_out="")
            refused = {
                # 12-03 原样：每个请求都报错（backlink-guard 的 errors 是「引擎 “问题”: 报错」这样的字符串）
                "全部报错": fake_guard([], ["chatgpt “Best MoR?”: HTTP 402: insufficient balance"] * 6),
                # 接口返回成功、正文是空的
                "回答全是空的": fake_guard(answers(("chatgpt", "perplexity"), ""), []),
                # 一个引擎全挂（ChatGPT 和 Gemini App 共用一个抓取产品，会一起挂）：总数刚好一半，但 perplexity 是 0
                "一个引擎全挂": fake_guard(answers(("chatgpt",), "Paddle and Creem are the usual picks." + long_tail), []),
                # 回答都在，但一个品牌都没提到
                "没有品牌被提到": fake_guard(answers(("chatgpt", "perplexity"), "It depends on your situation." + long_tail), []),
            }
            for label, guard in refused.items():
                before = snapshot()
                sys.modules["backlink_guard"] = guard
                assert cmd_run_aisa(ns) == 2, label
                assert snapshot() == before, f"{label}：改动了已发布的 JSON 或 CSV"

            # 正常的一期：写出 12 月，环比对 11 月。混进 2 条空回答，它们既不算样本也不进分母
            blanks = [{"question": "Best MoR?", "engine": "chatgpt", "sample": 9, "text": "", "cited": []}] * 2
            sys.modules["backlink_guard"] = fake_guard(answers(("chatgpt", "perplexity"), "Paddle and Creem are the usual picks." + long_tail) + blanks, [])
            assert cmd_run_aisa(ns) == 0
            dec = load_existing_boards(OUT_JSON)["test-board"]
            assert dec["status"] == "published" and dec["period"] == "2026-12" and dec["prev_period"] == "2026-11"
            assert dec["methodology"]["total_answers"] == 6 and dec["methodology"]["answers_by_engine"] == {"chatgpt": 3, "perplexity": 3}
            assert [h["period"] for h in dec["history"]] == ["2026-11", "2026-12"] and dec["updated_at"]
            assert {r["brand_id"]: r["mention_rate_pct"] for r in dec["rankings"]}["paddle"] == 100.0, "空回答进了分母"

            # 同一期再跑一次：环比仍然对 11 月，不能丢
            assert cmd_run_aisa(ns) == 0
            again = load_existing_boards(OUT_JSON)["test-board"]
            assert again["prev_period"] == "2026-11", again["prev_period"]
            assert {r["brand_id"]: r["mom_delta"] for r in again["rankings"]}["paddle"] == 0.0

            # aggregate：样本比上一期已发布的少一半以上就拒绝，--allow-smaller 才发
            one = Path(td) / "one.json"
            one.write_text(json.dumps({"answers": [{"question_id": "q-1", "engine": "chatgpt", "sample": 1, "text": "Paddle." + long_tail, "cited": []}]}), encoding="utf-8")
            before = snapshot()
            agg = argparse.Namespace(board="test-board", period="2027-01", inputs=[str(one)], allow_smaller=False)
            assert cmd_aggregate(agg) == 2 and snapshot() == before
            agg.allow_smaller = True
            assert cmd_aggregate(agg) == 0 and load_existing_boards(OUT_JSON)["test-board"]["period"] == "2027-01"

            # init-skeleton 不动已发布的榜（逐字节比）
            before = snapshot()
            assert cmd_init_skeleton({cfg["id"]: cfg}, "2027-02") == 0
            assert snapshot()[1] == before[1], "init-skeleton 改了已发布的 CSV"
            assert load_existing_boards(OUT_JSON)["test-board"] == json.loads(before[0])["boards"][0], "init-skeleton 改了已发布的榜"

            # 已发布的文件坏了（截断、合并冲突标记）就报错停住，不当成「没有榜」
            OUT_JSON.write_text(before[0][: len(before[0]) // 2], encoding="utf-8")
            try:
                load_existing_boards(OUT_JSON)
                raise AssertionError("坏掉的 JSON 被当成了没有榜")
            except json.JSONDecodeError:
                pass

            # 日志里只有计数，不出现上游的报错原文
            summary = error_summary(["chatgpt “Best MoR?”: HTTP 402: balance 0.13 acct_8812", "perplexity “x”: timed out"])
            assert summary == "chatgpt 402 × 1，perplexity 其他 × 1", summary

            # 轮次不给就用榜单配置里的 rounds；配置写了 write_csv: false 的榜不写 CSV（payments-mor 的 CSV 由 run_answer_index.py 出）
            OUT_JSON.write_text(before[0], encoding="utf-8")  # 上面那步故意截断过，换回完好的
            cfg2 = {**cfg, "id": "csvless", "rounds": 2, "write_csv": False}
            (CONFIG_DIR / "csvless.json").write_text(json.dumps(cfg2), encoding="utf-8")
            seen: dict[str, Any] = {}

            def counting_guard(n_per_engine: int) -> types.ModuleType:
                pkg = fake_guard([], [])
                def fake_asked(*a: Any, **k: Any) -> dict[str, Any]:
                    seen["samples"] = k.get("samples")
                    rows = [{"question": "Best MoR?", "engine": e, "sample": i, "text": "Paddle and Creem are the usual picks." + long_tail, "cited": []}
                            for e in ("chatgpt", "perplexity") for i in range(1, n_per_engine + 1)]
                    return {"cost": 0, "answers": rows, "errors": [], "left_out": []}
                pkg.asked.asked = fake_asked
                return pkg

            ns2 = argparse.Namespace(board="csvless", period="2026-12", rounds=None, engines="chatgpt,perplexity", max_usd=1.0, raw_out="")
            sys.modules["backlink_guard"] = counting_guard(2)
            assert cmd_run_aisa(ns2) == 0 and seen["samples"] == 2, seen
            csvless = load_existing_boards(OUT_JSON)["csvless"]
            assert csvless["methodology"]["total_answers"] == 4 and not (OUT_CSV_DIR / "csvless.csv").exists()
            # 配置 2 轮时只回来 1 轮：每个引擎刚好是预期的一半 → 照样发布（拒绝的门槛是少于一半）
            sys.modules["backlink_guard"] = counting_guard(1)
            assert cmd_run_aisa(ns2) == 0
        finally:
            OUT_JSON, OUT_CSV_DIR, CONFIG_DIR = saved[:3]
            if saved[3] is None:
                sys.modules.pop("backlink_guard", None)
            else:
                sys.modules["backlink_guard"] = saved[3]

    # 两期问的引擎不一样（11 月只有 perplexity，12 月 chatgpt+perplexity）：不算环比，写明原因
    nov_only_pplx = aggregate_board(cfg, [r for r in normalize_answers([{"question_id": "q-1", "engine": "perplexity", "sample": 1, "text": "Paddle is the usual pick." + " filler words" * 30, "cited": []}], "x")], period="2026-11")
    two_engines = aggregate_board(cfg, normalize_answers([{"question_id": "q-1", "engine": e, "sample": 1, "text": "Paddle is the usual pick." + " filler words" * 30, "cited": []} for e in ("chatgpt", "perplexity")], "y"), period="2026-12", prev_board=nov_only_pplx)
    assert two_engines["prev_period"] == "" and all(r["mom_delta"] is None for r in two_engines["rankings"]), "引擎不同还算了环比"
    assert "不算环比" in two_engines["methodology"]["mom_note"]

    # Verify real configs load cleanly
    real_cfgs = load_all_configs()
    assert "payments-mor" in real_cfgs and "china-ai-global" in real_cfgs
    # 收款榜和 11 月发布的那期同一套题：20 题、16 家、2 轮，题号和 ops/geo/indexes/payments-mor/questions.json 一致
    pm = real_cfgs["payments-mor"]
    idx = json.loads((ROOT / "ops" / "geo" / "indexes" / "payments-mor" / "questions.json").read_text(encoding="utf-8"))
    assert len(pm["questions"]) == 20 and len(pm["brands"]) == 16 and pm["rounds"] == 2 and pm["write_csv"] is False
    assert [q["id"] for q in pm["questions"]] == [q["id"] for q in idx["questions"]]
    assert [" ".join(q["question"].split()) for q in pm["questions"]] == [" ".join(q["question"].split()) for q in idx["questions"]]
    assert sorted(b["id"] for b in pm["brands"]) == sorted(b["id"].replace("_", "-") for b in idx["brands"])
    print("leaderboard_build selftest ok")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="月度 AI 可见度公开榜单聚合与实时采样脚本")
    ap.add_argument("--selftest", action="store_true")
    sub = ap.add_subparsers(dest="cmd")

    sk = sub.add_parser("init-skeleton", help="用冻结题库与品牌表初始化零假数据的原型骨架")
    sk.add_argument("--period", default=datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m"))

    ag = sub.add_parser("aggregate", help="从 1–N 份本地 panel-full.json 聚合公开榜单 JSON 与 CSV")
    ag.add_argument("--board", required=True, help="榜单 ID（payments-mor 或 china-ai-global）")
    ag.add_argument("--period", required=True, help="期数 YYYY-MM")
    ag.add_argument("--inputs", nargs="+", required=True, help="本地 panel-full.json 文件路径列表")
    ag.add_argument("--allow-smaller", action="store_true", help="样本比上一期已发布的少一半以上也照样发布")

    lv = sub.add_parser("run-live", help="通过 OpenRouter 跑预算封顶的多轮实时采样并聚合")
    lv.add_argument("--board", required=True)
    lv.add_argument("--period", default=datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m"))
    lv.add_argument("--rounds", type=int, default=3)
    lv.add_argument("--models", default="perplexity/sonar")
    lv.add_argument("--workers", type=int, default=4, help="并发数（默认 4，最多 6）")
    lv.add_argument("--max-usd", type=float, default=0.60)
    lv.add_argument("--raw-out", default="", help="原始回答本地保存路径（务必存 specs/ 或 /tmp，绝不进公开库）")

    ai = sub.add_parser("run-aisa", help="通过 backlink-guard（AIsa）跑 4 引擎多轮采样并聚合（月度 GitHub Actions 默认用）")
    ai.add_argument("--board", required=True)
    ai.add_argument("--period", default=datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m"))
    ai.add_argument("--rounds", type=int, default=None, help="每题每引擎采样几轮（不给就用榜单配置里的 rounds，再没有是 3）")
    ai.add_argument("--engines", default="chatgpt,gemini_app,ai_mode,perplexity")
    ai.add_argument("--max-usd", type=float, default=1.50)
    ai.add_argument("--raw-out", default="", help="原始回答临时保存路径（供加密上传 Release，绝不进公开库）")

    args = ap.parse_args()
    if args.selftest:
        return selftest()
    if args.cmd == "init-skeleton":
        return cmd_init_skeleton(load_all_configs(), args.period)
    if args.cmd == "aggregate":
        return cmd_aggregate(args)
    if args.cmd == "run-live":
        return cmd_run_live(args)
    if args.cmd == "run-aisa":
        return cmd_run_aisa(args)
    ap.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
