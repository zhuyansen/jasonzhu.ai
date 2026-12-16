#!/usr/bin/env python3
"""面板的子查询：AI 回答每道题之前实际去搜了什么，我们在这些搜索里排不排得上。

面板（panel_run.py）问的是用户的问题。AI 拿到问题后会自己拆成几条搜索词再去搜（query fan-out），
回答只能引用这些搜索搜得到的页面。所以「被引用」之前还有一关：AI 搜的那几条词下面，有没有我们。

两个来源，都是真实的搜索词，不是猜的：
  A  Gemini（接口，开 Google 搜索）：每题问 1 次，它返回自己搜过的词。代表 Google 这一路
     （Gemini App 和 Google AI Mode 不给搜索词，只给引用）。
  B  面板这次的回答里 ChatGPT、Perplexity（每月加跑时还有 Claude）自带的搜索词，从 panel_run.py --full 的文件读。
然后每条词查一次 Google 前 20 名，记下我们排第几。

Bing（加 --bing，2026-12-10 起每周查）：每条词再查一次 Bing 前 10 名，走 Glasser 调 AnyAPI 的 /bing.search（美国，
GLASSER_API_KEY）。每条 $0.000935，没结果不收钱；12-08 那期 690 条约 $0.65。和 Google 排名同时跑，不加这一步的时长
（12-10 本地实测：6 个并发约 11 分钟）。不用 backlink-guard 的 Bing（DataForSEO）：它和 SerpApi 读的是 bing.com 网页版，
大多只按第一个词出结果（2026-12-09 拿当期 20 条真实子查询比过：DataForSEO 前 3 名对题 0/17，AnyAPI 20/20），也不支持
site:。AnyAPI 支持 site:，所以 Bing 也先查自检词，第一条不是本站，这期 Bing 记「测不出来」，不出 0。

Google 结果怎么认网站：2026-11 起 AIsa 给的 Google 结果网址全是读不出的 google.com/goto 跳转，backlink-guard 0.12.1
认不出是哪个网站，每条搜索都会算成「我们没排上」（11-23 那次「336 条全是 0」就是这么来的，作废）。这里改从 breadcrumb
（「https://jasonzhu.ai › en」）读回网站，名次不变；第一页一个网站都认不出的搜索，不算「查到了」。
每次查排名前先查自检词「site:jasonzhu.ai」：只要本站还在 Google 索引里、认网站这一步没坏，第一条一定是本站；
查不到就不查排名，报告写「测不出来」，不出 0。不用品牌词当自检：「jasonzhu ai」的结果每查一次都不一样
（2026-11-24 一小时内从第 1 掉到前 10 以外），它测的是排名，不是工具坏没坏。

「缺口」：一条词在 Google 前 20 没有 jasonzhu.ai（开了 --bing 时 Bing 前 10 也没有）。两家以上 AI 都搜过的缺口优先补：
那是多家共用的入口，排上去一次，几家都能看到。缺口只算不带品牌名的题：品牌题 AI 搜的多是 site:jasonzhu.ai 这类词，
本站本来就该在，算进去会把「排上了」拉高（2026-11-24 起）。品牌题在邮件里单列一行。

按题算的召回（2026-11-26 起）：上面「缺口」按搜索词汇总，搜得多的题占大头。另按题算：每道不带品牌名、查到排名的题，
召回 = 我们进 Google 前 20 的词 ÷ 查到排名的词，每题同权取平均；覆盖 = 至少一条进前 20 的题占比（开了 --bing 也只算
Google，和以前的期能比；「排上了」「缺口」才算两家）。都按题有放回地重抽
（panel_run 的 BOOT、SEED）给 95% 区间。再拿同一次面板里 ChatGPT 引用本站的比例，比「有覆盖」和「没覆盖」两组题，
在题目层面打乱分组 PERM 次算 p 值：p < 0.05 才说「卡在搜索这一步」和引用有关。查的是 Google，ChatGPT 实际用的检索
后端不是 Google，所以这只是相关。

配对口径（2026-12-01 起，附录 D 第 13 条）：「我们在 Google 前 20 的有几条」那个数，每期 AI 搜的词都不一样，
只说明这一期抽到的那批词（11-24 重查的 6/122 也是这样一个抽样范围），不能逐周直接比。另记一列：只比上一期和这一期都查到
排名的同一条搜索词（不带品牌名的题），两期各有几条进前 20、几条新进、几条掉出。要对上两期的词又不能把词写进公开仓库，
公开文件只存每条词的带密钥哈希（HMAC-SHA256，密钥 SELLER_STATE_KEY，取前 16 位）和名次：没有密钥认不出是什么词。
没配密钥就不记哈希、配对那一列写「测不出来」，不影响别的。

品牌词：另把几个品牌词（BRAND_TERMS）各查 3 次 Google，只记本站名次。这是实体图谱自己的效果指标：
2026-11-24 抽样，直接搜「jasonzhu.ai」5 次都不在前 20，「jasonzhu ai」8 次里只有 2 次第 1。

提问和查 Google 排名走 backlink-guard（和面板同一批），Bing 排名走 Glasser（见上），这里只做合并、按题归类和出报告。

公开仓库只提交计数（panel/fanout-<日期>.json：每题 AI 搜了几条、我们排上几条、缺口几条），不提交搜索词原文、
别的网站的网址：它们来自付费接口，和面板一样只进邮件和加密存档。

用法：
  python3 ops/geo/fanout.py --selftest
  python3 ops/geo/fanout.py run --full panel-full.json --sets frozen,real --max-usd 6 --date 2026-11-23 \\
      --public ops/geo/panel/fanout-2026-11-23.json --appendix fanout-appendix.md --archive fanout-full.json --bing
  python3 ops/geo/fanout.py run --sets real --limit 2 --max-usd 0.5 --dry      # 试跑：只问前 2 题，什么都不写
"""
from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import math
import random
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import panel_run as pr  # noqa: E402

GEMINI_SHARE = 0.5      # 预算先给 Gemini 提问用到这个比例，剩下的（连同没花完的）查排名
TOP = 20                # 查排名看前 20（backlink-guard 的 RANK_DEPTH）
FIRST = 10
SOURCES = ("chatgpt", "perplexity", "claude", "gemini")      # 会给出搜索词的几家
LABEL = pr.LABEL
CANARY = "site:" + pr.OWN  # 自检词：第一条必是本站。查不到，说明认网站这一步坏了或本站掉出索引（Google、Bing 各查一次）
CANARY_USD = 0.02
GLASSER_RUNS = "https://api.glasser.ai/v1/runs"
BING_TOP = 10           # AnyAPI 的 /bing.search 一次最多给 10 条
BING_USD = 1.5          # Bing 另算的封顶：平时 690 条左右约 $0.65，每月第一个周一加上 Gemini 的词多一些
BING_PRICE = Decimal("0.000935")    # 2026-12-09 的报价：每条先按它占预算，结账按 Glasser 返回的 charge_usd
BING_WORKERS = 6        # 2026-12-10 本地实测：6 个并发，每条中位 5.5 秒，690 条约 11 分钟，没碰到限流
BING_MINUTES = 40       # 和 Google 排名同时跑；到点还没查的词记「没做到」，不拖住后面的步骤
BING_JQ = "{found, items: [(.data.items // [])[] | {p: .position, u: .url}]}"
BING_NS = uuid.UUID("2f0a5d0e-5b8c-4f43-8f3c-6c1d1e7a9b52")      # 同一天同一条词的 Idempotency-Key 固定：重跑不重复收钱
BRAND_TERMS = ("jasonzhu.ai", "jasonzhu ai", "jason zhu gosail", "gosail club")   # 改了词前后就不能比，要改就加新词
BRAND_SAMPLES = 3       # 同一个词每次查结果都可能不同，查 3 次看几次进前 3


def norm(q: str) -> str:
    """和 backlink-guard 的 search_tally 一样：小写、空白合并。"""
    return " ".join(str(q).lower().split())


# ───────────── 查排名：认网站、自检 ─────────────

def from_breadcrumb(item: dict) -> str:
    """读不出的 Google 跳转结果，从 breadcrumb（「https://jasonzhu.ai › en › blog」）拼回网址。社交结果的 breadcrumb
    是「2.1K+ followers」这种，读不到，返回空。路径是 Google 缩写过的，只能当大概；网站是准的。"""
    crumb = str(item.get("breadcrumb") or "").strip()
    if not crumb.startswith(("http://", "https://")):
        return ""
    head, *rest = [x.strip() for x in crumb.split("›")]
    return head.rstrip("/") + "".join("/" + x for x in rest if x and x not in ("...", "…"))


