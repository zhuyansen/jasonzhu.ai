"""站内一手数据 + 自动化管线健康

- 订阅：Supabase subscribers（只取 source / created_at / unsubscribed_at / heard_from，不取邮箱）+ KV 兜底队列积压（订阅、退订）
- 「从哪知道这里」：近 7 天新订阅（Supabase heard_from）和付费订单（KV xhpay_order:*）各按来源计数
- 文章阅读：Supabase page_views 是累计计数，和上次快照（state/page_views.json，CI 用 actions/cache 带过来）做差得到当日增量
- 管线：今日快讯有没有出、昨天那期的邮件发完没有（KV 发信账本）、提示词库每日收录、GitHub 合集同步、各 workflow 最近一次结果、线上 sitemap 条数
"""
import glob
import json
import os
import re
import time
from collections import Counter
from datetime import datetime, timedelta, timezone

import requests

from common import CST, REPO_ROOT, STATE, redact, run, save, secret, today_cst

WORKFLOWS = {"daily-news.yml": "快讯采集", "opus-prompts-daily.yml": "提示词库每日收录",
             "opus-prompts-refresh.yml": "提示词库每周核验", "geo-panel.yml": "GEO 引用面板",
             "seller-weekly.yml": "卖家周报", "referral-monthly.yml": "引荐月报",
             "indexnow.yml": "IndexNow 推送", "ai-visibility-monthly.yml": "GEO 月榜"}
AWESOME = "zhuyansen/awesome-opus-5.5-video"
AWESOME_REPOS = ("zhuyansen/awesome-opus-5.5-video", "zhuyansen/awesome-chatgpt-images-2.6", "zhuyansen/awesome-gemini-4-prompts",
                 "zhuyansen/awesome-astra6-3-videos")
# 日报列 star 的仓库（和上次日报比涨了多少）。Astra 合集 2027-01-02 加：12-28/29 越南 Facebook 那波流量就是从它起来的
STAR_REPOS = ("zhuyansen/awesome-opus-5.5-video", "zhuyansen/awesome-astra6-3-videos")

# 定时触发（2026-11-09 起）：Vercel Cron 按点调 /api/cron/<job>（src/app/api/cron/[job]/route.ts），它再手动触发工作流；
# GitHub 自己的 schedule 只当备用（常晚几个小时）。看每个任务最近一个该触发的点：点后第一次运行是不是手动触发（workflow_dispatch）、
# 晚了几分钟。没有运行、或是 GitHub 定时补跑的 = Vercel 没按点触发成。原因看接口记在 KV cron:dispatch:<job> 的结果：
# token 没有 Actions 权限、过期，会记下 GitHub 的报错；CRON_SECRET 不对时接口直接拒绝，不留记录。
CRON_SLOTS = (("快讯", "news-1", "daily-news.yml", 5, 30), ("日报", "report", "analytics-daily.yml", 8, 20),
              ("提示词库", "prompts", "opus-prompts-daily.yml", 9, 17))
CRON_SINCE = datetime(2026, 11, 9, tzinfo=CST)   # 这之前的点还是 GitHub 定时，不查
CRON_LATE_MIN = 20


def supa():
    url = secret("NEXT_PUBLIC_SUPABASE_URL") or secret("SUPABASE_URL")
    key = secret("SUPABASE_SERVICE_KEY") or secret("NEXT_PUBLIC_SUPABASE_ANON_KEY")
    if not url or not key:
        return None
    h = {"apikey": key, "Authorization": f"Bearer {key}"}
    return lambda path, **kw: requests.get(f"{url}/rest/v1/{path}", headers={**h, **kw.pop("headers", {})}, timeout=60, **kw)


def flood_count(get):
    """2026-04-29..05-03 灌水那批有多少行：规则和发信共用 scripts/lib/subscriber-flood.json（那几天 + 六个博客订阅框）。"""
    with open(os.path.join(REPO_ROOT, "scripts", "lib", "subscriber-flood.json"), encoding="utf-8") as f:
        flood = json.load(f)
    end = (datetime.fromisoformat(flood["to"]) + timedelta(days=1)).date()
    r = get("subscribers", params={"select": "id", "limit": 0, "source": f"in.({','.join(flood['sources'])})",
                                   "and": f"(subscribed_at.gte.{flood['from']}T00:00:00Z,subscribed_at.lt.{end}T00:00:00Z)"},
            headers={"Prefer": "count=exact"})
    r.raise_for_status()
    return int(r.headers.get("content-range", "*/0").split("/")[-1])


