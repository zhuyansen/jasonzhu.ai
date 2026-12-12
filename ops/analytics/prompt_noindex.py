"""提示词库详情页的 noindex 名单 → src/content/opus-prompts/noindex.json

规则（三个库一样）。作品同时满足下面三条才进 noindex 名单：
  1. 收进库里满 MIN_AGE_DAYS 天；
  2. 检查窗口内中英两个网址的 Google 点击合计为 0；
  3. 检查窗口内中英两个网址的 Google 曝光合计不超过 MAX_IMPRESSIONS。
其余一律可收录：有点击的、还在被搜到的（曝光超过上限）、面板题目的目标页、收录不满 28 天的（记进 recheck，
下次再判）。新收录的作品不在名单里，所以默认可收录。

为什么要第 3 条：长尾页单页点击很少，一个月零点击是常态，不等于没人搜。2026-12-12 回测，把「满 28 天且零点击」
放到 11-05（当时详情页全部可收录）去切，被切掉的作品之后 16 天仍拿到同期点击的 11.7%；再加「曝光不超过 5」，
降到 1.2%。以后改规则或门槛，先做同样的回测。

已经在名单里的页：重算时窗口内没有点击就留在名单里，不再看曝光（noindex 之后的曝光只是 Google 还没处理完，
说明不了什么）；有点击就放出来。所以平时重算不会让页面在收录和 noindex 之间来回跳。现有名单如果是按别的门槛
建的，脚本拒绝沿用，要加 --from-scratch 全部重判。

点击和曝光只按 Search Console「按页面」一个维度取。页面再叠加查询词、国家或设备，接口只返回非匿名查询那部分
（本站约两成点击）。2026-12-04 的白名单就是这样把点击最高的详情页关掉的，所以写文件前有两道自检，
有一道不过就不写：
  1. 按页面汇总的点击，不能比按日期汇总的少一成以上；
  2. 名单里不能有带点击的、收录不满 28 天的、面板题目目标页的作品；新进名单的作品曝光不能超过上限。

重算时注意：页面进了名单、被 Google 移出索引之后就拿不到点击了，基本出不来。所以窗口宁可取长（窗口越长，
「零点击且低曝光」越难满足）；刚从 noindex 恢复的页，要等 Google 重新收录、有了完整窗口再判。

用法（在 ops/analytics/ 下跑）：
  python3 prompt_noindex.py                                              # 只算、只打印
  python3 prompt_noindex.py --write                                      # 写文件，窗口 = 最近 28 天定稿数据
  python3 prompt_noindex.py --start 2026-11-05 --end 2026-12-08 --from-scratch --write   # 规则变了，全部重判
凭证同 fetch_gsc.py：环境变量 GSC_TOKEN_JSON，或 .secrets/gsc_token.json。
"""
import argparse
import glob
import json
import os
import re
from datetime import date, timedelta
from urllib.parse import quote

from common import REPO_ROOT, today_cst

API = "https://www.googleapis.com/webmasters/v3"
SITE = "sc-domain:jasonzhu.ai"
OUT_PATH = os.path.join(REPO_ROOT, "src", "content", "opus-prompts", "noindex.json")
MIN_AGE_DAYS = 28
MAX_IMPRESSIONS = 5  # 窗口内中英两个网址的曝光合计超过这个数 = 还在被搜到，不算死页
PAGE_ROWS = 25000  # 接口单次上限

# 库 → 作品清单（生成脚本的产物）。只有带提示词的作品有详情页。
LIBRARIES = {
    "claude-opus-5-5": "src/generated/opus-prompts.json",
    "chatgpt-images-2-6": "src/generated/image-prompts.json",
    "gemini-4": "src/generated/gemini-prompts.json",
}
DETAIL_URL = re.compile(r"^https://jasonzhu\.ai/(?:zh|en)/prompts/([a-z0-9-]+)/(\d{15,})/?$")

