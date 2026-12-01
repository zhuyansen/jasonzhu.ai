#!/usr/bin/env python3
"""爬虫诊断行（2026-12-01 起，总文档 8.1 第 6 条）：AI 回答问题时现抓本站的次数，实体主页和内容页分开看。诊断，不算效果。

读 Supabase 视图 public.ai_crawler_all（经 crawler_db.py：CI 有 SUPABASE_SERVICE_KEY 走 REST，本机回退 supabase db query）。
只算「用户触发」那一类爬虫（ChatGPT-User、Claude-User、Perplexity-User、ExaUser、MistralAI-User……），状态 200–399。
先去掉三样，再分两类：
  1. 首页的固定抓取：ChatGPT-User（IP 在 OpenAI 范围里）抓根地址「/」，每天 31–37 次、全天均匀，像定时任务，不是真人提问。
     整条去掉（同一天偶尔混在里面的真人提问也一起去掉了，每天至多几次）。/en、/zh 不受影响。
  2. 我们自己测 llms.txt 的那几次：2026-11-19、21、22 的 ChatGPT-User /llms.txt（8 次）。
  3. 面板自己运行的时段（geo-panel 工作流每次运行的开始到结束，gh 查得到时）：面板让 ChatGPT 答题，它会来读本站。
     只能去掉 2026-11-26 13:35 UTC 之后的（新表逐条有时间）；之前是 GEOInflow 按天汇总导入的，去不掉，表里写明。
  llms.txt、robots.txt、sitemap、图片、json 这类不是页面的文件另记一个数，不进两类。
实体主页：首页（/、/en、/zh）、关于页、研究页（/research 本身）、联系页。其余页面都算内容页。
窗口按 UTC 日：截止日（不含，默认北京时间今天）往前 7 天、30 天。

公开文件只有计数和本站路径（ops/geo/panel/crawler-diag-<日期>.json），没有 IP、User-Agent 原文、精确时间。

用法：
  python3 ops/geo/crawler_diag.py --selftest
  python3 ops/geo/crawler_diag.py run                                   # 最近 7 天、30 天，打印
  python3 ops/geo/crawler_diag.py run --until 2026-12-07 --public auto --section /tmp/crawl.md
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

GEO = Path(__file__).resolve().parent
sys.path.insert(0, str(GEO))
import crawler_db as db  # noqa: E402

PANEL = GEO / "panel"
WINDOWS = (7, 30)
CST = timezone(timedelta(hours=8))
ENTITY = {"/", "/about", "/research", "/contact"}
LLMS_TEST_DAYS = {"2026-11-19", "2026-11-21", "2026-11-22"}
NOT_PAGE = re.compile(r"\.(txt|json|xml|png|jpe?g|webp|gif|svg|ico|pdf|css|js|md|csv|map|woff2?)$", re.I)
TOP = 8


def page_key(path: str) -> str:
    """去掉参数、末尾斜杠和 /zh、/en 前缀：/en/about/ → /about，/zh → /。"""
    p = (path or "/").split("?")[0].split("#")[0].rstrip("/") or "/"
    p = re.sub(r"^/(zh|en)(?=/|$)", "", p) or "/"
    return p


def classify(row: dict, panel_spans: list[tuple[datetime, datetime]]) -> str:
    """一行 → home_fixed / llms_test / panel / not_page / entity / content。"""
    bot, path, day = row["bot"], row["path"] or "/", str(row["day"])[:10]
    if bot == "ChatGPT-User" and row.get("verified") and path == "/":
        return "home_fixed"
    if bot == "ChatGPT-User" and path.rstrip("/") == "/llms.txt" and day in LLMS_TEST_DAYS:
        return "llms_test"
    if row.get("origin") == "hits" and row.get("ts"):
        t = datetime.fromisoformat(str(row["ts"]).replace("Z", "+00:00"))
        if any(a <= t < b for a, b in panel_spans):
            return "panel"
    if NOT_PAGE.search(path.split("?")[0]):
        return "not_page"
    return "entity" if page_key(path) in ENTITY else "content"


def tally(rows: list[dict], panel_spans: list[tuple[datetime, datetime]]) -> dict:
    kinds, bots, pages = Counter(), defaultdict(Counter), defaultdict(Counter)
    for r in rows:
        k, n = classify(r, panel_spans), int(r["n"])
        kinds[k] += n
        if k in ("entity", "content"):
            bots[k][r["bot"]] += n
            pages[k][page_key(r["path"])] += n
    return {"all": sum(kinds.values()), "removed": {k: kinds[k] for k in ("home_fixed", "llms_test", "panel")},
            "not_page": kinds["not_page"], "entity": kinds["entity"], "content": kinds["content"],
            "entity_bots": dict(bots["entity"].most_common()), "content_bots": dict(bots["content"].most_common()),
            "entity_pages": dict(pages["entity"].most_common(TOP)), "content_pages": dict(pages["content"].most_common(TOP))}


def fetch(start: date, end: date) -> list[dict]:
    """[start, end) 的用户触发抓取，状态 200–399。新表逐条（带时间），旧表按天。"""
    sql = ("select day, origin, bot, verified, path, case when origin = 'hits' then t end as ts, sum(n) as n "
           "from public.ai_crawler_all where bot_type = '用户触发' and status between 200 and 399 "
           f"and day >= {db.lit(str(start))}::date and day < {db.lit(str(end))}::date group by 1, 2, 3, 4, 5, 6")
    return db.query(sql)


def panel_spans() -> list[tuple[datetime, datetime]] | None:
    try:
        import read_vs_cited as rvc
    except Exception:
        return None
    return rvc.panel_runs(datetime(2026, 11, 1, tzinfo=timezone.utc), datetime.now(timezone.utc))


def lines(doc: dict) -> list[str]:
    out = [f"## 爬虫诊断：AI 回答时现抓本站（截到 {doc['until']}，UTC 日；诊断，不算效果）", "",
           "用户触发的爬虫（ChatGPT-User、Claude-User、Perplexity-User 等），状态 200–399。去掉首页的固定抓取（ChatGPT-User 每天约 35 次抓「/」）、"
           "我们自己测 llms.txt 的 8 次" + ("、面板自己运行的时段" if doc["panel_spans_known"] else "（面板运行时段这次查不到，没去掉）")
           + "；面板时段只能去掉 11-26 之后的。实体主页 = 首页、关于、研究、联系，其余页面算内容页。", "",
           "| 窗口 | 全部 | 去掉：首页固定抓取 | 去掉：测 llms.txt | 去掉：面板时段 | 非页面文件 | 实体主页 | 内容页 |",
           "|---|---|---|---|---|---|---|---|"]
    for w, t in doc["windows"].items():
        r = t["removed"]
        out.append(f"| 近 {w} 天 | {t['all']} | {r['home_fixed']} | {r['llms_test']} | {r['panel']} | {t['not_page']} | "
                   f"{t['entity']} | {t['content']} |")
    for w, t in doc["windows"].items():
        fmt = lambda d: "、".join(f"{k} {v}" for k, v in d.items()) or "–"
        out += ["", f"近 {w} 天 实体主页：{fmt(t['entity_pages'])}（{fmt(t['entity_bots'])}）",
                f"近 {w} 天 内容页前 {TOP}：{fmt(t['content_pages'])}（{fmt(t['content_bots'])}）"]
    return out + [""]


def cmd_run(a) -> int:
    until = date.fromisoformat(a.until) if a.until else datetime.now(CST).date()
    spans = panel_spans()
    try:
        rows = fetch(until - timedelta(days=max(WINDOWS)), until)
    except db.DBError as e:
        raise SystemExit(f"Supabase 查不了：{e}")
    doc = {"date": a.date or str(until), "until": str(until), "panel_spans_known": spans is not None,
           "windows": {}}
    for w in WINDOWS:
        start = str(until - timedelta(days=w))
        doc["windows"][str(w)] = tally([r for r in rows if str(r["day"])[:10] >= start], spans or [])
    text = "\n".join(lines(doc))
    out = a.public if a.public != "auto" else str(PANEL / f"crawler-diag-{doc['date']}.json")
    if out:
        Path(out).write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if a.section:
        Path(a.section).write_text(text + "\n", encoding="utf-8")
    print(text)
    return 0


def selftest() -> int:
    assert page_key("/en/about/") == "/about" and page_key("/zh") == "/" and page_key("/") == "/" and page_key("/zh/blog/x?a=1") == "/blog/x"
    assert page_key("/english") == "/english"
    t0 = datetime(2026, 11, 30, 14, 0, tzinfo=timezone.utc)
    span = [(t0, t0 + timedelta(hours=1))]
    mk = lambda bot, path, n=1, verified=True, day="2026-11-30", origin="hits", ts="2026-11-30T15:00:00+00:00": \
        {"bot": bot, "path": path, "n": n, "verified": verified, "day": day, "origin": origin, "ts": ts}
    rows = [mk("ChatGPT-User", "/", 35), mk("ChatGPT-User", "/", 2, verified=False), mk("ChatGPT-User", "/en/about", 3),
            mk("ChatGPT-User", "/llms.txt", 3, day="2026-11-21", origin="geoinflow", ts=None),
            mk("Claude-User", "/llms.txt", 1), mk("ChatGPT-User", "/zh/blog/x", 4, ts="2026-11-30T14:30:00+00:00"),
            mk("Claude-User", "/en/prompts/a", 5), mk("Perplexity-User", "/zh/research", 1), mk("ExaUser", "/en/research/ai-crawlers", 2)]
    t = tally(rows, span)
    assert t["removed"] == {"home_fixed": 35, "llms_test": 3, "panel": 4}, t
    assert (t["not_page"], t["entity"], t["content"], t["all"]) == (1, 6, 7, 56), t
    assert t["entity_pages"] == {"/about": 3, "/": 2, "/research": 1} and t["content_pages"] == {"/prompts/a": 5, "/research/ai-crawlers": 2}, t
    text = "\n".join(lines({"until": "2026-12-01", "panel_spans_known": True, "windows": {"7": t}}))
    assert "| 近 7 天 | 56 | 35 | 3 | 4 | 1 | 6 | 7 |" in text, text
    print("crawler_diag selftest ok")
    return 0


def main() -> int:
    if "--selftest" in sys.argv:
        return selftest()
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="最近 7 天、30 天的现抓次数")
    r.add_argument("--until", default="", help="截止日（不含，UTC 日；默认北京时间今天）")
    r.add_argument("--date", default="", help="记在哪一天（默认截止日）")
    r.add_argument("--public", default="", help="计数文件；auto = ops/geo/panel/crawler-diag-<日期>.json")
    r.add_argument("--section", default="", help="摘要那一段（markdown）")
    return cmd_run(ap.parse_args())


if __name__ == "__main__":
    sys.exit(main())