def subscribers(get):
    since = (datetime.now(CST) - timedelta(days=29)).replace(hour=0, minute=0, second=0, microsecond=0)
    rows, off = [], 0
    while True:
        r = get("subscribers", params={"select": "source,created_at", "created_at": f"gte.{since.isoformat()}", "order": "created_at.asc",
                                       "offset": off, "limit": 1000})
        r.raise_for_status()
        batch = r.json(); rows += batch; off += len(batch)
        if len(batch) < 1000:
            break
    tot = get("subscribers", params={"select": "id", "limit": 0}, headers={"Prefer": "count=exact"})
    tot.raise_for_status()
    total = int(tot.headers.get("content-range", "*/0").split("/")[-1])
    by_day, by_src7 = Counter(), Counter()
    cut7 = today_cst() - timedelta(days=7)
    for r in rows:
        d = datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).astimezone(CST).date()
        by_day[str(d)] += 1
        if cut7 <= d < today_cst():
            by_src7[r.get("source") or "website"] += 1
    try:
        flood = flood_count(get)
    except Exception:  # noqa: BLE001 — 查不到就照全表行数报，不挡整段
        flood = None
    return {"total": total, "flood": flood, "by_day": dict(by_day), "by_source7": by_src7.most_common(), "unsub": unsubscribes(get, since)}


def unsubscribes(get, since):
    """退订（2026-11-06 起）：累计退订数 + 近 29 天每天的退订数。还没跑 supabase/add-unsubscribed-at.sql（没有这一列）时返回 None。"""
    try:
        r = get("subscribers", params={"select": "unsubscribed_at", "unsubscribed_at": f"gte.{since.isoformat()}", "limit": 1000})
        r.raise_for_status()
        tot = get("subscribers", params={"select": "id", "unsubscribed_at": "not.is.null", "limit": 0}, headers={"Prefer": "count=exact"})
        tot.raise_for_status()
    except requests.RequestException:
        return None
    by_day = Counter(str(datetime.fromisoformat(x["unsubscribed_at"].replace("Z", "+00:00")).astimezone(CST).date()) for x in r.json())
    return {"total": int(tot.headers.get("content-range", "*/0").split("/")[-1]), "by_day": dict(by_day)}


def heard_from(get):
    """「从哪知道这里」（2026-11-26 起，订阅框上选填的一项）：近 7 天新订阅按 heard_from 计数，窗口和 by_source7 一样（昨天往前 7 天）。
    只取 heard_from 和时间。subscribers 还没跑 supabase/add-heard-from.sql（没有这一列）时返回 {"column": False}，日报写「未接入」。"""
    start = datetime.combine(today_cst() - timedelta(days=7), datetime.min.time(), CST)
    rows, off = [], 0
    while True:
        r = get("subscribers", params={"select": "heard_from,created_at", "created_at": f"gte.{start.isoformat()}", "order": "created_at.asc",
                                       "offset": off, "limit": 1000})
        if r.status_code == 400 and "heard_from" in r.text:  # PostgREST 42703：column subscribers.heard_from does not exist
            return {"column": False}
        if not r.ok:  # 报错里带 Supabase 网址和查询参数，日报会进 Actions 运行摘要（公开仓库），只留状态码
            raise RuntimeError(f"Supabase HTTP {r.status_code}")
        batch = r.json(); rows += batch; off += len(batch)
        if len(batch) < 1000:
            break
    c = Counter(x.get("heard_from") or "" for x in rows
                if datetime.fromisoformat(x["created_at"].replace("Z", "+00:00")).astimezone(CST).date() < today_cst())
    return {"column": True, "total": sum(c.values()), "counts": c.most_common()}