RULE = (
    "提示词库详情页 noindex 名单。三个库同一条规则：作品收进库里满 {min_age} 天，并且 {start}～{end} "
    "中英两个网址的 Google 点击合计为 0、曝光合计不超过 {max_impressions}，才进 noindex（robots noindex, follow，不进 sitemap）。"
    "其余一律可收录：有点击的、曝光超过 {max_impressions} 次的（还在被搜到）、面板题目的目标页、"
    "收录不满 {min_age} 天的（记在 recheck，下次再判）。新收录的作品不在名单里，默认可收录。"
    "已在名单里的页，之后重算时没有点击就留着，有点击就放出来。"
    "点击和曝光只按 Search Console「按页面」一个维度取。"
    "名单由 ops/analytics/prompt_noindex.py 生成，不要手改；页面和 sitemap 只通过 src/lib/prompt-indexing.ts 读它。"
    "Claude 动画库详情页的 canonical 指向 Claude 5.5 库的同一个 id，跟着 claude-opus-5-5 的名单走。"
)


def detail_key(url):
    """详情页网址 → (库, 作品 id)；不是三个库的详情页返回 None。"""
    m = DETAIL_URL.match((url or "").split("#")[0].split("?")[0])
    return (m.group(1), m.group(2)) if m and m.group(1) in LIBRARIES else None


def totals_by_work(page_rows, metric):
    """Search Console 按页面的行 [{page, clicks, impressions}] → {(库, id): 中英两个网址的 metric 合计}"""
    out = {}
    for row in page_rows:
        key = detail_key(row.get("page"))
        if key:
            out[key] = out.get(key, 0) + int(row.get(metric, 0))
    return out


def clicks_by_work(page_rows):
    return totals_by_work(page_rows, "clicks")


def impressions_by_work(page_rows):
    return totals_by_work(page_rows, "impressions")


def age_days(work, check_date):
    """到 check_date 为止收进库里多少天：用 addedAt，没有就用 postedAt，两个都没有返回 None。"""
    raw = work.get("addedAt") or work.get("postedAt")
    if not raw:
        return None
    return (check_date - date.fromisoformat(raw[:10])).days


def classify(library, works, clicks, impressions, check_date, protected=frozenset(), listed=frozenset(),
             min_age_days=MIN_AGE_DAYS, max_impressions=MAX_IMPRESSIONS):
    """一个库的作品分出 noindex、recheck 两份名单（都排好序）。两份都不在的 = 可收录。

    listed 是这个库现有名单里的 id。已在名单里的页不再看曝光：noindex 之后的曝光只是 Google 还没处理完，
    说明不了什么；没有点击就留着，有点击（或成了受保护页）就放出来。
    """
    noindex, recheck = [], []
    for work in works:
        key = (library, work["id"])
        if clicks.get(key, 0) > 0 or key in protected:
            continue
        if work["id"] in listed:
            noindex.append(work["id"])
            continue
        age = age_days(work, check_date)
        if age is None or age < min_age_days:  # 不满 28 天，或者没有日期：数据不够，先收录，下次再判
            recheck.append(work["id"])
        elif impressions.get(key, 0) <= max_impressions:
            noindex.append(work["id"])
        # 剩下的：满 28 天、零点击，但曝光超过上限。还在被搜到的长尾页，可收录
    return {"noindex": sorted(noindex), "recheck": sorted(recheck)}


def check_complete(page_clicks_total, date_clicks_total):
    """按页面汇总的点击只会比按日期汇总的多（一次点击可能记到两个页面上）。少了一成以上，说明拿到的不是全量。"""
    if page_clicks_total < 0.9 * date_clicks_total:
        raise ValueError(
            f"按页面汇总只有 {page_clicks_total} 次点击，按日期汇总有 {date_clicks_total} 次：页面数据不全，不能用来定名单"
        )