def patch_google(bg) -> None:
    """backlink-guard 0.12.1 的 organic() 遇到读不出的跳转，只记 redirect、不记网站。在它的结果上补一层：
    跳转读不出、breadcrumb 读得出的，补上网址和网站，名次不变。"""
    if getattr(bg.organic, "fanout_patched", False):
        return
    original = bg.organic

    def organic(data: dict) -> list[dict]:
        rows = original(data)
        items = [i for i in (data or {}).get("items") or [] if i.get("type") == "organic" and i.get("url")]
        for row, item in zip(rows, items):      # organic() 按同样的条件、同样的顺序一条对一条
            url = from_breadcrumb(item) if row.get("redirect") else ""
            if url:
                row.pop("redirect")
                row.update(url=url, site=bg.page.registrable(url), from_breadcrumb=True)
        return rows
    organic.fanout_patched = True
    bg.organic = organic


def readable(side: dict) -> bool:
    """这一边查到了，而且第一页至少认得出一个网站。全是认不出的跳转时等于没查，不能算「没排上」。"""
    return "first_page" in side and (bool(side["first_page"]) or side.get("you") is not None)


def canary(bg, Budget) -> dict:
    """查排名之前先查 site:本站。第一条不是本站，说明 Google 这一路坏了（接口改了格式、结果认不出网站）或本站掉出了
    索引，这次就不查排名，报告写「测不出来」。"""
    budget = Budget(CANARY_USD)
    try:
        p = bg.placed(bg.results_for("google", CANARY, budget, True), pr.OWN)
    except Exception as exc:  # 接口报错、超预算；不把报错原文带出去
        return {"ok": False, "position": None, "why": f"接口报错（{type(exc).__name__}）", "cost": budget.spent}
    ok = p["you"] == 1
    why = "" if ok else ("第一页一个网站都认不出" if not p["first_page"] else "第一页没有本站")
    return {"ok": ok, "position": p["you"], "why": why, "cost": budget.spent}


# ───────────── Bing：Glasser 调 AnyAPI（2026-12-10 起） ─────────────

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ConnectionRefusedError("Glasser 跳到别处：不跟，密钥只发给 api.glasser.ai")


_GLASSER = urllib.request.build_opener(_NoRedirect())


def glasser_http(body: dict | None, idem: str = "", url: str = GLASSER_RUNS) -> tuple[int, dict, dict]:
    """一次请求：(HTTP 状态码, 返回的 JSON, 响应头)；网络出错记 0。报错里不带请求，请求头里有密钥。"""
    headers = {"Authorization": "Bearer " + os.environ.get("GLASSER_API_KEY", "").strip(),
               "Accept": "application/json", "User-Agent": "jasonzhu.ai-geo-panel"}
    data = None
    if body is not None:
        headers |= {"Content-Type": "application/json", "Idempotency-Key": idem}
        data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, headers=headers, method="GET" if body is None else "POST")
    try:
        with _GLASSER.open(req, timeout=90) as res:
            got = json.load(res)
            return res.status, got if isinstance(got, dict) else {}, {}
    except urllib.error.HTTPError as exc:
        try:
            got = json.loads(exc.read().decode("utf-8", "replace"))
        except (ValueError, OSError):
            got = {}
        return exc.code, got if isinstance(got, dict) else {}, dict(exc.headers or {})
    except (OSError, ValueError) as exc:
        return 0, {"error": {"code": type(exc).__name__}}, {}


def _retry_after(run: dict, headers: dict) -> float:
    """限流时等几秒：Glasser 给的 retry_after_ms，或 Retry-After 头；都没有等 2 秒，最多 60 秒。"""
    err = run.get("error") if isinstance(run.get("error"), dict) else {}
    details = err.get("details") if isinstance(err.get("details"), dict) else {}
    for ms in (err.get("retry_after_ms"), details.get("retry_after_ms")):
        try:
            if ms is not None:
                return min(60.0, float(ms) / 1000)
        except (TypeError, ValueError):
            pass
    try:
        return min(60.0, float(headers.get("Retry-After") or headers.get("retry-after") or 2))
    except ValueError:
        return 2.0


def _usd(run: dict) -> Decimal:
    try:
        return Decimal(str(run.get("charge_usd") or "0"))
    except InvalidOperation:
        return Decimal(0)


def bing_search(query: str, day: str, call=glasser_http) -> dict:
    """一条词在 Bing 的前 10（美国）：{"items": [{"p", "u"}], "usd": 实收, "source": AnyAPI 背后哪个来源}，
    或 {"error", "usd"}。同一天同一条词的 Idempotency-Key 一样，这一步重跑不会收两次钱。限流（429）按 Glasser 给的时间等，
    同一个 key 再试一次；余额不足（402）带 stop，后面的词都不查了。"""
    idem = str(uuid.uuid5(BING_NS, f"{day}|{norm(query)}"))
    body = {"provider": "anyapi", "endpoint": "/bing.search", "endpoint_version": 1,
            "input": {"query": query, "country": "US", "limit": BING_TOP, "jq": BING_JQ}}
    code, run, headers = call(body, idem)
    if code == 429:
        time.sleep(_retry_after(run, headers))
        code, run, headers = call(body, idem)
    if code == 402:
        return {"error": "Glasser 余额不足", "usd": Decimal(0), "stop": True}
    if not 200 <= code < 300:
        err = run.get("error")
        why = (err.get("code") or err.get("message")) if isinstance(err, dict) else err
        return {"error": f"HTTP {code}" + (f"（{str(why)[:60]}）" if why else ""), "usd": Decimal(0)}
    for _ in range(45):             # 一般当场就有结果；还在排队的按 id 再取，不重新建
        if run.get("status") not in ("QUEUED", "RUNNING"):
            break
        time.sleep(2)
        code, polled, _ = call(None, "", f"{GLASSER_RUNS}/{urllib.parse.quote(str(run.get('id') or ''), safe='')}")
        if 200 <= code < 300:
            run = polled
    usd = _usd(run)
    if run.get("status") != "COMPLETED":
        return {"error": f"Run {run.get('status')}", "usd": usd}
    status = (run.get("provider_response") or {}).get("http_status")
    if not isinstance(status, int) or not 200 <= status < 300:
        return {"error": f"Bing 来源回 HTTP {status}", "usd": usd}
    out = run.get("output") if isinstance(run.get("output"), dict) else {}
    got = out.get("output")
    if not isinstance(got, dict) or not isinstance(got.get("items") or [], list):
        return {"error": "结果读不出", "usd": usd}
    return {"items": got.get("items") or [], "usd": usd, "source": str((out.get("source") or {}).get("name") or "")}


def _clean(url: str) -> str:
    """Bing 的结果网址有时带它自己的 msockid 参数，去掉，同一页才对得上。"""
    parts = urllib.parse.urlsplit(url)
    kept = [(k, v) for k, v in urllib.parse.parse_qsl(parts.query, keep_blank_values=True) if k.lower() != "msockid"]
    return urllib.parse.urlunsplit(parts._replace(query=urllib.parse.urlencode(kept)))


def bing_placed(items: list[dict], own: str, registrable) -> dict:
    """和 backlink-guard 的 placed() 同样的格式（you、your_page、first_page、first_page_urls），两家能一起算。"""
    rows = []
    for n, item in enumerate(items, 1):
        url = _clean(str(item.get("u") or ""))
        if not url.startswith(("http://", "https://")):
            continue
        try:
            position = int(item.get("p") or n)
        except (TypeError, ValueError):
            position = n
        rows.append({"url": url, "site": registrable(url), "position": position})
    mine = next((r for r in rows if r["site"] == own), None)
    return {"you": mine["position"] if mine else None, "your_page": mine["url"] if mine else "",
            "first_page": list(dict.fromkeys(r["site"] for r in rows if r["position"] <= BING_TOP)),
            "first_page_urls": list(dict.fromkeys(r["url"] for r in rows if r["position"] <= BING_TOP))}