# 只数访客自己在输入框里填域名发起的体检（接口记的 source）。打开别人的报告链接（ai-clinic-share-link）、
# 加竞品对比（ai-clinic-pk）、标杆同步和巡检都会写体检记录，但那不是「有人来查自己的站」：
# 11-29 一天就有约 100 条 share-link 记录，是 Top 100 榜单页的报告链接被逐个打开。
CLINIC_VISITOR_SOURCES = {"ai-clinic-page", "ai-clinic-game", "webmcp-imperative"}
# 自己的站，不算线索
CLINIC_OWN_DOMAINS = {"jasonzhu.ai", "www.jasonzhu.ai", "agentskillshub.top", "www.agentskillshub.top"}


def clinic(get):
    """AI 网站急诊室近 7 天的体检和留邮箱（2026-12-05 起有邮箱门禁：留邮箱解锁完整报告）。

    这份数据会进公开仓库的 Actions 摘要和 artifact，所以**不取邮箱**：体检记录只取域名、分数（本来就在站内公开目录里，
    申请隐藏的不取），留邮箱的只取 7 天合计和分级（不按天拆：哪天只有一个站来扫，按天的数会把那个站和留邮箱的人对上）。
    邮箱在给 Jason 的即时线索邮件和 Supabase ai_readiness_monitors 里。"""
    today = today_cst()
    start = datetime.combine(today - timedelta(days=7), datetime.min.time(), CST)
    end = datetime.combine(today, datetime.min.time(), CST)
    y = today - timedelta(days=1)

    def fetch_all(table, params):
        """分页取全：Supabase 一次最多返回 1000 行，只发一次会悄悄截断"""
        out, off = [], 0
        while True:
            r = get(table, params=params + [("offset", off), ("limit", 1000)])
            r.raise_for_status()
            batch = r.json(); out += batch; off += len(batch)
            if len(batch) < 1000:
                return out

    # 只取访客自己发起的体检（source 在查询里就筛掉，不然分享链接、标杆同步的记录会占满分页）
    scans = fetch_all("ai_readiness_scans", [
        ("select", "domain,score,grade,failed_checks,source,created_at"),
        ("source", f"in.({','.join(sorted(CLINIC_VISITOR_SOURCES))})"),
        ("created_at", f"gte.{start.isoformat()}"), ("created_at", f"lt.{end.isoformat()}"),
        ("or", "(is_hidden.is.null,is_hidden.eq.false)"), ("order", "created_at.asc")])
    scans7, domains7, yrows = 0, set(), {}
    for row in scans:
        if row["domain"] in CLINIC_OWN_DOMAINS:
            continue
        d = datetime.fromisoformat(row["created_at"].replace("Z", "+00:00")).astimezone(CST).date()
        scans7 += 1
        domains7.add(row["domain"])
        if d == y:
            cur = yrows.setdefault(row["domain"], {"domain": row["domain"], "scans": 0})
            failed = row.get("failed_checks") or []
            # 同一个域名昨天扫了几次，分数取最后一次
            cur.update(score=row["score"], grade=row["grade"], failed=len(failed), scans=cur["scans"] + 1,
                       priced="commercial_legibility.pricing" not in failed)

    # 近 7 天留邮箱的（按 updated_at：同一个人重复留只算最近一次）。没跑 supabase/add-clinic-lead-columns.sql（没有 lead_tier 列）时只有总数
    window = [("updated_at", f"gte.{start.isoformat()}"), ("updated_at", f"lt.{end.isoformat()}")]
    try:
        leads = fetch_all("ai_readiness_monitors", [("select", "domain,lead_tier")] + window)
        tiered = True
    except requests.HTTPError as e:
        if not (e.response is not None and e.response.status_code == 400 and "lead_tier" in e.response.text):  # PostgREST 42703：列还没加
            raise
        leads = fetch_all("ai_readiness_monitors", [("select", "domain")] + window)
        tiered = False
    leads = [x for x in leads if x["domain"] not in CLINIC_OWN_DOMAINS]   # 自己测的不算
    return {"date": str(y), "scans_y": sum(v["scans"] for v in yrows.values()), "domains_y": sorted(yrows.values(), key=lambda v: (v["score"], v["domain"])),
            "scans_7d": scans7, "domains_7d": len(domains7),
            "leads_7d": {"total": len(leads),
                         "tiers": Counter(x.get("lead_tier") or "unknown" for x in leads).most_common() if tiered else None,
                         # 留邮箱率的分子：这 7 天访客自己扫过、又有人留了邮箱的域名数（分母是访客扫过的域名数，口径一致）
                         "scanned_domains": len({x["domain"] for x in leads} & domains7)}}