def check_lists(lists, works_by_lib, clicks, impressions, check_date, protected=frozenset(), listed=None,
                min_age_days=MIN_AGE_DAYS, max_impressions=MAX_IMPRESSIONS):
    """名单自检：noindex 里不能有查不到的、带点击的、受保护的、收录不满 28 天的作品；
    新进名单的（不在 listed 里的）曝光不能超过上限。有问题抛 ValueError。"""
    problems = []
    for library, entry in lists.items():
        known = {work["id"]: work for work in works_by_lib[library]}
        carried = (listed or {}).get(library, frozenset())
        for work_id in entry["noindex"]:
            work = known.get(work_id)
            if work is None:
                problems.append(f"{library}/{work_id}: 不是带提示词的作品")
                continue
            if clicks.get((library, work_id), 0) > 0:
                problems.append(f"{library}/{work_id}: 有 {clicks[(library, work_id)]} 次点击")
            if (library, work_id) in protected:
                problems.append(f"{library}/{work_id}: 是面板题目的目标页")
            age = age_days(work, check_date)
            if age is None or age < min_age_days:
                problems.append(f"{library}/{work_id}: 收录不满 {min_age_days} 天")
            shown = impressions.get((library, work_id), 0)
            if work_id not in carried and shown > max_impressions:
                problems.append(f"{library}/{work_id}: 窗口内有 {shown} 次曝光")
    if problems:
        raise ValueError("noindex 名单没过自检：\n  " + "\n  ".join(problems[:20]))


def carry_over(previous, min_age_days=MIN_AGE_DAYS, max_impressions=MAX_IMPRESSIONS):
    """现有名单里要沿用的作品 → {库: frozenset(id)}。previous 是现有 noindex.json 的内容，没有文件传 None。

    现有名单是按别的门槛建的（或者建的时候还没有曝光这一条），抛 ValueError：要加 --from-scratch 全部重判。
    """
    if previous is None:
        return {library: frozenset() for library in LIBRARIES}
    built_with = (previous.get("minAgeDays"), previous.get("maxImpressions"))
    if built_with != (min_age_days, max_impressions):
        raise ValueError(
            f"现有名单是按 minAgeDays={built_with[0]}、maxImpressions={built_with[1]} 建的，"
            f"现在的门槛是 {min_age_days}、{max_impressions}：不能沿用，加 --from-scratch 全部重判"
        )
    libraries = previous.get("libraries", {})
    return {library: frozenset(libraries.get(library, {}).get("noindex", [])) for library in LIBRARIES}


def load_previous():
    """现有的 noindex.json；没有这个文件返回 None。"""
    if not os.path.exists(OUT_PATH):
        return None
    with open(OUT_PATH, encoding="utf-8") as f:
        return json.load(f)


def load_works():
    """每个库里带提示词的作品（也就是有详情页的作品）。"""
    out = {}
    for library, rel in LIBRARIES.items():
        with open(os.path.join(REPO_ROOT, rel), encoding="utf-8") as f:
            out[library] = [case for case in json.load(f)["cases"] if case.get("prompt")]
    return out


def protected_from_questions():
    """面板题库里目标页是提示词详情页的题。这些页不进 noindex 名单，不然题目量的东西就变了。"""
    keys = set()
    for path in sorted(glob.glob(os.path.join(REPO_ROOT, "ops", "geo", "questions*.json"))):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        for question in data.get("questions", []) if isinstance(data, dict) else data:
            key = detail_key(question.get("target_url")) if isinstance(question, dict) else None
            if key:
                keys.add(key)
    return frozenset(keys)


def gsc_rows(session, start, end, dims):
    """searchAnalytics.query，只取定稿数据，翻页取完。"""
    rows, start_row = [], 0
    while True:
        body = {"startDate": str(start), "endDate": str(end), "dimensions": dims, "dataState": "final",
                "rowLimit": PAGE_ROWS, "startRow": start_row}
        resp = session.post(f"{API}/sites/{quote(SITE, safe='')}/searchAnalytics/query", json=body, timeout=120)
        resp.raise_for_status()
        got = resp.json().get("rows", [])
        rows += [{**{d: row["keys"][i] for i, d in enumerate(dims)}, "clicks": row["clicks"], "impressions": row["impressions"]}
                 for row in got]
        if len(got) < PAGE_ROWS:
            return rows
        start_row += PAGE_ROWS


