#!/usr/bin/env python3
"""水表的「曝光层」，和点击层一起按品牌词 / 非品牌词拆开（2026-11-26 起，每月一次）。

为什么拆：品牌词的流量跟着名气涨，不算 SEO 的成绩；成绩看非品牌（《Product-Led SEO》p137）。曝光又比点击早，
是新页起作用最早看得到的信号（p90、p167）。所以水表在点击层前面加一层曝光，两层都分品牌、非品牌。

口径（Search Console，sc-domain:jasonzhu.ai，网页搜索）：
  总数   不带维度查：含 Google 隐去的匿名查询，是全部。
  品牌   按搜索词查到的词里，命中 BRAND 的（jasonzhu、jason zhu、祝彦森、gosail……）。
  非品牌 按搜索词查到的其余的词。
  带操作符的（site:、引号、减号……）是排名监控工具在跑，不是人，单列，不进品牌和非品牌（和数据日报 fetch_gsc.py 同一个规则）。
  匿名   总数减去按词查到的全部：Google 不给词，分不了品牌不品牌，单列。
改了 BRAND 的写法，前后几个月就不能比；要改就在 lineage 里记一笔。

凭证：和数据日报一样，环境变量 GSC_TOKEN_JSON，本地是 ops/analytics/.secrets/gsc_token.json。只读，不花钱。
公开文件只有计数，没有搜索词：ops/geo/panel/brand-split-<年-月>.json。

另有一个每周的子命令 groups（2026-12-01 起，附录 D 第 14 条，诊断，不算效果）：产品词（agent skills hub、agentskillshub……）
和公司词（gosailglobal、gosail global、brickai……）在 Search Console 里的展示、点击、平均名次（按展示加权）、美国那部分、
落地页，jasonzhu.ai 和 agentskillshub.top 两个属性都看，近 7 天和近 28 天（截到 3 天前，Search Console 有延迟）。
4.1 第 1 行（jasonzhu.ai 等本人词）的原口径不变，不在这里算。带操作符的查询（排名工具）不算。公开文件只有计数和两站自己的路径，
搜索词只进邮件：ops/geo/panel/brand-groups-<日期>.json。

用法：
  python3 ops/geo/brand_split.py groups --public auto --section /tmp/g.md --appendix /tmp/g-mail.md
  python3 ops/geo/brand_split.py --selftest
  python3 ops/geo/brand_split.py run --month 2026-10 --public ops/geo/panel/brand-split-2026-10.json
  python3 ops/geo/brand_split.py run --prev --public auto --appendix /tmp/brand.md   # 上个整月（工作流每月第一个周一）
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.parse
from datetime import date, timedelta
from pathlib import Path

GEO = Path(__file__).resolve().parent
PANEL = GEO / "panel"
BRAND = re.compile(r"jason\s*-?\s*zhu|jasonzhu|祝彦森|朱彦森|zhu\s*yansen|yansen|gosail|go\s*sail", re.I)
PAGE = 25000            # Search Console 每次最多给这么多行


def is_brand(q: str) -> bool:
    return bool(BRAND.search(q or ""))


def month_range(month: str) -> tuple[date, date]:
    y, m = map(int, month.split("-"))
    start = date(y, m, 1)
    end = (date(y + (m == 12), m % 12 + 1, 1)) - timedelta(days=1)
    return start, end


def split(total: dict, rows: list[dict], is_operator) -> dict:
    """total：不带维度的总数；rows：按搜索词的行。返回各类的点击、曝光和占比。"""
    out = {k: {"clicks": 0, "impressions": 0, "queries": 0} for k in ("brand", "nonbrand", "operator")}
    for r in rows:
        k = "operator" if is_operator(r["query"]) else ("brand" if is_brand(r["query"]) else "nonbrand")
        out[k]["clicks"] += r["clicks"]
        out[k]["impressions"] += r["impressions"]
        out[k]["queries"] += 1
    seen = {m: sum(out[k][m] for k in out) for m in ("clicks", "impressions")}
    out["anonymized"] = {m: max(0, total[m] - seen[m]) for m in ("clicks", "impressions")}
    out["total"] = {m: total[m] for m in ("clicks", "impressions")}
    known = {m: out["brand"][m] + out["nonbrand"][m] for m in ("clicks", "impressions")}
    out["nonbrand_share"] = {m: round(out["nonbrand"][m] / known[m], 4) if known[m] else None for m in ("clicks", "impressions")}
    out["anonymized_share"] = {m: round(out["anonymized"][m] / total[m], 4) if total[m] else None for m in ("clicks", "impressions")}
    return out


def lines(month: str, start: date, end: date, s: dict, prev: dict | None = None) -> list[str]:
    pc = lambda x: "—" if x is None else f"{round(x * 100)}%"
    out = [f"### 水表 · 曝光层和点击层：品牌词 / 非品牌词（{month}，{start} 至 {end}）", "",
           "| | 曝光 | 点击 |", "|---|---|---|"]
    for k, name in (("total", "全部"), ("nonbrand", "非品牌"), ("brand", "品牌"), ("anonymized", "匿名（Google 不给词）"),
                    ("operator", "带操作符（排名工具）")):
        out.append(f"| {name} | {s[k]['impressions']:,} | {s[k]['clicks']:,} |")
    out += ["", f"能分的部分里非品牌占：曝光 {pc(s['nonbrand_share']['impressions'])}、点击 {pc(s['nonbrand_share']['clicks'])}；"
            f"匿名占全部的：曝光 {pc(s['anonymized_share']['impressions'])}、点击 {pc(s['anonymized_share']['clicks'])}。"]
    if prev:
        d = lambda k, m: s[k][m] - prev[k][m]
        out.append(f"比上个月：非品牌曝光 {d('nonbrand', 'impressions'):+,}、非品牌点击 {d('nonbrand', 'clicks'):+,}；"
                   f"品牌曝光 {d('brand', 'impressions'):+,}、品牌点击 {d('brand', 'clicks'):+,}。")
    out += ["成绩看非品牌；品牌那行跟着名气走。匿名那部分分不了，只看它的占比变没变。", ""]
    return out


def fetch(start: date, end: date) -> tuple[dict, list[dict], object]:
    sys.path.insert(0, str(GEO.parent / "analytics"))
    import fetch_gsc as g     # noqa: E402  数据日报同一套凭证和操作符规则
    s = g.session()
    if not s:
        raise SystemExit("没有 Search Console 凭证：设 GSC_TOKEN_JSON，或放 ops/analytics/.secrets/gsc_token.json")
    url = f"{g.API}/sites/{g.quote(g.SITE, safe='')}/searchAnalytics/query"
    base = {"startDate": str(start), "endDate": str(end), "type": "web"}
    r = s.post(url, json=base, timeout=60)
    r.raise_for_status()
    t = (r.json().get("rows") or [{"clicks": 0, "impressions": 0}])[0]
    rows, offset = [], 0
    while True:
        r = s.post(url, json=base | {"dimensions": ["query"], "rowLimit": PAGE, "startRow": offset}, timeout=120)
        r.raise_for_status()
        got = r.json().get("rows") or []
        rows += [{"query": x["keys"][0], "clicks": x["clicks"], "impressions": x["impressions"]} for x in got]
        if len(got) < PAGE:
            break
        offset += PAGE
    return {"clicks": t["clicks"], "impressions": t["impressions"]}, rows, g.is_operator


def cmd_run(a) -> int:
    if a.prev:
        first = date.today().replace(day=1) - timedelta(days=1)
        month = first.strftime("%Y-%m")
    else:
        month = a.month
    start, end = month_range(month)
    partial = end > date.today() - timedelta(days=3)          # Search Console 约晚 2–3 天：没过完的月只取到能取的那天
    end = min(end, date.today() - timedelta(days=3))
    total, rows, is_operator = fetch(start, end)
    s = split(total, rows, is_operator)
    prev_month = (start - timedelta(days=1)).strftime("%Y-%m")
    prev_file = PANEL / f"brand-split-{prev_month}.json"
    prev_doc = json.loads(prev_file.read_text(encoding="utf-8")) if prev_file.exists() else None
    prev = prev_doc["split"] if prev_doc and not partial and not prev_doc.get("partial") else None   # 不完整的月不和上月比
    text = "\n".join(lines(month, start, end, s, prev))
    public = {"month": month, "window": [str(start), str(end)], "partial": partial, "site": "sc-domain:jasonzhu.ai", "search_type": "web",
              "brand_pattern": BRAND.pattern, "split": s}
    out = a.public if a.public != "auto" else str(PANEL / f"brand-split-{month}.json")
    if out:
        Path(out).write_text(json.dumps(public, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if a.appendix:
        Path(a.appendix).write_text(text + "\n", encoding="utf-8")
    print(text)
    return 0


# ───────────── 每周：产品词、公司词（groups） ─────────────

GROUP_SITES = ("sc-domain:jasonzhu.ai", "sc-domain:agentskillshub.top")
GROUPS = {   # Search Console 的 includingRegex 用 RE2；改了写法前后就不能比，要改就加新组
    "product": ("产品词", r"(?i)agent\s*-?\s*skills?\s*-?\s*hub|agentskillshub"),
    "company": ("公司词", r"(?i)gosail\s*-?\s*global|brickai|\bbrick ai\b"),
}
GROUP_WINDOWS = (7, 28)


def group_stats(qrows: list[dict], prows: list[dict], crows: list[dict], is_operator) -> dict:
    """一组词一个窗口：按词的行（去掉带操作符的）→ 展示、点击、词数、按展示加权的平均名次；美国那部分；落地页（只留路径）。"""
    q = [r for r in qrows if not is_operator(r["keys"][0])]
    imp = sum(r["impressions"] for r in q)
    pos = round(sum(r["position"] * r["impressions"] for r in q) / imp, 1) if imp else None
    us = [r for r in crows if r["keys"][0] == "usa"]
    us_imp = sum(r["impressions"] for r in us)
    pages = sorted(((urllib.parse.urlparse(r["keys"][0]).path or "/", r["impressions"], r["clicks"]) for r in prows),
                   key=lambda x: (-x[1], x[0]))
    return {"impressions": imp, "clicks": sum(r["clicks"] for r in q), "queries": len(q), "position": pos,
            "us_impressions": us_imp,
            "us_position": round(sum(r["position"] * r["impressions"] for r in us) / us_imp, 1) if us_imp else None,
            "pages": [{"path": p, "impressions": i, "clicks": c} for p, i, c in pages[:5]]}


def fetch_group(s, api: str, site: str, start: date, end: date, regex: str) -> tuple[list, list, list]:
    url = f"{api}/sites/{urllib.parse.quote(site, safe='')}/searchAnalytics/query"
    flt = [{"filters": [{"dimension": "query", "operator": "includingRegex", "expression": regex}]}]
    got = []
    for dims in (["query"], ["page"], ["country"]):
        r = s.post(url, json={"startDate": str(start), "endDate": str(end), "type": "web", "dimensions": dims,
                              "dimensionFilterGroups": flt, "rowLimit": 1000}, timeout=60)
        r.raise_for_status()
        got.append(r.json().get("rows") or [])
    return got[0], got[1], got[2]


def group_lines(doc: dict) -> list[str]:
    out = [f"## 品牌词诊断：产品词、公司词（Search Console，截到 {doc['end']}；不算效果，4.1 第 1 行原口径不变）", "",
           "平均名次按展示加权；「美国」是 country=usa 那部分。带操作符的查询（排名工具）不算。没有展示的格写「–」。", "",
           "| 属性 | 组 | 窗口 | 展示 | 点击 | 平均名次 | 美国展示 | 美国平均名次 | 落地页（展示） |", "|---|---|---|---|---|---|---|---|---|"]
    for site, per in doc["sites"].items():
        for g, wins in per.items():
            for w, st in wins.items():
                pages = "、".join(f"{p['path']}（{p['impressions']}）" for p in st["pages"][:3]) or "–"
                out.append(f"| {site.removeprefix('sc-domain:')} | {GROUPS[g][0]} | 近 {w} 天 | {st['impressions']} | {st['clicks']} | "
                           f"{st['position'] if st['position'] is not None else '–'} | {st['us_impressions']} | "
                           f"{st['us_position'] if st['us_position'] is not None else '–'} | {pages} |")
    return out + [""]


def cmd_groups(a) -> int:
    sys.path.insert(0, str(GEO.parent / "analytics"))
    import fetch_gsc as g     # noqa: E402  数据日报同一套凭证和操作符规则
    s = g.session()
    if not s:
        print("没有 Search Console 凭证（GSC_TOKEN_JSON），品牌词诊断跳过")
        return 0
    end = date.fromisoformat(a.end) if a.end else date.today() - timedelta(days=3)
    doc = {"date": a.date or str(date.today()), "end": str(end), "search_type": "web",
           "groups": {k: v[1] for k, v in GROUPS.items()}, "sites": {}}
    mail = ["", "**品牌词诊断：产品词、公司词的搜索词**（Search Console，近 28 天，按展示排）", ""]
    for site in GROUP_SITES:
        doc["sites"][site] = {}
        for key, (name, regex) in GROUPS.items():
            doc["sites"][site][key] = {}
            for w in GROUP_WINDOWS:
                qrows, prows, crows = fetch_group(s, g.API, site, end - timedelta(days=w - 1), end, regex)
                doc["sites"][site][key][str(w)] = group_stats(qrows, prows, crows, g.is_operator)
                if w == max(GROUP_WINDOWS):
                    top = sorted((r for r in qrows if not g.is_operator(r["keys"][0])), key=lambda r: -r["impressions"])[:10]
                    mail.append(f"- {site.removeprefix('sc-domain:')} · {name}：" + ("、".join(
                        f"{r['keys'][0]}（展示 {r['impressions']}，第 {r['position']:.1f}）" for r in top) or "没有"))
    text = "\n".join(group_lines(doc))
    out = a.public if a.public != "auto" else str(PANEL / f"brand-groups-{doc['date']}.json")
    if out:
        Path(out).write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if a.section:
        Path(a.section).write_text(text + "\n", encoding="utf-8")
    if a.appendix:
        Path(a.appendix).write_text("\n".join(mail) + "\n", encoding="utf-8")
    print(text)
    return 0


def selftest() -> int:
    assert is_brand("jasonzhu ai") and is_brand("Jason Zhu GoSail") and is_brand("祝彦森") and is_brand("jason-zhu")
    assert not is_brand("best ai video generator") and not is_brand("zhuque") and not is_brand("json")
    assert month_range("2026-12") == (date(2026, 12, 1), date(2026, 12, 31)) and month_range("2026-02")[1] == date(2026, 2, 28)
    op = lambda q: q.startswith("site:")
    rows = [{"query": "jasonzhu", "clicks": 5, "impressions": 50}, {"query": "stripe china", "clicks": 3, "impressions": 300},
            {"query": "site:jasonzhu.ai", "clicks": 0, "impressions": 40}, {"query": "fable 5.5", "clicks": 1, "impressions": 100}]
    s = split({"clicks": 12, "impressions": 700}, rows, op)
    assert s["brand"] == {"clicks": 5, "impressions": 50, "queries": 1} and s["nonbrand"]["impressions"] == 400, s
    assert s["operator"]["impressions"] == 40 and s["anonymized"] == {"clicks": 3, "impressions": 210}, s
    assert s["nonbrand_share"] == {"clicks": round(4 / 9, 4), "impressions": round(400 / 450, 4)}, s
    text = "\n".join(lines("2026-10", date(2026, 10, 1), date(2026, 10, 31), s, s))
    assert "| 非品牌 | 400 | 4 |" in text and "匿名占全部的：曝光 30%" in text and "非品牌曝光 +0" in text, text
    assert "stripe" not in json.dumps(s), "公开文件不能带搜索词"
    # 每周的产品词、公司词（groups）：带操作符的不算；名次按展示加权；公开文件只留路径，不留搜索词
    qrows = [{"keys": ["agent skills hub"], "impressions": 30, "clicks": 3, "position": 2.0},
             {"keys": ["agentskillshub review"], "impressions": 10, "clicks": 0, "position": 6.0},
             {"keys": ['"agent skills hub"'], "impressions": 99, "clicks": 0, "position": 1.0}]
    prows = [{"keys": ["https://agentskillshub.top/"], "impressions": 35, "clicks": 3, "position": 2.5}]
    crows = [{"keys": ["usa"], "impressions": 8, "clicks": 1, "position": 3.0}, {"keys": ["chn"], "impressions": 32, "clicks": 2, "position": 2.0}]
    st = group_stats(qrows, prows, crows, lambda q: '"' in q)
    assert st == {"impressions": 40, "clicks": 3, "queries": 2, "position": 3.0, "us_impressions": 8, "us_position": 3.0,
                  "pages": [{"path": "/", "impressions": 35, "clicks": 3}]}, st
    assert "review" not in json.dumps(st)
    import re as _re
    assert _re.search(GROUPS["product"][1], "AgentSkillsHub") and _re.search(GROUPS["company"][1], "gosail global llc")
    assert not _re.search(GROUPS["company"][1], "gosail club") and not _re.search(GROUPS["product"][1], "skills hub")
    doc = {"end": "2026-11-28", "sites": {"sc-domain:jasonzhu.ai": {"company": {"7": group_stats([], [], [], lambda q: False)}}}}
    assert "| jasonzhu.ai | 公司词 | 近 7 天 | 0 | 0 | – | 0 | – | – |" in "\n".join(group_lines(doc))
    print("brand_split selftest ok")
    return 0


def main() -> int:
    if "--selftest" in sys.argv:
        return selftest()
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="拆一个月的品牌词 / 非品牌词")
    g = r.add_mutually_exclusive_group(required=True)
    g.add_argument("--month", help="YYYY-MM")
    g.add_argument("--prev", action="store_true", help="上个整月")
    r.add_argument("--public", help="计数文件路径；auto = ops/geo/panel/brand-split-<月>.json")
    r.add_argument("--appendix", help="邮件里看的部分（markdown）")
    w = sub.add_parser("groups", help="每周：产品词、公司词在 Search Console 的展示、名次、落地页（两个属性）")
    w.add_argument("--date", default="", help="记在哪一天（默认今天）")
    w.add_argument("--end", default="", help="截到哪一天（默认 3 天前）")
    w.add_argument("--public", default="", help="计数文件；auto = ops/geo/panel/brand-groups-<日期>.json")
    w.add_argument("--section", default="", help="摘要那一段（markdown，公开）")
    w.add_argument("--appendix", default="", help="邮件里看的搜索词")
    a = ap.parse_args()
    return cmd_groups(a) if a.cmd == "groups" else cmd_run(a)


if __name__ == "__main__":
    sys.exit(main())