def orders_heard_from():
    """虎皮椒付费订单的「从哪知道这里」（下单时记在 KV 订单 xhpay_order:<单号> 的 heardFrom，2026-11-26 起）：
    近 7 天（按下单时间，窗口同上）付了钱的订单按来源计数。没付款的订单 24 小时就过期，付过的留 30 天，所以只数 paid / completed。
    KV 没配返回 None。SCAN 最多翻 50 页（每页 1000 个 key），翻不完就报错，不给半截数。"""
    url, tok = secret("KV_REST_API_URL"), secret("KV_REST_API_TOKEN")
    if not url or not tok:
        return None

    def cmd(*args):
        r = requests.post(url.rstrip("/"), headers={"Authorization": f"Bearer {tok}"}, json=list(args), timeout=15)
        if not r.ok:  # 不带网址：KV 主机名别进公开的运行摘要
            raise RuntimeError(f"KV {args[0]} HTTP {r.status_code}")
        return r.json().get("result")

    keys, cursor = [], "0"
    for _ in range(50):
        cursor, batch = cmd("SCAN", cursor, "MATCH", "xhpay_order:*", "COUNT", "1000")
        keys += batch
        if str(cursor) == "0":
            break
    else:
        raise RuntimeError("KV SCAN 翻了 50 页还没翻完")
    start, c = today_cst() - timedelta(days=7), Counter()
    for i in range(0, len(keys), 100):
        for raw in cmd("MGET", *keys[i:i + 100]) or []:
            try:
                o = json.loads(raw) if raw else None
            except ValueError:
                continue
            if not o or o.get("status") not in ("paid", "completed") or not o.get("createdAt"):
                continue
            if start <= datetime.fromisoformat(o["createdAt"].replace("Z", "+00:00")).astimezone(CST).date() < today_cst():
                c[o.get("heardFrom") or ""] += 1
    return {"total": sum(c.values()), "counts": c.most_common()}


def page_views(get):
    r = get("page_views", params={"select": "slug,count,updated_at", "limit": 5000})
    r.raise_for_status()
    now = {x["slug"]: x["count"] for x in r.json()}
    snap = os.path.join(STATE, "page_views.json")
    prev = json.load(open(snap)) if os.path.exists(snap) else None
    os.makedirs(STATE, exist_ok=True)
    json.dump({"taken_at": datetime.now(CST).isoformat(timespec="minutes"), "counts": now}, open(snap, "w"))
    titles = {}
    pj = os.path.join(REPO_ROOT, "src/generated/posts.json")
    if os.path.exists(pj):
        titles = {p["slug"]: p.get("title", "") for p in json.load(open(pj))}
    out = {"total": sum(now.values()), "top_all": sorted(({"slug": k, "title": titles.get(k, ""), "count": v} for k, v in now.items()), key=lambda x: -x["count"])[:10]}
    if prev:
        delta = [{"slug": k, "title": titles.get(k, ""), "delta": v - prev["counts"].get(k, 0), "count": v} for k, v in now.items()]
        out.update(prev_taken_at=prev["taken_at"], delta_total=sum(d["delta"] for d in delta),
                   top_delta=sorted((d for d in delta if d["delta"] > 0), key=lambda x: -x["delta"])[:10])
    return out


def kv_pending(get):
    """KV 是订阅的镜像（每次订阅都双写），队列有东西不代表丢了；只报「KV 有、Supabase 没有」的条数。"""
    url, tok = secret("KV_REST_API_URL"), secret("KV_REST_API_TOKEN")
    if not url or not tok:
        return None
    r = requests.get(f"{url}/lrange/pending_subscribers/0/-1", headers={"Authorization": f"Bearer {tok}"}, timeout=30)
    r.raise_for_status()
    emails = sorted({json.loads(x)["email"].lower() for x in r.json().get("result") or []})
    present = 0
    for i in range(0, len(emails), 20):
        chunk = ",".join(f'"{e}"' for e in emails[i:i + 20])
        q = get("subscribers", params={"select": "id", "email": f"in.({chunk})"})
        q.raise_for_status()
        present += len(q.json())
    # 退订兜底（2026-11-06 起）：/api/unsubscribe 写 Supabase 失败时记在这个 hash 里，有积压就要跑 reconcile-leads.mjs
    u = requests.get(f"{url}/hlen/pending_unsubscribes", headers={"Authorization": f"Bearer {tok}"}, timeout=30)
    u.raise_for_status()
    return {"queued": len(emails), "missing": len(emails) - present, "unsub_queued": int(u.json().get("result") or 0)}