def bing_canary(day: str, own: str, registrable, call=glasser_http) -> dict:
    """Bing 也先查 site:本站（AnyAPI 支持 site:）。第一条不是本站，这期 Bing 记「测不出来」，不查。"""
    if call is glasser_http and not os.environ.get("GLASSER_API_KEY", "").strip():
        return {"ok": False, "position": None, "why": "没配 GLASSER_API_KEY", "usd": Decimal(0)}
    got = bing_search(CANARY, day, call)
    if "error" in got:
        return {"ok": False, "position": None, "why": f"接口报错（{got['error']}）", "usd": got["usd"]}
    p = bing_placed(got["items"], own, registrable)
    ok = p["you"] == 1
    return {"ok": ok, "position": p["you"], "results": len(p["first_page_urls"]), "usd": got["usd"],
            "why": "" if ok else ("一条结果都没有" if not p["first_page_urls"] else "第一条不是本站")}


def bing_ranks(queries: list[str], day: str, own: str, registrable, usd: float = BING_USD, call=glasser_http,
               workers: int = BING_WORKERS, minutes: float = BING_MINUTES) -> tuple[dict, dict]:
    """每条词查一次 Bing：({词: placed() 的格式，或 {"error"}、{"left_out": True}}, {"usd", "sources", "failed", "left_out"})。
    每条先按报价占预算，查完按实收结账；超了预算、过了时间、余额不足之后的词记 left_out。"""
    lock = threading.Lock()
    state = {"usd": Decimal(0), "stop": False}
    sources: dict[str, int] = defaultdict(int)
    cap, deadline = Decimal(str(usd)), time.monotonic() + minutes * 60
    out: dict[str, dict] = {}

    def one(q: str) -> None:
        with lock:
            if state["stop"] or time.monotonic() > deadline or state["usd"] + BING_PRICE > cap:
                out[q] = {"left_out": True}
                return
            state["usd"] += BING_PRICE
        got = bing_search(q, day, call)
        with lock:
            state["usd"] += got["usd"] - BING_PRICE
            state["stop"] = state["stop"] or bool(got.get("stop"))
            if "error" in got:
                out[q] = {"error": got["error"]}
            else:
                out[q] = bing_placed(got["items"], own, registrable) | {"source": got.get("source", "")}
                sources[got.get("source") or "?"] += 1
    with ThreadPoolExecutor(workers) as pool:
        list(pool.map(one, queries))
    return out, {"usd": state["usd"], "sources": dict(sources), "failed": sum("error" in v for v in out.values()),
                 "left_out": sum("left_out" in v for v in out.values())}


# ───────────── 合并、归类 ─────────────

def brand_serp(bg, Budget, terms=BRAND_TERMS, samples: int = BRAND_SAMPLES) -> dict:
    """品牌词在 Google 的名次：每个词查 samples 次，只记本站名次（不在前 20 记 None），不记别的网站，可以公开。
    第一页一个网站都认不出的那次不算查到；接口报错的那次也不算。"""
    from concurrent.futures import ThreadPoolExecutor
    budget = Budget(len(terms) * samples * 0.005)

    def one(term: str):
        try:
            p = bg.placed(bg.results_for("google", term, budget, True), pr.OWN)
        except Exception:  # 接口报错、超预算
            return term, "failed"
        return term, (p["you"] if readable(p) else "unreadable")
    with ThreadPoolExecutor(4) as pool:
        got = list(pool.map(one, [t for t in terms for _ in range(samples)]))
    rows = []
    for t in terms:
        seen = [v for term, v in got if term == t]
        ok = [v for v in seen if v not in ("failed", "unreadable")]
        rows.append({"term": t, "positions": ok, "read": len(ok), "samples": samples,
                     "top3": sum(v is not None and v <= 3 for v in ok), "top20": sum(v is not None for v in ok)})
    return {"terms": rows, "cost": budget.spent}


def by_question(answers: list[dict]) -> dict[str, dict[str, set]]:
    """{题 id: {搜索词: {哪几家搜过}}}。"""
    out: dict[str, dict[str, set]] = defaultdict(lambda: defaultdict(set))
    for a in answers:
        for q in a.get("fan_out") or []:
            if norm(q):
                out[a["question_id"]][norm(q)].add(a["engine"])
    return out


def placements(ranks: dict) -> dict[str, dict]:
    """{搜索词: {"google": 名次或 None, "bing": …, "read": Google 查到了没有, "bing_read": …, "page": 我们排上的页面,
    "first_page": [站点]}}。「查到了」见 readable()；Bing 只在开了 --bing 时有，认不出的一边名次记 None。"""
    out = {}
    for r in ranks.get("searches") or []:
        g, b = r.get("google") or {}, r.get("bing") or {}
        g_read, b_read = readable(g), readable(b)
        out[r["query"]] = {"google": g.get("you") if g_read else None, "bing": b.get("you") if b_read else None,
                           "read": g_read, "bing_read": b_read,
                           "page": g.get("your_page") or b.get("your_page") or "",
                           "first_page": list(dict.fromkeys((g.get("first_page") or []) + (b.get("first_page") or [])))}
    return out


def question_rows(qs: list[dict], fan: dict, placed: dict) -> list[dict]:
    """每题一行：AI 搜了几条、查到几条、我们排上几条、缺口几条，多家共搜的缺口几条。"""
    rows = []
    for q in qs:
        terms = fan.get(q["id"], {})
        read = [t for t in terms if placed.get(t, {}).get("read")]
        ranked = [t for t in read if placed[t]["google"] is not None or placed[t]["bing"] is not None]
        top10 = [t for t in read if any(p is not None and p <= FIRST for p in (placed[t]["google"], placed[t]["bing"]))]
        gaps = [t for t in read if t not in ranked]
        shared_gaps = [t for t in gaps if len(terms[t]) >= 2]
        bing_read = [t for t in terms if placed.get(t, {}).get("bing_read")]
        rows.append({"question_id": q["id"], "set": q["set"], "brand": q.get("kind") == "brand", "target_url": q.get("target_url", ""),
                     "searches": len(terms), "read": len(read), "ranked": len(ranked), "top10": len(top10),
                     "gaps": len(gaps), "shared_gaps": len(shared_gaps),
                     # 只算 Google 的「排上了」：按题算的召回用它，开不开 Bing 都能和以前的期比
                     "google_ranked": sum(placed[t]["google"] is not None for t in read),
                     "bing_read": len(bing_read), "bing_ranked": sum(placed[t]["bing"] is not None for t in bing_read),
                     "by_engine": {e: sum(e in s for s in terms.values()) for e in SOURCES if any(e in s for s in terms.values())}})
    return rows


def totals(fan: dict, placed: dict) -> dict:
    terms: dict[str, set] = defaultdict(set)
    for per in fan.values():
        for t, engines in per.items():
            terms[t] |= engines
    read = [t for t in terms if placed.get(t, {}).get("read")]
    you = lambda t, e: placed[t][e] is not None
    return {"searches": len(terms), "read": len(read),
            "google": sum(you(t, "google") for t in read), "bing": sum(you(t, "bing") for t in read),
            "google_top10": sum(you(t, "google") and placed[t]["google"] <= FIRST for t in read),
            "bing_top10": sum(you(t, "bing") and placed[t]["bing"] <= FIRST for t in read),
            "either": sum(you(t, "google") or you(t, "bing") for t in read),
            # Bing 自己的口径：Bing 查到的词（不管 Google 查没查到）里，本站进前 10 的几条
            "bing_read": sum(bool(placed.get(t, {}).get("bing_read")) for t in terms),
            "bing_all": sum(bool(placed.get(t, {}).get("bing_read")) and placed[t]["bing"] is not None for t in terms),
            "shared": sum(len(terms[t]) >= 2 for t in terms),
            "by_engine": {e: sum(e in s for s in terms.values()) for e in SOURCES if any(e in s for s in terms.values())}}


def query_keys(fan: dict, placed: dict, key: str) -> dict[str, int | None]:
    """配对口径用：{词的带密钥哈希: Google 名次（不在前 20 是 None）}，只要查到排名的词。没有密钥是空的。"""
    if not key:
        return {}
    out = {}
    for per in fan.values():
        for t in per:
            if placed.get(t, {}).get("read"):
                out[hmac.new(key.encode(), norm(t).encode(), hashlib.sha256).hexdigest()[:16]] = placed[t]["google"]
    return out


def previous_keys(day: str, panel: Path = pr.PANEL) -> tuple[str, dict]:
    """这一天之前最近一期存了哈希的子查询（panel/fanout-<日期>.json 的 query_keys）：(日期, 哈希表)；没有是 ("", {})。"""
    for path in sorted(panel.glob("fanout-*.json"), reverse=True):
        d = path.stem.removeprefix("fanout-")
        if d >= day:
            continue
        got = json.loads(path.read_text(encoding="utf-8")).get("query_keys") or {}
        if got:
            return d, got
    return "", {}


