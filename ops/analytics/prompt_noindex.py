"""提示词库详情页的 noindex 名单 → src/content/opus-prompts/noindex.json

规则（三个库一样）：作品收进库里满 MIN_AGE_DAYS 天，并且检查窗口内中英两个网址的 Google 点击合计为 0，
才进 noindex 名单。其余一律可收录：有点击的、面板题目的目标页、收录不满 28 天的（记进 recheck，下次再判）。
新收录的作品不在名单里，所以默认可收录。

点击只按 Search Console「按页面」一个维度取。页面再叠加查询词、国家或设备，接口只返回非匿名查询那部分
（本站约两成点击）。2026-12-04 的白名单就是这样把点击最高的详情页关掉的，所以写文件前有两道自检，
有一道不过就不写：
  1. 按页面汇总的点击，不能比按日期汇总的少一成以上；
  2. 名单里不能有带点击的、收录不满 28 天的、面板题目目标页的作品。

重算时注意：进了名单的页再也拿不到 Google 点击，所以名单只增不减。点击少的页碰上一个零点击的窗口就永久出局，
窗口宁可取长（--start 往前放到 90 天）；刚从 noindex 恢复的页，要等 Google 重新收录、有了完整窗口再判。

用法（在 ops/analytics/ 下跑）：
  python3 prompt_noindex.py                                              # 只算、只打印
  python3 prompt_noindex.py --write                                      # 写文件，窗口 = 最近 28 天定稿数据
  python3 prompt_noindex.py --start 2026-11-05 --end 2026-12-08 --write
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
    "中英两个网址的 Google 点击合计为 0，才进 noindex（robots noindex, follow，不进 sitemap）。"
    "其余一律可收录：有点击的、面板题目的目标页、收录不满 {min_age} 天的（记在 recheck，下次再判）。"
    "新收录的作品不在名单里，默认可收录。点击只按 Search Console「按页面」一个维度取。"
    "名单由 ops/analytics/prompt_noindex.py 生成，不要手改；页面和 sitemap 只通过 src/lib/prompt-indexing.ts 读它。"
    "Claude 动画库详情页的 canonical 指向 Claude 5.5 库的同一个 id，跟着 claude-opus-5-5 的名单走。"
)


def detail_key(url):
    """详情页网址 → (库, 作品 id)；不是三个库的详情页返回 None。"""
    m = DETAIL_URL.match((url or "").split("#")[0].split("?")[0])
    return (m.group(1), m.group(2)) if m and m.group(1) in LIBRARIES else None


def clicks_by_work(page_rows):
    """Search Console 按页面的行 [{page, clicks}] → {(库, id): 中英两个网址的点击合计}"""
    out = {}
    for row in page_rows:
        key = detail_key(row.get("page"))
        if key:
            out[key] = out.get(key, 0) + int(row.get("clicks", 0))
    return out


def age_days(work, check_date):
    """到 check_date 为止收进库里多少天：用 addedAt，没有就用 postedAt，两个都没有返回 None。"""
    raw = work.get("addedAt") or work.get("postedAt")
    if not raw:
        return None
    return (check_date - date.fromisoformat(raw[:10])).days


def classify(library, works, clicks, check_date, protected=frozenset(), min_age_days=MIN_AGE_DAYS):
    """一个库的作品分出 noindex、recheck 两份名单（都排好序）。两份都不在的 = 有点击或受保护，可收录。"""
    noindex, recheck = [], []
    for work in works:
        key = (library, work["id"])
        if clicks.get(key, 0) > 0 or key in protected:
            continue
        age = age_days(work, check_date)
        if age is not None and age >= min_age_days:
            noindex.append(work["id"])
        else:  # 不满 28 天，或者没有日期：数据不够，先收录，下次再判
            recheck.append(work["id"])
    return {"noindex": sorted(noindex), "recheck": sorted(recheck)}


def check_complete(page_clicks_total, date_clicks_total):
    """按页面汇总的点击只会比按日期汇总的多（一次点击可能记到两个页面上）。少了一成以上，说明拿到的不是全量。"""
    if page_clicks_total < 0.9 * date_clicks_total:
        raise ValueError(
            f"按页面汇总只有 {page_clicks_total} 次点击，按日期汇总有 {date_clicks_total} 次：页面数据不全，不能用来定名单"
        )


def check_lists(lists, works_by_lib, clicks, check_date, protected=frozenset(), min_age_days=MIN_AGE_DAYS):
    """名单自检：noindex 里不能有查不到的、带点击的、受保护的、收录不满 28 天的作品。有问题抛 ValueError。"""
    problems = []
    for library, entry in lists.items():
        known = {work["id"]: work for work in works_by_lib[library]}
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
    if problems:
        raise ValueError("noindex 名单没过自检：\n  " + "\n  ".join(problems[:20]))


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
    ap = argparse.ArgumentParser(description="按 Search Console 页面级点击重算提示词详情页的 noindex 名单")
    ap.add_argument("--start", type=date.fromisoformat, help="窗口第一天，默认 = 最后一天往前 27 天")
    ap.add_argument("--end", type=date.fromisoformat, help="窗口最后一天，默认 = 北京时间今天往前 3 天（等 Search Console 定稿）")
    ap.add_argument("--write", action="store_true", help="写 src/content/opus-prompts/noindex.json；不加只打印")
    args = ap.parse_args()
    end = args.end or today_cst() - timedelta(days=3)
    start = args.start or end - timedelta(days=27)

    from fetch_gsc import session  # 放在这里导入：跑测试不需要 google-auth

    s = session()
    if not s:
        raise SystemExit("没配 GSC_TOKEN_JSON（或 .secrets/gsc_token.json）")
    pages = gsc_rows(s, start, end, ["page"])
    by_date = gsc_rows(s, start, end, ["date"])
    page_total, date_total = sum(r["clicks"] for r in pages), sum(r["clicks"] for r in by_date)
    check_complete(page_total, date_total)

    works, clicks, protected = load_works(), clicks_by_work(pages), protected_from_questions()
    lists = {library: classify(library, works[library], clicks, end, protected) for library in LIBRARIES}
    check_lists(lists, works, clicks, end, protected)

    print(f"窗口 {start}～{end}：按页面 {page_total} 次点击，按日期 {date_total} 次；面板题目的目标页 {len(protected)} 个")
    for library in LIBRARIES:
        total, blocked, pending = len(works[library]), set(lists[library]["noindex"]), len(lists[library]["recheck"])
        print(f"{library}: 带提示词的作品 {total}，可收录 {total - len(blocked)}（其中不满 {MIN_AGE_DAYS} 天待复查 {pending}），noindex {len(blocked)}")
        # 点击最高的 10 个作品打出来给人看一眼：它们都应该是「可收录」（check_lists 已经保证，这里是第二双眼睛）
        top = sorted(((n, work_id) for (lib, work_id), n in clicks.items() if lib == library and n > 0), reverse=True)[:10]
        for n, work_id in top:
            print(f"    {n:4d} 次点击  {work_id}  {'noindex ← 不应该出现' if work_id in blocked else '可收录'}")
    if not args.write:
        print("没加 --write，没有写文件")
        return
    data = {
        "rule": RULE.format(min_age=MIN_AGE_DAYS, start=start, end=end),
        "checkedAt": str(today_cst()),
        "gscWindow": [str(start), str(end)],
        "minAgeDays": MIN_AGE_DAYS,
        "libraries": lists,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"已写 {os.path.relpath(OUT_PATH, REPO_ROOT)}")


if __name__ == "__main__":
    main()