def kv_get(key):
    """Upstash REST 读一个 key（没有返回 None）。网络错误 / 5xx / 429 再试两次，和 scripts/lib/digest-email-ledger.mjs 一样。"""
    url, tok = secret("KV_REST_API_URL"), secret("KV_REST_API_TOKEN")
    for attempt in (1, 2, 3):
        try:
            r = requests.get(f"{url.rstrip('/')}/get/{key}", headers={"Authorization": f"Bearer {tok}"}, timeout=15)
            if r.status_code < 500 and r.status_code != 429:
                r.raise_for_status()
                return r.json().get("result")
            problem = f"HTTP {r.status_code}"
        except (requests.ConnectionError, requests.Timeout) as e:
            problem = e
        if attempt == 3:
            raise RuntimeError(f"KV GET {key}：{problem}")
        time.sleep(2 * attempt)


def digest_email(date):
    """某天那期快讯邮件发到哪了：KV digest-email:<北京日期>，scripts/lib/digest-email-ledger.mjs 写的发信账本（2026-11-06 起）。
    daily-news 最后一档没发完会给 ALERT_EMAIL 告警，但那档被 GitHub 丢掉、或 runner 中途没了，就没人告警，日报这里兜底。
    只读；pending 里的订阅者 id 只留人数（out/ 会传到 Actions artifact）。读不到不抛错，记 status=unknown，日报照样告警：读不到 = 没法确认发没发。"""
    url = secret("KV_REST_API_URL")
    if not url or not secret("KV_REST_API_TOKEN"):
        return {"status": "unknown", "read_error": "没配 KV_REST_API_URL / KV_REST_API_TOKEN"}
    # 日报全文也写进 Actions 运行摘要（公开仓库谁都看得到）：报错里的 KV 主机名、邮箱地址抹掉，换行压成一行
    host = re.sub(r"^\w+://|[/:].*$", "", url)

    def clean(s, n):
        s = str(s).replace(host, "kv-host") if host else str(s)
        return re.sub(r"\s+", " ", re.sub(r"[\w.+-]+@[\w-]+(\.[\w-]+)+", "***@***", s))[:n]

    try:
        raw = kv_get(f"digest-email:{date}")
        if raw is None:
            return {"status": "none"}
        rec = json.loads(raw)
        pending = rec.get("pending") or []
        return {"status": rec.get("status"), "total": rec.get("total"), "sent": rec.get("sent"), "dropped": rec.get("dropped") or 0,
                "pending_batches": len(pending), "pending_people": sum(len(b.get("ids") or []) for b in pending),
                "attempts": rec.get("attempts"), "run": rec.get("run"), "started_at": rec.get("startedAt"),
                "manual_fix": rec.get("manualFix"), "error": clean(rec["error"], 300) if rec.get("error") else None}
    except Exception as e:  # noqa: BLE001 — KV 不通、不是 JSON：都算读不到
        return {"status": "unknown", "read_error": clean(redact(f"{type(e).__name__}: {e}"), 200)}


def news():
    files = sorted(glob.glob(os.path.join(REPO_ROOT, "src/content/news/*.md")))
    latest = os.path.basename(files[-1])[:-3] if files else None
    today = today_cst()
    items = 0
    if latest == str(today):
        txt = open(files[-1]).read()
        body = txt.split("### 💰")[0]
        items = len(re.findall(r"^### ", body, re.M))
    # 邮件看昨天那期：快讯和日报的 cron 都常被 GitHub 推迟好几个小时（11-06 快讯 9:44–11:26 才跑；日报排在 8:20，实际 14:58 才跑），
    # 日报跑的时候今天这期不一定发完，昨天的已经定了
    yday = str(today - timedelta(days=1))
    return {"today": str(today), "latest": latest, "published_today": latest == str(today), "items_today": items,
            "yesterday": {"date": yday, "published": os.path.exists(os.path.join(REPO_ROOT, f"src/content/news/{yday}.md")),
                          "email": digest_email(yday)}}