def paired(now: dict, prev: dict) -> dict:
    """两期都查到排名的同一条词：共几条，两期各有几条进前 20，新进几条、掉出几条。"""
    both = sorted(set(now) & set(prev))
    a = {k for k in both if now[k] is not None}
    b = {k for k in both if prev[k] is not None}
    return {"both": len(both), "now_top20": len(a), "prev_top20": len(b), "gained": len(a - b), "lost": len(b - a)}


def paired_lines(p: dict | None) -> list[str]:
    if not p:
        return []
    if not p.get("prev_date"):
        return [f"配对口径（只比两期都查到的同一条词）：{p.get('why') or '还没有上一期可比'}。", ""]
    return [f"配对口径（只比和 {p['prev_date']} 两期都查到的同一条词，不带品牌名的题）：共 {p['both']} 条，"
            f"Google 前 {TOP} 这期 {p['now_top20']} 条、上期 {p['prev_top20']} 条（新进 {p['gained']}、掉出 {p['lost']}）。"
            "上面那个总数每期抽到的词不同，只是这期的抽样范围（11-24 重查的 6/122 也是）；逐周比看这一行。"
            + ("两期重合的词太少（不到 20 条），先只当方向。" if p["both"] < 20 else ""), ""]


# ───────────── 报告 ─────────────

def pos(p) -> str:
    return "—" if p is None else str(p)


def brand_lines(serp: dict) -> list[str]:
    """品牌词那一段：每个词查了几次、名次、几次进前 3。"""
    if not serp or not serp.get("terms"):
        return []
    out = [f"### 品牌词在 Google 的名次（每个词查 {BRAND_SAMPLES} 次）", "",
           "实体图谱自己的效果指标：别人直接搜这些词时，本站能不能排在最前面。", "",
           "| 词 | 每次的名次 | 进前 3 |", "|---|---|---|"]
    for r in serp["terms"]:
        shown = "、".join("前 20 外" if v is None else str(v) for v in r["positions"]) or "没查到"
        miss = r["samples"] - r["read"]
        out.append(f"| {r['term']} | {shown}" + (f"（另有 {miss} 次没查成）" if miss else "") + f" | {r['top3']}/{r['read']} |")
    return out + [""]


def _boot_mean(values: list[float]) -> tuple[float, float] | None:
    """每题一个值（0–1）的平均数的 95% 区间：按题有放回地重抽 pr.BOOT 次，随机种子 pr.SEED。
    全 0 或全 1 时重抽给不出宽度，改用和 panel_run.cluster_ci 一样的按题数精确界。"""
    k = len(values)
    if not k:
        return None
    if all(v == 0 for v in values):
        return 0.0, 1 - 0.025 ** (1 / k)
    if all(v == 1 for v in values):
        return 0.025 ** (1 / k), 1.0
    rnd, est = random.Random(pr.SEED), []
    for _ in range(pr.BOOT):
        pick = rnd.choices(values, k=k)
        est.append(sum(pick) / k)
    est.sort()
    return est[math.ceil(0.025 * pr.BOOT) - 1], est[math.ceil(0.975 * pr.BOOT) - 1]


MIN_GROUP = 3       # 有覆盖、没覆盖两组各至少这么多道题有 ChatGPT 的有效回答，才比引用率


def recall_summary(rows: list[dict], scored: list[dict] | None = None, engine: str = "chatgpt") -> dict:
    """按题算的子查询召回（2026-11-26 起）。rows：question_rows() 的输出；scored：同一次面板打过分的回答
    （panel_run 的 rows，带 site_cited）。只算不带品牌名、至少查到一条排名的题。只有数，没有搜索词。"""
    qs = sorted((r for r in rows if not r["brand"] and r["read"]), key=lambda r: r["question_id"])
    if not qs:
        return {"questions": 0}
    rec = {r["question_id"]: r.get("google_ranked", r["ranked"]) / r["read"] for r in qs}     # 只算 Google
    cov = {q: rec[q] > 0 for q in rec}
    lo_hi = lambda ci: [round(ci[0], 4), round(ci[1], 4)] if ci else None
    out = {"questions": len(qs), "mean_recall": round(sum(rec.values()) / len(rec), 4),
           "mean_recall_ci": lo_hi(_boot_mean(list(rec.values()))),
           "covered": sum(cov.values()), "coverage": round(sum(cov.values()) / len(cov), 4),
           "coverage_ci": lo_hi(_boot_mean([float(v) for v in cov.values()])), "engine": engine}
    per = pr.per_question(scored or [], engine, "site_cited", set(rec))
    rate = {q: h / n for q, (h, n) in per.items() if n}
    yes = sorted(q for q in rate if cov[q])
    no = sorted(q for q in rate if not cov[q])
    out |= {"cited_covered": round(sum(rate[q] for q in yes) / len(yes), 4) if yes else None, "n_covered": len(yes),
            "cited_uncovered": round(sum(rate[q] for q in no) / len(no), 4) if no else None, "n_uncovered": len(no), "p": None}
    if len(yes) >= MIN_GROUP and len(no) >= MIN_GROUP:
        diff = lambda a, b: sum(rate[q] for q in a) / len(a) - sum(rate[q] for q in b) / len(b)
        seen, pool = diff(yes, no), sorted(rate)
        rnd, extreme = random.Random(pr.SEED), 0
        for _ in range(pr.PERM):
            rnd.shuffle(pool)
            extreme += abs(diff(pool[:len(yes)], pool[len(yes):])) >= abs(seen) - 1e-9
        out["p"] = round((extreme + 1) / (pr.PERM + 1), 4)
    return out


def recall_lines(rec: dict | None) -> list[str]:
    """邮件里「按题算的召回」一节。"""
    out = ["### 按题算的召回（每题同权）", ""]
    if not rec or not rec.get("questions"):
        return out + ["这次算不出来：没有查到排名的不带品牌名的题。", ""]
    pc = lambda x: f"{round(x * 100)}%"
    ci = lambda c: f"区间 {pc(c[0])}–{pc(c[1])}" if c else ""
    m_ci, c_ci = ci(rec["mean_recall_ci"]), ci(rec["coverage_ci"])
    out.append(f"不带品牌名、查到排名的 {rec['questions']} 道题：每题平均召回 {pc(rec['mean_recall'])}"
               + (f"（{m_ci}）" if m_ci else "") + f"；至少一条进 Google 前 {TOP} 的题 {rec['covered']}/{rec['questions']}"
               + f"（{pc(rec['coverage'])}" + (f"，{c_ci}" if c_ci else "") + "）。")
    name = LABEL.get(rec.get("engine", "chatgpt"), rec.get("engine", ""))
    if rec.get("p") is not None:
        out.append(f"{name} 引用本站：有覆盖的题 {pc(rec['cited_covered'])}（{rec['n_covered']} 题），没覆盖的题 "
                   f"{pc(rec['cited_uncovered'])}（{rec['n_uncovered']} 题），置换检验 p = {rec['p']}。"
                   + ("p < 0.05：搜不到和引用不到有关，补排名值得先做。" if rec["p"] < 0.05 else
                      "p ≥ 0.05：这次看不出两者有关（题少时多半测不出，不等于无关）。"))
    else:
        out.append(f"{name} 引用率分组没比：有覆盖 {rec.get('n_covered', 0)} 题、没覆盖 {rec.get('n_uncovered', 0)} 题，"
                   f"每组至少要 {MIN_GROUP} 题。")
    out += ["召回 = 每道题 AI 搜的词里，我们进 Google 前 20 的比例。两期只比都有数的题，区间不重叠才算变化。", ""]
    return out