def main():
    ap = argparse.ArgumentParser(description="按 Search Console 页面级的点击和曝光重算提示词详情页的 noindex 名单")
    ap.add_argument("--start", type=date.fromisoformat, help="窗口第一天，默认 = 最后一天往前 27 天")
    ap.add_argument("--end", type=date.fromisoformat, help="窗口最后一天，默认 = 北京时间今天往前 3 天（等 Search Console 定稿）")
    ap.add_argument("--write", action="store_true", help="写 src/content/opus-prompts/noindex.json；不加只打印")
    ap.add_argument("--from-scratch", action="store_true", help="不沿用现有名单，全部按规则重判（规则或门槛变了才用）")
    args = ap.parse_args()
    end = args.end or today_cst() - timedelta(days=3)
    start = args.start or end - timedelta(days=27)

    previous = load_previous()
    try:  # 联网之前先定下沿用哪些：现有名单的门槛和现在不一样，当场停下
        listed = {library: frozenset() for library in LIBRARIES} if args.from_scratch else carry_over(previous)
    except ValueError as e:
        raise SystemExit(str(e))

    from fetch_gsc import session  # 放在这里导入：跑测试不需要 google-auth

    s = session()
    if not s:
        raise SystemExit("没配 GSC_TOKEN_JSON（或 .secrets/gsc_token.json）")
    pages = gsc_rows(s, start, end, ["page"])
    by_date = gsc_rows(s, start, end, ["date"])
    page_total, date_total = sum(r["clicks"] for r in pages), sum(r["clicks"] for r in by_date)
    check_complete(page_total, date_total)

    works, protected = load_works(), protected_from_questions()
    clicks, impressions = clicks_by_work(pages), impressions_by_work(pages)
    lists = {
        library: classify(library, works[library], clicks, impressions, end, protected, listed[library])
        for library in LIBRARIES
    }
    check_lists(lists, works, clicks, impressions, end, protected, listed)

    print(f"窗口 {start}～{end}：按页面 {page_total} 次点击，按日期 {date_total} 次；面板题目的目标页 {len(protected)} 个")
    print("现有名单：" + ("不沿用，全部重判（--from-scratch）" if args.from_scratch else "沿用，名单里的页只看有没有点击"))
    for library in LIBRARIES:
        total, blocked, pending = len(works[library]), set(lists[library]["noindex"]), len(lists[library]["recheck"])
        before = set((previous or {}).get("libraries", {}).get(library, {}).get("noindex", []))
        print(
            f"{library}: 带提示词的作品 {total}，可收录 {total - len(blocked)}（其中不满 {MIN_AGE_DAYS} 天待复查 {pending}），"
            f"noindex {len(blocked)}；和现有名单比：放回 {len(before - blocked)}，新进 {len(blocked - before)}"
        )
        # 点击最高的 10 个作品打出来给人看一眼：它们都应该是「可收录」（check_lists 已经保证，这里是第二双眼睛）
        top = sorted(((n, work_id) for (lib, work_id), n in clicks.items() if lib == library and n > 0), reverse=True)[:10]
        for n, work_id in top:
            print(f"    {n:4d} 次点击  {work_id}  {'noindex ← 不应该出现' if work_id in blocked else '可收录'}")
    if not args.write:
        print("没加 --write，没有写文件")
        return
    data = {
        "rule": RULE.format(min_age=MIN_AGE_DAYS, max_impressions=MAX_IMPRESSIONS, start=start, end=end),
        "checkedAt": str(today_cst()),
        "gscWindow": [str(start), str(end)],
        "minAgeDays": MIN_AGE_DAYS,
        "maxImpressions": MAX_IMPRESSIONS,
        "libraries": lists,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"已写 {os.path.relpath(OUT_PATH, REPO_ROOT)}")


if __name__ == "__main__":
    main()