def prompt_library():
    cases = json.load(open(os.path.join(REPO_ROOT, "src/content/opus-prompts/cases.json")))["cases"]
    st = json.load(open(os.path.join(REPO_ROOT, "scripts/opus-prompts/data/state.json")))
    models = Counter(m for c in cases for m in c.get("models", []))
    # 作品数和上次日报比：手动补跑不写 state.json，用快照差值才算得准
    snap = os.path.join(STATE, "prompt_library.json")
    prev = json.load(open(snap)) if os.path.exists(snap) else None
    os.makedirs(STATE, exist_ok=True)
    json.dump({"works": len(cases), "models": dict(models)}, open(snap, "w"))
    return {"works": len(cases), "with_prompt": sum(1 for c in cases if c.get("prompt")), "models": dict(models),
            "delta": None if prev is None else len(cases) - prev["works"],
            "window_end": st.get("windowEnd"), "last_run_at": st.get("lastRunAt"), "last_run": st.get("lastRun")}


def gh(path):
    tok = secret("GITHUB_TOKEN") or secret("GH_TOKEN")
    r = requests.get(f"https://api.github.com/{path}", headers={"Accept": "application/vnd.github+json", **({"Authorization": f"Bearer {tok}"} if tok else {})}, timeout=30)
    r.raise_for_status()
    return r.json()


def workflows():
    repo = os.environ.get("GITHUB_REPOSITORY", "zhuyansen/jasonzhu.ai")
    out = []
    for f, label in WORKFLOWS.items():
        try:
            runs = gh(f"repos/{repo}/actions/workflows/{f}/runs?per_page=5").get("workflow_runs", [])
        except requests.HTTPError as e:
            out.append({"file": f, "label": label, "error": str(e)[:120]}); continue
        done = [r for r in runs if r["status"] == "completed" and r.get("conclusion") != "cancelled"]
        last = done[0] if done else None
        out.append({"file": f, "label": label, "conclusion": last and last["conclusion"], "at": last and last["created_at"],
                    "url": last and last["html_url"], "recent_failures": sum(1 for r in done if r["conclusion"] == "failure")})
    return out


def monthly_indices():
    """GEO 月榜每月最后一天自动跑（2027-01 起，ai-visibility-monthly.yml）。记下三张榜线上各是哪一期，
    digest 在月初 3 天里看上个月那期发了没有：GitHub 把月底那两次定时整次丢掉时，月榜工作流自己不会告警。"""
    import sys
    sys.path.insert(0, os.path.join(REPO_ROOT, "ops", "geo"))
    import monthly_plan
    return {"start": monthly_plan.START, "published": {b: monthly_plan.published_period(b) for b in monthly_plan.BOARDS}}