def bing_lines(check: dict | None, meta: dict | None, tot: dict) -> list[str]:
    """邮件里 Bing 那一段：测没测成、查了几条、本站进前 10 几条，口径怎么算。"""
    if not check:
        return []
    if not check.get("ok"):
        return [f"**Bing 排名这次测不出来**：自检词「{CANARY}」{check.get('why') or '原因不明'}，没查 Bing，"
                "下面的「排上了」「缺口」只按 Google 算。", ""]
    meta = meta or {}
    src = "、".join(f"{k} {v}" for k, v in sorted((meta.get("sources") or {}).items()))
    miss = [f"{meta['failed']} 条没查成" if meta.get("failed") else "", f"{meta['left_out']} 条预算或时间没做到" if meta.get("left_out") else ""]
    miss = "、".join(x for x in miss if x)
    return [f"Bing（Glasser 调 AnyAPI，美国，前 {BING_TOP}）：{tot.get('bing_read', 0)} 条查到结果（含 Google 没查到排名的词）"
            + (f"（{miss}）" if miss else "") + f"，本站进前 {BING_TOP} 的 {tot.get('bing_all', 0)} 条；"
            f"自检词「{CANARY}」本站排第 {check.get('position')}" + (f"；结果来源 {src}" if src else "") + "。"
            f"「排上了」「缺口」算 Google 前 {TOP} 或 Bing 前 {BING_TOP}；按题算的召回、配对口径只算 Google，能和以前的期比。", ""]


def appendix(day: str, qs: list[dict], fan: dict, placed: dict, ranks: dict, tot: dict, gemini_model: str,
             cost: float, left_out: int, check: dict, bing: bool = False, unreadable: int = 0,
             brand: dict | None = None, serp: dict | None = None, recall: dict | None = None, pair: dict | None = None,
             bing_check: dict | None = None, bing_meta: dict | None = None) -> str:
    """只进邮件和加密存档：搜索词原文、我们的名次、缺口、AI 搜这些词时常见的页面。
    fan 只放不带品牌名的题；brand = {"questions": 品牌题数, "tot": 品牌题的 totals}，只出一行。"""
    q_of = {q["id"]: q for q in qs}
    brand = brand or {"questions": 0, "tot": None}
    out = [f"## AI 实际搜了什么，我们在不在（子查询，{day}）", "",
           f"AI 回答这 {len(qs) - brand['questions']} 道不带品牌名的题时一共搜了 **{tot['searches']} 条不同的词**（"
           + "、".join(f"{LABEL.get(e, e)} {n}" for e, n in tot["by_engine"].items()) + "），"
           f"其中 {tot['shared']} 条不止一家搜过。Gemini 是接口（{gemini_model}，开 Google 搜索），代表 Google 这一路。", ""]
    if not check.get("ok"):
        out += [f"**Google 排名这次测不出来**：查排名前的自检词「{CANARY}」没查到本站（{check.get('why') or '原因不明'}），"
                "所以没查排名，也没有缺口表。下面只列每道题 AI 搜了几条。", "", "| 题 | AI 搜了几条 |", "|---|---|"]
        out += [f"| {qid} | {len(terms)} |" for qid, terms in fan.items()]
        return "\n".join(out) + "\n"
    bing = bing and (bing_check is None or bool(bing_check.get("ok")))       # Bing 自检没过：这期只按 Google 算
    where = f"Google 前 {TOP}" + (f"、Bing 前 {BING_TOP}" if bing else "")
    line = (f"查到排名的 {tot['read']} 条里（这期 AI 搜到哪些词就查哪些，是这一期的抽样范围），"
            f"我们在 Google 前 {TOP} 的有 {tot['google']} 条（前 {FIRST}：{tot['google_top10']}）")
    if bing:
        line += f"，Bing 前 {BING_TOP} 的有 {tot['bing']} 条"
    line += (f"，{'都' if bing else ''}没有的 {tot['read'] - tot['either']} 条。自检词「{CANARY}」本站在 Google 排第 {check.get('position')}。"
             + (f"另有 {unreadable} 条 Google 结果认不出是哪些网站，没算进去。" if unreadable else "")
             + f"这部分花费 ${cost:.2f}" + (f"，预算没查到 {left_out} 次" if left_out else "") + "。")
    out += [line, ""]
    out += bing_lines(bing_check, bing_meta, tot)
    out += paired_lines(pair)
    if recall is not None:
        out += recall_lines(recall)
    bt = brand.get("tot")
    if brand["questions"] and bt:
        out += [f"品牌题 {brand['questions']} 道另算，不进下面的缺口：AI 搜了 {bt['searches']} 条，"
                f"我们在 Google 前 {TOP} 的 {bt['google']}/{bt['read']} 条（前 {FIRST}：{bt['google_top10']}）。", ""]
    out += brand_lines(serp)

    gaps = []
    for qid, terms in fan.items():
        for t, engines in terms.items():
            p = placed.get(t)
            if p and p["read"] and p["google"] is None and p["bing"] is None and len(engines) >= 2:
                gaps.append((len(engines), qid, t, engines, p))
    gaps.sort(key=lambda x: (-x[0], x[1], x[2]))
    out += [f"### 该先补的：几家 AI 都搜、我们在 {where} 都没有", ""]
    if gaps:
        out += ["| 搜索词 | 谁搜的 | 哪道题 | 题目对应页面 | 现在第一页常见的站 |", "|---|---|---|---|---|"]
        for _, qid, t, engines, p in gaps[:30]:
            target = q_of.get(qid, {}).get("target_url", "").removeprefix("https://")
            out.append(f"| {t} | {'、'.join(LABEL.get(e, e) for e in sorted(engines))} | {qid} | {target or '—'} | "
                       f"{'、'.join(p['first_page'][:3]) or '—'} |")
    elif tot["shared"]:
        out.append("没有：几家都搜过的词，我们都排上了。")
    else:
        out.append("这次没有几家 AI 搜过同一条词（各家措辞不同），看下面每道题的缺口。")
    out += ["", "### 每道题", "", "缺口举例按搜过它的 AI 家数排，最多三条。", "",
            "| 题 | AI 搜了几条 | 我们排上的 | 其中前 10 | 缺口 | 缺口举例 |", "|---|---|---|---|---|---|"]
    for r in question_rows(qs, fan, placed):
        if r["searches"]:
            terms = fan.get(r["question_id"], {})
            eg = sorted((t for t in terms if placed.get(t, {}).get("read") and placed[t]["google"] is None
                         and placed[t]["bing"] is None), key=lambda t: (-len(terms[t]), t))[:3]
            out.append(f"| {r['question_id']} | {r['searches']} | {r['ranked']}/{r['read']} | {r['top10']} | {r['gaps']} | "
                       f"{'；'.join(eg) or '—'} |")
    out += ["", "### 我们排上了的词", ""]
    mine = sorted({t: p for per in fan.values() for t in per if (p := placed.get(t)) and p["read"]
                   and (p["google"] is not None or p["bing"] is not None)}.items(),
                  key=lambda kv: min(x for x in (kv[1]["google"], kv[1]["bing"]) if x is not None))
    out += [f"- {t}：Google {pos(p['google'])}" + (f"，Bing {pos(p['bing'])}" if bing else "")
            + f"（{p['page'].removeprefix('https://')}）" for t, p in mine[:25]] or ["（没有）"]
    pages = [p for p in ranks.get("pages") or [] if p.get("cited")][:12]
    if pages:
        out += ["", "### AI 搜这些词时最常排在第一页、也被回答引用的页面", "",
                "AI 引用的来源基本出自这个池子。排在这里的别人的页面，是投稿、被收录、请求加链接的候选。", ""]
        out += [f"- {p['url']}（{p['searches']} 次搜索的第一页，被引用 {p['cited']} 次）" + ("  ← 本站" if p.get("you") else "")
                for p in pages]
    return "\n".join(out) + "\n"


# ───────────── 命令 ─────────────