def cron_triggers():
    repo = os.environ.get("GITHUB_REPOSITORY", "zhuyansen/jasonzhu.ai")
    now = datetime.now(CST)
    slots, expires = [], []
    for label, job, wf, h, m in CRON_SLOTS:
        slot = now.replace(hour=h, minute=m, second=0, microsecond=0)
        if slot > now - timedelta(minutes=5):      # 今天这个点还没到（日报查自己时也是这样）：看昨天的
            slot -= timedelta(days=1)
        try:
            raw = kv_get(f"cron:dispatch:{job}")
            rec = json.loads(raw) if raw else None
        except Exception:  # noqa: BLE001 — KV 读不到，只是少了原因，运行记录照样查
            rec = None
        if rec and rec.get("tokenExpires"):
            expires.append(str(rec["tokenExpires"])[:10])
        if slot < CRON_SINCE:
            continue
        slot_utc = slot.astimezone(timezone.utc)
        since = (slot_utc - timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
        runs = gh(f"repos/{repo}/actions/workflows/{wf}/runs?per_page=30&created=%3E%3D{since}").get("workflow_runs", [])
        first = min(runs, key=lambda r: r["created_at"]) if runs else None
        late = round((datetime.fromisoformat(first["created_at"].replace("Z", "+00:00")) - slot).total_seconds() / 60) if first else None
        slots.append({"label": label, "slot": slot.strftime("%m-%d %H:%M"), "slot_utc": since, "event": first and first["event"],
                      "late_min": late, "url": first and first["html_url"],
                      "ok": bool(first) and first["event"] == "workflow_dispatch" and late <= CRON_LATE_MIN,
                      "dispatch": rec and {k: rec.get(k) for k in ("at", "ok", "status", "error")}})
    return {"slots": slots, "token_expires": min(expires) if expires else None}


def awesome():
    repo = gh(f"repos/{AWESOME}")
    runs = gh(f"repos/{AWESOME}/actions/runs?per_page=3").get("workflow_runs", [])
    last = next((r for r in runs if r["status"] == "completed"), None)
    repos = []
    for rname in AWESOME_REPOS:
        try:
            rruns = gh(f"repos/{rname}/actions/runs?per_page=3").get("workflow_runs", [])
            rlast = next((r for r in rruns if r["status"] == "completed"), None)
            repos.append({"repo": rname.split("/")[-1], "conclusion": rlast and rlast["conclusion"], "at": rlast and rlast["created_at"]})
        except Exception as e:  # noqa: BLE001
            repos.append({"repo": rname.split("/")[-1], "error": str(e)[:120]})
    # star 数和上次日报比：快照放在 state/（和提示词库作品数一样）；哪个仓库这次没查到，快照里留它上次的数
    snap = os.path.join(STATE, "awesome_stars.json")
    prev = json.load(open(snap)) if os.path.exists(snap) else {}
    now = dict(prev)
    starred = []
    for rname in STAR_REPOS:
        name = rname.split("/")[-1]
        try:
            info = repo if rname == AWESOME else gh(f"repos/{rname}")
            stars = info["stargazers_count"]
            starred.append({"repo": name, "stars": stars, "forks": info["forks_count"],
                            "delta": stars - prev[name] if name in prev else None})
            now[name] = stars
        except Exception as e:  # noqa: BLE001
            starred.append({"repo": name, "error": str(e)[:120]})
    os.makedirs(STATE, exist_ok=True)
    json.dump(now, open(snap, "w"))
    return {"stars": repo["stargazers_count"], "forks": repo["forks_count"], "pushed_at": repo["pushed_at"],
            "sync": last and {"conclusion": last["conclusion"], "at": last["created_at"]}, "repos": repos, "starred": starred}


def sitemap():
    blog = [p for p in glob.glob(os.path.join(REPO_ROOT, "src/content/blog/*.md")) if not p.endswith(".en.md")]
    # 快讯只有 Jason 点评过的期数进 sitemap（frontmatter 有 humanComment）
    newsn = sum(1 for f in glob.glob(os.path.join(REPO_ROOT, "src/content/news/*.md"))
                if re.search(r"^humanComment:\s*\S", open(f, encoding="utf-8").read(), re.M))
    expected = len(blog) + newsn + 14          # 和 scripts/check-sitemap.mjs 同一个下限
    r = requests.get("https://jasonzhu.ai/sitemap.xml", timeout=60)
    actual = len(re.findall(r"<loc>", r.text)) if r.ok else 0
    return {"status": r.status_code, "urls": actual, "expected_min": expected, "ok": r.ok and actual >= expected}


def main():
    out = {"ok": True, "errors": {}}
    get = supa()
    for key, fn in (("subscribers", lambda: subscribers(get) if get else None), ("heard_from", lambda: heard_from(get) if get else None),
                    ("orders_heard_from", orders_heard_from), ("clinic", lambda: clinic(get) if get else None),
                    ("page_views", lambda: page_views(get) if get else None),
                    ("kv_pending", lambda: kv_pending(get) if get else None), ("news", news), ("prompt_library", prompt_library),
                    ("workflows", workflows), ("monthly_indices", monthly_indices), ("cron_triggers", cron_triggers), ("awesome", awesome), ("sitemap", sitemap)):
        try:
            out[key] = fn()
        except Exception as e:  # noqa: BLE001 — 单项失败只标这一项
            out[key] = None
            out["errors"][key] = f"{type(e).__name__}: {str(e)[:160]}"
    out["supabase_key"] = "service" if secret("SUPABASE_SERVICE_KEY") else ("anon" if get else None)
    save("site", out)


if __name__ == "__main__":
    run("site", main)