def cmd_run(a) -> int:
    try:
        from backlink_guard import asked as bg
        from backlink_guard import __version__ as bg_version
        from backlink_guard.budget import Budget
    except ImportError:
        raise SystemExit('没装 backlink-guard：pip install "backlink-guard>=0.12"')
    pr.use_dataforseo_direct()
    day = a.date or datetime.now(pr.CST).strftime("%Y-%m-%d")
    qs = pr.load_questions(a.sets.split(","), day)
    if a.limit:
        qs = qs[:a.limit]
    by_text = {q["question"]: q for q in qs}

    panel, scored = [], []
    if a.full and Path(a.full).exists():
        full = json.loads(Path(a.full).read_text(encoding="utf-8"))
        panel = [x for x in full.get("answers") or [] if x.get("question_id") in {q["id"] for q in qs}]
        scored = (full.get("result") or {}).get("rows") or []      # 打过分的回答（带 site_cited），按题算召回时用
    spent, errors, left = 0, [], []
    gemini = []
    if a.gemini:
        cap = a.max_usd * GEMINI_SHARE
        res, paid = pr.queued(lambda: bg.asked(pr.OWN, [q["question"] for q in qs], names=pr.NAMES, engines=["gemini"],
                                               samples=a.gemini, max_usd=pr.bg_cap(cap), fresh=True), cap)
        spent += res["cost"] if paid is None else paid
        errors += res["errors"]
        left += res["left_out"] + (pr.QUEUE.left_out if pr.QUEUE is not None else [])
        gemini = [x | {"question_id": by_text[x["question"]]["id"]} for x in res["answers"] if x["question"] in by_text]
    answers = panel + gemini

    searches = bg.search_tally(answers)
    patch_google(bg)
    # backlink-guard 每次都现读这个表：只让它查 Google。Bing 走 Glasser（它的 Bing 是 DataForSEO，不能用，见开头）
    bg.RANK_PATHS = {"google": bg.RANK_PATHS["google"]}
    ranks = {"searches": [], "pages": [], "by_engine": [], "left_out": []}
    check = {"ok": False, "position": None, "why": "没有搜索词或没有预算"}
    bing_check, bing_meta = None, {}
    if searches and a.max_usd - spent / 1e6 > 0:
        check, paid = pr.queued(lambda: canary(bg, Budget), CANARY_USD)
        cost = check.pop("cost", 0)
        spent += cost if paid is None else paid
        room = a.max_usd - spent / 1e6
        if check["ok"] and room > 0:
            bing_job = pool = None
            if a.bing:
                bing_check = bing_canary(day, pr.OWN, bg.page.registrable)
                spent += int(bing_check.pop("usd") * 1_000_000)
                if bing_check["ok"]:        # Bing 和 Google 排名同时查，这一步不变长
                    pool = ThreadPoolExecutor(1)
                    bing_job = pool.submit(bing_ranks, [s["query"] for s in searches], day, pr.OWN, bg.page.registrable,
                                           a.bing_usd)
            try:
                def rank_all():
                    budget = Budget(pr.bg_cap(room))       # 走排队时预算由排队那层管（pr.bg_cap）
                    got = bg.ranks(searches, pr.OWN, bg.site_tally(answers, pr.OWN), budget, True, bg.page_tally(answers))
                    return got, budget.spent
                (ranks, cost), paid = pr.queued(rank_all, room)
                spent += cost if paid is None else paid
                if pr.QUEUE is not None:
                    ranks["left_out"] = list(ranks.get("left_out") or []) + pr.QUEUE.left_out
            finally:
                if bing_job is not None:
                    got, bing_meta = bing_job.result()
                    pool.shutdown()
                    spent += int(bing_meta.pop("usd") * 1_000_000)
                    for r in ranks.get("searches") or []:
                        r["bing"] = got.get(r["query"], {"left_out": True})
    unreadable = sum(1 for r in ranks.get("searches") or []
                     if "first_page" in (r.get("google") or {}) and not readable(r["google"]))
    serp = {"terms": [], "cost": 0}
    if check["ok"] and a.brand:
        serp, paid = pr.queued(lambda: brand_serp(bg, Budget), None)
        spent += serp["cost"] if paid is None else paid
    brand_ids = {q["id"] for q in qs if q.get("kind") == "brand"}
    fan_all = by_question(answers)
    fan = {k: v for k, v in fan_all.items() if k not in brand_ids}         # 缺口只看不带品牌名的题
    placed = placements(ranks)
    tot = totals(fan, placed)
    tot_brand = totals({k: v for k, v in fan_all.items() if k in brand_ids}, placed)
    model = bg.ENGINES["gemini"].get("model", "")
    keys = query_keys(fan, placed, os.environ.get("SELLER_STATE_KEY", "").strip()) if check["ok"] else {}
    if not check["ok"]:
        pair = {"why": "这期 Google 排名测不出来"}
    elif not os.environ.get("SELLER_STATE_KEY", "").strip():
        pair = {"why": "没配 SELLER_STATE_KEY，没记哈希，测不出来"}
    else:
        prev_day, prev_keys = previous_keys(day)
        pair = (paired(keys, prev_keys) | {"prev_date": prev_day}) if prev_day else {"why": "还没有上一期存了哈希的结果（第一次记）"}
    bing_ran = bool(bing_check and bing_check.get("ok"))
    public = {"date": day, "site": pr.OWN, "sets": a.sets.split(","), "questions": len(qs), "cost_usd": round(spent / 1e6, 4),
              "lineage": {"backlink_guard": bg_version, "gemini_model": model, "gemini_samples": a.gemini, "depth": TOP,
                          "engines": list(bg.RANK_PATHS) + (["bing"] if bing_ran else []), "google_sites_from": "breadcrumb",
                          "delivery": pr.delivery(),
                          **({"bing_via": f"glasser anyapi /bing.search v1, US, top {BING_TOP}"} if bing_check else {}),
                          "panel_answers": len(panel), "fanout_script": pr.file_hash(Path(__file__))},
              "google_check": check, "unreadable_google": unreadable,
              **({"bing_check": bing_check, "bing": bing_meta} if bing_check else {}),
              "brand_serp": serp["terms"],
              "totals": totals(fan_all, placed), "totals_unbranded": tot, "totals_brand": tot_brand,
              "paired_unbranded": pair, "query_keys": keys,
              "questions_rows": question_rows(qs, fan_all, placed),
              "recall": recall_summary(question_rows(qs, fan_all, placed), scored) if check["ok"] else {"questions": 0},
              "errors": len(errors), "left_out": len(left) + len(ranks.get("left_out") or [])}
    text = appendix(day, qs, fan, placed, ranks, tot, model, spent / 1e6, public["left_out"], check, a.bing, unreadable,
                    {"questions": len(brand_ids), "tot": tot_brand}, serp, public["recall"], pair, bing_check, bing_meta)
    if not a.dry:
        if a.public:
            Path(a.public).parent.mkdir(parents=True, exist_ok=True)
            Path(a.public).write_text(json.dumps(public, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        if a.appendix:
            Path(a.appendix).write_text(text, encoding="utf-8")
        if a.archive:
            Path(a.archive).write_text(json.dumps({"public": public, "gemini_answers": gemini, "ranks": ranks,
                                                   "errors": errors, "left_out": left}, ensure_ascii=False), encoding="utf-8")
    # 标准输出只打计数（公开仓库的 Actions 日志是公开的），搜索词原文只进 --appendix
    t = tot
    if not check["ok"]:
        print(f"子查询：{len(qs)} 题，AI 搜了 {t['searches']} 条不同的词（{t['by_engine']}）；Google 排名测不出来"
              f"（自检：{check['why']}），没查排名；花费 ${spent / 1e6:.2f}；接口报错 {len(errors)}")
        return 3
    b3 = sum(r["top3"] for r in serp["terms"]), sum(r["read"] for r in serp["terms"])
    print(f"子查询：不带品牌名的 {len(qs) - len(brand_ids)} 题，AI 搜了 {t['searches']} 条不同的词（{t['by_engine']}），查到排名 {t['read']} 条"
          f"（另有 {unreadable} 条认不出网站）；自检词本站排第 {check['position']}；品牌词进前 3：{b3[0]}/{b3[1]} 次；我们在 Google 前 {TOP} {t['google']} 条"
          f"（前 {FIRST} {t['google_top10']} 条）"
          + ((f"；Bing 查到 {t['bing_read']} 条，前 {BING_TOP} {t['bing_all']} 条（自检第 {bing_check['position']}，"
              f"没查成 {bing_meta.get('failed', 0)}、没做到 {bing_meta.get('left_out', 0)}）") if bing_ran else
             (f"；Bing 测不出来（{bing_check.get('why')}）" if bing_check else ""))
          + f"；花费 ${spent / 1e6:.2f}；接口报错 {len(errors)}，预算没做到 {public['left_out']}"
          + (f"；按题算：平均召回 {round(public['recall']['mean_recall'] * 100)}%，覆盖 {public['recall']['covered']}/{public['recall']['questions']} 题"
             if public["recall"].get("questions") else ""))
    return 0


# ───────────── 自测 ─────────────

def selftest() -> int:
    from types import SimpleNamespace
    qs = [{"id": "q1", "set": "real", "kind": "", "question": "how to pay", "target_url": "https://jasonzhu.ai/en/a"},
          {"id": "q2", "set": "real", "kind": "", "question": "which mor", "target_url": ""},
          {"id": "qb", "set": "frozen", "kind": "brand", "question": "who is jason", "target_url": ""}]
    answers = [{"engine": "chatgpt", "question_id": "q1", "fan_out": ["Stripe China ", "polar fees"]},
               {"engine": "gemini", "question_id": "q1", "fan_out": ["stripe   china", "Paddle countries"]},
               {"engine": "perplexity", "question_id": "q2", "fan_out": ["best mor 2026"]},
               {"engine": "gemini_app", "question_id": "q2", "fan_out": []}]
    fan = by_question(answers)
    assert fan["q1"]["stripe china"] == {"chatgpt", "gemini"}, fan
    assert set(fan["q1"]) == {"stripe china", "polar fees", "paddle countries"}
    seen = lambda you, page="", fp=("a.com",): {"you": you, "your_page": page, "first_page": list(fp)}
    ranks = {"searches": [
        {"query": "stripe china", "google": seen(None), "bing": seen(None)},                        # 多家共搜的缺口
        {"query": "polar fees", "google": seen(4, "https://jasonzhu.ai/en/a"), "bing": seen(None)},
        {"query": "paddle countries", "google": seen(None, fp=()), "bing": {"error": "x"}},        # Google 认不出网站：不算查到
        {"query": "best mor 2026", "google": seen(15, "https://jasonzhu.ai/en/b"), "bing": seen(12, "https://jasonzhu.ai/en/b")}],
        "pages": [{"url": "https://a.com/x", "searches": 3, "cited": 2, "you": False}]}
    placed = placements(ranks)
    assert placed["paddle countries"]["read"] is False and placed["polar fees"]["google"] == 4
    rows = {r["question_id"]: r for r in question_rows(qs, fan, placed)}
    assert rows["q1"] == rows["q1"] | {"searches": 3, "read": 2, "ranked": 1, "top10": 1, "gaps": 1, "shared_gaps": 1}, rows["q1"]
    assert rows["q2"] | {} == rows["q2"] | {"searches": 1, "ranked": 1, "top10": 0, "gaps": 0}, rows["q2"]
    tot = totals(fan, placed)
    assert tot == tot | {"searches": 4, "read": 3, "google": 2, "bing": 1, "google_top10": 1, "bing_top10": 0, "either": 2,
                         "shared": 1}, tot
    text = appendix("2026-11-23", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": True, "position": 1}, True)
    assert "| stripe china | ChatGPT、Gemini（接口） | q1 | jasonzhu.ai/en/a | a.com |" in text, text
    assert "polar fees：Google 4，Bing —" in text and "← 本站" not in text
    assert "测不出来" not in text and "本站在 Google 排第 1" in text, text
    assert "道不带品牌名的题" in text and "品牌题" not in text, text      # 没传品牌题就不出那一行
    serp = {"terms": [{"term": "jasonzhu.ai", "positions": [None, 2], "read": 2, "samples": 3, "top3": 1, "top20": 1}]}
    branded = appendix("2026-11-23", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": True, "position": 1}, False, 0,
                       {"questions": 1, "tot": tot}, serp)
    assert "AI 回答这 2 道不带品牌名的题" in branded and "品牌题 1 道另算" in branded, branded
    assert "| jasonzhu.ai | 前 20 外、2（另有 1 次没查成） | 1/2 |" in branded, branded
    calls = []

    def fake_results(engine, term, budget, fresh):
        calls.append(term)
        return {"jasonzhu.ai": [None], "gosail club": [3]}.get(term, ["x"])

    def fake_placed(rows, own):
        v = rows[0]
        if v == "x":
            raise RuntimeError("boom")
        return {"you": v, "first_page": ["a.com"]}
    fake_bg = SimpleNamespace(results_for=fake_results, placed=fake_placed)
    got = brand_serp(fake_bg, lambda usd: SimpleNamespace(spent=0), ("jasonzhu.ai", "gosail club", "bad"), 2)
    by = {r["term"]: r for r in got["terms"]}
    assert len(calls) == 6 and by["jasonzhu.ai"]["positions"] == [None, None] and by["jasonzhu.ai"]["top3"] == 0
    assert by["gosail club"]["top3"] == 2 and by["bad"]["read"] == 0, by
    bad = appendix("2026-11-23", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": False, "why": "第一页没有本站"})
    assert "Google 排名这次测不出来" in bad and "我们在 Google 前" not in bad and "| q1 | 3 |" in bad, bad
    assert readable({"first_page": []}) is False and readable({"first_page": ["a.com"], "you": None})
    assert from_breadcrumb({"breadcrumb": "https://jasonzhu.ai › en › blog"}) == "https://jasonzhu.ai/en/blog"
    assert from_breadcrumb({"breadcrumb": "https://jasonzhu.ai › ..."}) == "https://jasonzhu.ai"
    assert from_breadcrumb({"breadcrumb": "2.1K+ followers"}) == ""

    def raw(data):      # backlink-guard 0.12.1 对读不出的跳转的输出
        items = [i for i in data["items"] if i.get("type") == "organic" and i.get("url")]
        return [{"url": i["url"], "site": "", "position": n, "redirect": True} for n, i in enumerate(items, 1)]
    fake = SimpleNamespace(organic=raw, page=SimpleNamespace(registrable=lambda u: u.split("/")[2].removeprefix("www.")))
    patch_google(fake)
    patch_google(fake)      # 装两次不叠加
    got = fake.organic({"items": [
        {"type": "organic", "url": "https://google.com/goto?url=CAES", "breadcrumb": "https://www.jasonzhu.ai › en"},
        {"type": "organic", "url": "https://google.com/goto?url=CAES", "breadcrumb": "235K+ followers"}]})
    assert got[0] == {"url": "https://www.jasonzhu.ai/en", "site": "jasonzhu.ai", "position": 1, "from_breadcrumb": True}, got
    assert got[1]["redirect"] is True and got[1]["site"] == "", got
    # 按题算的召回：q1 召回 1/2、q2 1/1，品牌题不算
    rec = recall_summary(question_rows(qs, fan, placed))
    assert rec["questions"] == 2 and rec["mean_recall"] == 0.75 and rec["covered"] == 2 and rec["coverage"] == 1.0, rec
    assert rec["coverage_ci"][1] == 1.0 and rec["p"] is None and rec["n_covered"] == 0, rec       # 没给打分结果：不比引用率
    mk = lambda qid, ranked: {"question_id": qid, "brand": False, "read": 4, "ranked": ranked}
    rs = [mk(f"c{i}", 2) for i in range(4)] + [mk(f"u{i}", 0) for i in range(4)]
    cite = lambda qid, yes: {"engine": "chatgpt", "question_id": qid, "status": "answered", "site_cited": yes}
    sc = [cite(f"c{i}", True) for i in range(4)] * 3 + [cite(f"u{i}", False) for i in range(4)] * 3
    rec2 = recall_summary(rs, sc)
    assert rec2["cited_covered"] == 1.0 and rec2["cited_uncovered"] == 0.0 and rec2["n_covered"] == 4, rec2
    assert rec2["p"] is not None and rec2["p"] < 0.05, rec2       # 8 题完全分开：打乱后只有 2/70 的分法一样极端
    assert recall_summary(rs, sc) == rec2                          # 种子固定：重算一样
    rec3 = recall_summary(rs, [cite(f"c{i}", i % 2 == 0) for i in range(4)] * 3 + [cite(f"u{i}", i % 2 == 0) for i in range(4)] * 3)
    assert rec3["p"] is not None and rec3["p"] > 0.5, rec3         # 两组一样：p 大
    lines = "\n".join(recall_lines(rec2))
    assert "平均召回 25%（区间" in lines and "4/8（50%，区间" in lines and "补排名值得先做" in lines, lines
    assert "算不出来" in "\n".join(recall_lines({"questions": 0}))
    with_rec = appendix("2026-11-23", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": True, "position": 1}, False,
                        0, None, None, rec)
    assert "### 按题算的召回" in with_rec and "至少一条进 Google 前 20 的题 2/2" in with_rec, with_rec
    assert "按题算的召回" not in appendix("2026-11-23", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": False, "why": "x"})
    assert "stripe" not in json.dumps(rec) and "a.com" not in json.dumps(rec)
    pub = json.dumps(question_rows(qs, fan, placed)) + json.dumps(tot)
    assert json.dumps(question_rows(qs, fan, placed)).count('"brand": true') == 1
    assert "stripe" not in pub and "a.com" not in pub, "公开文件不能带搜索词和别的网站"
    # 配对口径（2026-12-01 起）：同一条词（大小写、空格不同也算同一条）两期都查到才比；哈希带密钥，没有密钥不记
    k1 = query_keys({"q1": {"stripe china": {"chatgpt"}, "polar fees": {"gemini"}, "paddle countries": {"gemini"}}}, placed, "k")
    assert len(k1) == 2 and None in k1.values() and 4 in k1.values() and not any("stripe" in h for h in k1), k1
    assert query_keys({"q1": {"polar fees": {"gemini"}}}, placed, "") == {}
    k0 = {hmac.new(b"k", b"stripe china", hashlib.sha256).hexdigest()[:16]: 7, "zzz": 3}
    assert paired(k1, k0) == {"both": 1, "now_top20": 0, "prev_top20": 1, "gained": 0, "lost": 1}
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        Path(d, "fanout-2026-12-07.json").write_text(json.dumps({"query_keys": k0}))
        Path(d, "fanout-2026-12-14.json").write_text(json.dumps({"query_keys": {}}))
        assert previous_keys("2026-12-21", Path(d)) == ("2026-12-07", k0) and previous_keys("2026-12-07", Path(d)) == ("", {})
    assert "共 1 条" in "".join(paired_lines(paired(k1, k0) | {"prev_date": "2026-12-07"}))
    assert "第一次" in "".join(paired_lines({"why": "还没有上一期存了哈希的结果（第一次记）"}))
    # Bing（2026-12-10 起）：AnyAPI 的结果换成 placed() 的格式；自检、限流重试、排队、预算、余额不足
    reg = lambda u: u.split("/")[2].removeprefix("www.")
    bp = bing_placed([{"p": 1, "u": "https://a.com/x?msockid=abc"}, {"p": 2, "u": "https://www.jasonzhu.ai/en/b?msockid=1&q=2"},
                      {"p": 3, "u": "not a url"}], "jasonzhu.ai", reg)
    assert bp["you"] == 2 and bp["your_page"] == "https://www.jasonzhu.ai/en/b?q=2", bp
    assert bp["first_page"] == ["a.com", "jasonzhu.ai"] and bp["first_page_urls"][0] == "https://a.com/x", bp
    sent = []

    def done(items, src="Caracal", usd="0.000935"):
        return 200, {"id": "r1", "status": "COMPLETED", "charge_usd": usd, "provider_response": {"http_status": 200},
                     "output": {"output": {"found": bool(items), "items": items}, "source": {"name": src}}}, {}

    def fake_call(body, idem="", url=GLASSER_RUNS):
        if body is None:                                    # 按 id 取排队中的 Run
            assert url.endswith("/r9"), url
            return done([{"p": 1, "u": "https://c.com/"}], "Badger")
        q = body["input"]["query"]
        assert body["input"]["country"] == "US" and body["provider"] == "anyapi" and idem
        sent.append((q, idem))
        if q == "slow" and len([x for x in sent if x[0] == "slow"]) == 1:
            return 429, {"error": {"code": "rate_limited", "retry_after_ms": 1}}, {}
        if q == "queued":
            return 200, {"id": "r9", "status": "QUEUED"}, {}
        if q == "broke":
            return 402, {"error": {"code": "insufficient_balance"}}, {}
        if q == "empty":
            return done([], usd="0.00")
        return done([{"p": 1, "u": "https://jasonzhu.ai/"}] if q in (CANARY, "mine") else [{"p": 1, "u": "https://b.com/"}])
    bc = bing_canary("2026-12-14", "jasonzhu.ai", reg, fake_call)
    assert bc["ok"] and bc["position"] == 1 and bc["usd"] == Decimal("0.000935"), bc
    got, meta = bing_ranks(["mine", "other", "slow", "queued", "empty"], "2026-12-14", "jasonzhu.ai", reg, 1.0, fake_call, 2)
    assert got["mine"]["you"] == 1 and got["other"]["you"] is None and got["slow"]["first_page"] == ["b.com"], got
    assert got["queued"]["first_page"] == ["c.com"] and got["empty"]["first_page"] == [], got
    assert meta == {"usd": Decimal("0.000935") * 4, "sources": {"Caracal": 4, "Badger": 1}, "failed": 0, "left_out": 0}, meta
    slow = [i for q, i in sent if q == "slow"]
    assert len(slow) == 2 and slow[0] == slow[1], slow          # 限流后用同一个 key 再试一次，不会收两次钱
    assert dict(sent)["mine"] == str(uuid.uuid5(BING_NS, "2026-12-14|mine"))
    got2, meta2 = bing_ranks(["a1", "a2", "a3"], "2026-12-14", "jasonzhu.ai", reg, 0.002, fake_call, 1)
    assert [("left_out" in got2[q]) for q in ("a1", "a2", "a3")] == [False, False, True] and meta2["usd"] == Decimal("0.00187"), meta2
    got3, meta3 = bing_ranks(["broke", "x1"], "2026-12-14", "jasonzhu.ai", reg, 1.0, fake_call, 1)
    assert got3["broke"] == {"error": "Glasser 余额不足"} and got3["x1"] == {"left_out": True} and meta3["failed"] == 1, got3
    other_first = lambda body, idem="", url="": done([{"p": 1, "u": "https://b.com/"}])
    assert bing_canary("2026-12-14", "jasonzhu.ai", reg, other_first)["why"] == "第一条不是本站"
    assert bing_canary("2026-12-14", "jasonzhu.ai", reg, lambda body, idem="", url="": done([]))["why"] == "一条结果都没有"
    assert not bing_canary("2026-12-14", "jasonzhu.ai", reg, lambda body, idem="", url="": (0, {"error": {"code": "URLError"}}, {}))["ok"]
    # 每题的 Bing 几列；按题算的召回只算 Google（Bing 才排上的不算进召回）
    rb = {r["question_id"]: r for r in question_rows(qs, fan, placed)}
    assert rb["q1"]["bing_read"] == 2 and rb["q1"]["bing_ranked"] == 0 and rb["q2"]["bing_ranked"] == 1, rb
    assert rb["q1"]["google_ranked"] == 1 and rb["q2"]["google_ranked"] == 1, rb
    only_bing = [{"question_id": "z", "brand": False, "read": 2, "ranked": 1, "google_ranked": 0}]
    assert recall_summary(only_bing)["mean_recall"] == 0, recall_summary(only_bing)
    assert tot["bing_read"] == 3 and tot["bing_all"] == 1, tot
    tb = appendix("2026-12-14", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": True, "position": 1}, True,
                  bing_check={"ok": True, "position": 1}, bing_meta={"sources": {"Caracal": 2}, "failed": 1, "left_out": 0})
    assert "Bing 前 10 的有 1 条" in tb and "AnyAPI" in tb and "1 条没查成" in tb and "Google 前 20、Bing 前 10 都没有" in tb, tb
    tb2 = appendix("2026-12-14", qs, fan, placed, ranks, tot, "m", 0.1, 0, {"ok": True, "position": 1}, True,
                   bing_check={"ok": False, "why": "第一条不是本站"})
    assert "Bing 排名这次测不出来" in tb2 and "Bing 前 10 的有" not in tb2 and "，Bing —" not in tb2, tb2
    print("fanout selftest ok")
    return 0


def main() -> int:
    if "--selftest" in sys.argv:
        return selftest()
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="合并搜索词、查排名、出报告")
    r.add_argument("--sets", default="frozen,real")
    r.add_argument("--full", help="panel_run.py run --full 写的文件（含 ChatGPT、Perplexity 的搜索词）；没有就只用 Gemini")
    r.add_argument("--gemini", type=int, default=1, help="Gemini 接口每题问几次；0 = 不问")
    r.add_argument("--max-usd", type=float, default=6.0)
    r.add_argument("--limit", type=int, default=0)
    r.add_argument("--date", default="")
    r.add_argument("--public", help="只有计数的结果，提交到公开仓库")
    r.add_argument("--appendix", help="邮件里看的部分（含搜索词原文）")
    r.add_argument("--archive", help="完整结果，加密存档用")
    r.add_argument("--bing", action="store_true", help="也查 Bing 前 10（Glasser 调 AnyAPI，要 GLASSER_API_KEY；约 $0.000935 一条）")
    r.add_argument("--bing-usd", type=float, default=BING_USD, help=f"Bing 另算的封顶，默认 {BING_USD}")
    r.add_argument("--no-brand", dest="brand", action="store_false", help="不查品牌词（默认查，约 $0.05）")
    r.add_argument("--dry", action="store_true", help="什么文件都不写")
    a = ap.parse_args()
    return cmd_run(a)


if __name__ == "__main__":
    sys.exit(main())
