"""DataForSEO 的排队接口（standard queue）代替实时接口（live）：面板、子查询、中文检查、消歧题共用。

同一个任务、同一套参数，只是先交任务（task_post），过一会儿再取结果（task_get）。2026-12-10 实测（账户自己的
price 表，余额前后核对）：ChatGPT、Gemini App 抓界面 $0.004 → $0.0012；Google AI Mode、Google 搜索前 20 条也是
每个任务 $0.0012；取结果不收钱。一个任务 15 秒到 2 分钟出结果。Perplexity、Claude、Gemini 接口（llm_responses）
没有排队接口（task_post 回「Invalid Path」），照旧走实时。

backlink-guard 的 asked / ranks 一行不改：QueueRest 顶替 aisa.rest，run(fn) 分几轮调 fn。
  · 一轮里碰到还没结果的任务，先给一个空结果，这一轮的返回值作废；新任务攒够 100 个就交一次，轮末把剩下的交掉，
    等它们出结果，再跑下一轮。哪一轮里每个调用都拿到了真结果，就用那一轮的返回值。
  · 同一个请求出现几次（每题问 3 遍），就是几个任务，按出现的先后一一对应；下一轮同样按先后取回。
  · 走实时的调用只在第一次出现时真调，后面几轮用存下的结果，不会重复花钱。
  · 出错的任务照实时接口的样子抛错（asked 记成接口报错，ranks 自己会再问一次 = 再交一个任务）。
  · 预算在这里管：交任务、调实时之前按估价扣，超了就当预算用完（OverBudget），和 backlink-guard 自己的 cap 一样。
    所以走排队时，给 backlink-guard 的 max_usd 要放宽（UNCAPPED），不然最后一轮它会按估价拒掉已经付过钱的结果。

不想走排队（比如排队接口出问题）：设 DATAFORSEO_LIVE=1，一切照旧走实时。
"""
from __future__ import annotations

import copy
import json
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

BASE = "https://api.dataforseo.com/v3/"
# 有排队接口的实时路径（前缀）；别的路径一律走实时
QUEUEABLE = ("ai_optimization/chat_gpt/llm_scraper/live/", "ai_optimization/gemini/llm_scraper/live/",
             "serp/google/ai_mode/live/", "serp/google/organic/live/", "serp/bing/organic/live/")
QUEUE_ESTIMATE = 1_200        # 微美元：上面这几种排队任务 2026-12-10 都是 $0.0012 一个（Google 搜索按前 20 条）
OPERATOR = re.compile(r"(?:^|\s)-?(?:site|inurl|intitle|intext|allinurl|allintitle|filetype|related|cache):", re.I)
OPERATOR_FACTOR = 5           # 带 site: 这类运算符的搜索 DataForSEO 收 5 倍（12-10 自检那条 site:jasonzhu.ai 扣了 $0.006）
LIVE_ESTIMATE = 10_000        # 不认识的实时调用按 $0.01 估
BATCH = 100                   # DataForSEO 一次最多收 100 个任务
POLL_S = 10                   # 一次轮询一个都没出来，歇这么久
MAX_WAIT_S = 50 * 60          # 一轮最多等 50 分钟，还没出结果的记成出错
MIN_AGE_S = 10                # 交上去不到 10 秒的先不查
CHECK_MAX = 400               # 一次轮询最多查这么多个（最早交的先查），按 id 逐个 task_get；DataForSEO 每分钟上限 2000 次调用
WORKERS = 8                   # 取结果时同时开几个连接
# 不用 tasks_ready：2026-12-10 实测它从没列出过我们交的任务（ChatGPT、Gemini、AI Mode 各一个，20 分钟内一次都没有），
# 按 id 直接 task_get 20–35 秒就拿到了。第一次试跑靠它 + 兜底逐个查，10 题等了 702 秒。
MAX_ROUNDS = 8


def queue_paths(path: str) -> tuple[str, str] | None:
    """实时路径对应的 (task_post, task_get 前缀)；没有排队接口的返回 None。
    ai_optimization/chat_gpt/llm_scraper/live/advanced → …/task_post、…/task_get/advanced/"""
    if not path.startswith(QUEUEABLE):
        return None
    base, _, variant = path.partition("/live/")
    return f"{base}/task_post", f"{base}/task_get/{variant}/"


def queue_estimate(body: dict) -> int:
    """交一个排队任务前按多少钱占预算：一般 $0.0012，带 site: 这类运算符的 5 倍。"""
    return QUEUE_ESTIMATE * (OPERATOR_FACTOR if OPERATOR.search(str(body.get("keyword") or "")) else 1)


@dataclass
class Slot:
    path: str
    body: dict
    tag: str
    state: str = "new"        # new 待交 → queued 排队中 → done / error；left_out 预算用完没交；live 走实时
    task_id: str = ""
    result: dict | None = None
    cost: int = 0             # 微美元：交任务时扣的，或实时调用花的
    error: str = ""
    posted: float = 0.0


class QueueRest:
    """顶替 backlink_guard.aisa.rest(path, body) -> (第一个结果, 微美元)。"""

    def __init__(self, b64: str, live, error_cls, over_cls, *, estimates: dict[str, int] | None = None,
                 transport=None, poll_s: float = POLL_S, max_wait_s: float = MAX_WAIT_S,
                 clock=time.monotonic, sleep=time.sleep, log=None):
        self.b64, self.live, self.error_cls, self.over_cls = b64, live, error_cls, over_cls
        self.estimates = estimates or {}
        self.http = transport or self._http
        self.poll_s, self.max_wait_s, self.clock, self.sleep = poll_s, max_wait_s, clock, sleep
        self.log = log or (lambda msg: print(msg, file=sys.stderr, flush=True))
        self._lock, self._flush_lock = threading.Lock(), threading.Lock()
        self._n = 0
        self._active = False
        self._reset(None)
        self.totals = {"queued": 0, "errors": 0, "left_out": 0, "live": 0, "rounds": 0, "waited_s": 0.0,
                       "queue_usd": 0.0, "live_usd": 0.0}

    # ── 给 backlink-guard 调的 ──

    def __call__(self, path: str, body: dict) -> tuple[dict, int]:
        if not self._active:            # 不在 run() 里（有人直接调了 backlink-guard）：照旧走实时，不给空结果
            return self.live(path, body)
        key = (path, json.dumps(body, sort_keys=True, ensure_ascii=False))
        flush = False
        with self._lock:
            k = self._seen.get(key, 0)
            self._seen[key] = k + 1
            slots = self._slots.setdefault(key, [])
            fresh = k >= len(slots)
            if fresh:
                self._n += 1
                slot = Slot(path, body, tag=f"jzq{self._n}")
                slots.append(slot)
                if queue_paths(path):
                    self._new.append(slot)
                    flush = len(self._new) >= BATCH
                else:
                    slot.state = "live"
            else:
                slot = slots[k]
        if fresh and slot.state == "live":
            self._call_live(slot)
        if flush:                       # 攒够一批先交：实时那几家还在问的时候，排队的已经在跑了
            self.flush()
        return self._serve(slot)

    # ── 给调用方用的 ──

    def run(self, fn, cap_usd: float | None = None):
        """分几轮调 fn()，返回每个调用都拿到真结果的那一轮的返回值。cap_usd：这次最多花多少（交任务和实时调用一起算）。"""
        self._reset(cap_usd)
        self._active = True
        try:
            for _ in range(MAX_ROUNDS):
                with self._lock:
                    self._seen, self._placeholders = {}, 0
                out = fn()
                self.flush()
                self.totals["rounds"] += 1
                if not self._placeholders:
                    return out
                self.wait()
            raise RuntimeError(f"排队跑了 {MAX_ROUNDS} 轮还没收齐")
        finally:
            self._active = False

    def report(self) -> str:
        t = self.totals
        return (f"排队任务 {t['queued']} 个（${t['queue_usd']:.4f}），实时调用 {t['live']} 次（${t['live_usd']:.4f}），"
                f"出错 {t['errors']} 个，预算用完没交 {t['left_out']} 个，跑了 {t['rounds']} 轮，等结果 {t['waited_s']:.0f} 秒")

    # ── 内部 ──

    def _reset(self, cap_usd: float | None) -> None:
        with self._lock:
            self._slots: dict[tuple[str, str], list[Slot]] = {}
            self._seen: dict[tuple[str, str], int] = {}
            self._new: list[Slot] = []
            self._placeholders = 0
            self.cap = None if cap_usd is None else round(cap_usd * 1_000_000)
            self.spent = 0              # 这次 run 实际扣的钱（含出错的任务）
            self._held = 0              # 正在跑的实时调用按估价占着的
            self.left_out: list[str] = []

    def _all(self) -> list[Slot]:
        with self._lock:
            return [s for slots in self._slots.values() for s in slots]

    def _serve(self, slot: Slot) -> tuple[dict, int]:
        if slot.state == "done":
            return copy.deepcopy(slot.result or {}), slot.cost
        if slot.state == "error":
            raise self.error_cls(slot.error)
        if slot.state == "left_out":
            raise self.over_cls(slot.error)
        with self._lock:
            self._placeholders += 1
        return {}, 0                    # 还没结果：这一轮作废，空结果只是让它跑完

    def _label(self, slot: Slot) -> str:
        what = slot.body.get("keyword") or slot.body.get("user_prompt") or ""
        return f"{slot.path.split('/live')[0]} “{str(what)[:80]}”"

    def _call_live(self, slot: Slot) -> None:
        est = self.estimates.get(slot.path, LIVE_ESTIMATE)
        with self._lock:
            if self.cap is not None and self.spent + self._held + est > self.cap:
                slot.state, slot.error = "left_out", self._label(slot)
                self.left_out.append(slot.error)
                self.totals["left_out"] += 1
                return
            self._held += est
        cost = 0
        try:
            result, cost = self.live(slot.path, slot.body)
        except self.error_cls as exc:
            slot.state, slot.error = "error", str(exc)
        else:
            slot.state, slot.result, slot.cost = "done", result, cost
        finally:
            with self._lock:
                self._held -= est
                self.spent += cost
                self.totals["live"] += 1
                self.totals["live_usd"] += cost / 1e6
                self.totals["errors"] += slot.state == "error"

    def flush(self) -> None:
        """把攒着的新任务交掉，每次最多 100 个。"""
        with self._flush_lock:
            with self._lock:
                todo, self._new = self._new, []
                send, planned = [], 0
                for slot in todo:
                    est = queue_estimate(slot.body)
                    if self.cap is not None and self.spent + self._held + planned + est > self.cap:
                        slot.state, slot.error = "left_out", self._label(slot)
                        self.left_out.append(slot.error)
                        self.totals["left_out"] += 1
                    else:
                        send.append(slot)
                        planned += est
            by_post: dict[str, list[Slot]] = {}
            for slot in send:
                by_post.setdefault(queue_paths(slot.path)[0], []).append(slot)
            for post, slots in by_post.items():
                for i in range(0, len(slots), BATCH):
                    self._post(post, slots[i:i + BATCH])

    def _post(self, post: str, slots: list[Slot]) -> None:
        payload = [s.body | {"tag": s.tag} for s in slots]
        reply, why = None, ""
        for attempt in range(2):                # 整批交失败（网络、5xx）等 10 秒再交一次
            try:
                reply = self.http("POST", post, payload)
                break
            except Exception as exc:  # noqa: BLE001  网络错误、HTTP 错误都算
                why = f"{type(exc).__name__}: {exc}"[:160]
                if attempt == 0:
                    self.sleep(10)
        by_tag = {s.tag: s for s in slots}
        now = self.clock()
        if reply is None or reply.get("status_code") != 20000:
            why = why or str((reply or {}).get("status_message") or "提交失败")[:160]
            for s in slots:
                s.state, s.error = "error", f"排队提交失败：{why}"
            with self._lock:
                self.totals["errors"] += len(slots)
            return
        for task in reply.get("tasks") or []:
            slot = by_tag.pop(((task.get("data") or {}).get("tag")) or "", None)
            if slot is None:
                continue
            cost = int(round(float(task.get("cost") or 0) * 1e6))
            if task.get("status_code") == 20100 and task.get("id"):
                slot.state, slot.task_id, slot.cost, slot.posted = "queued", task["id"], cost, now
            else:
                slot.state, slot.error = "error", str(task.get("status_message") or "提交失败")[:160]
            with self._lock:
                self.spent += cost
                self.totals["queue_usd"] += cost / 1e6
                self.totals["queued"] += slot.state == "queued"
                self.totals["errors"] += slot.state == "error"
        for s in by_tag.values():               # 回执里没有的
            s.state, s.error = "error", "提交后没有回执"
            with self._lock:
                self.totals["errors"] += 1

    def wait(self) -> None:
        """等排队中的任务都出结果（或等到 MAX_WAIT_S，剩下的记成出错）。按 id 逐个取，最早交的先取。"""
        start = self.clock()
        while True:
            pending = sorted((s for s in self._all() if s.state == "queued"), key=lambda s: s.posted)
            if not pending:
                break
            if self.clock() - start > self.max_wait_s:
                for s in pending:
                    s.state, s.error = "error", f"排队 {self.max_wait_s / 60:.0f} 分钟还没出结果"
                with self._lock:
                    self.totals["errors"] += len(pending)
                self.log(f"排队：{len(pending)} 个任务等了 {self.max_wait_s / 60:.0f} 分钟还没出结果，记成出错")
                break
            now = self.clock()
            check = [s for s in pending if now - s.posted >= MIN_AGE_S][:CHECK_MAX]
            if check:
                with ThreadPoolExecutor(WORKERS) as pool:
                    list(pool.map(self._fetch, check))
            if all(s.state == "queued" for s in pending):      # 这次一个都没出来才歇一会儿
                self.sleep(self.poll_s)
        self.totals["waited_s"] += self.clock() - start

    def _fetch(self, slot: Slot) -> None:
        try:
            reply = self.http("GET", queue_paths(slot.path)[1] + slot.task_id, None)
        except Exception:  # noqa: BLE001  下次再取
            return
        task = (reply.get("tasks") or [{}])[0]
        code = task.get("status_code") or 0
        if code == 20000:
            slot.result, slot.state = (task.get("result") or [{}])[0] or {}, "done"
        elif 40600 <= code < 40700:             # Task Handed / In Queue：还在排
            return
        else:
            slot.state = "error"
            slot.error = str(task.get("status_message") or reply.get("status_message") or "取结果失败")[:160]
            with self._lock:
                self.totals["errors"] += 1

    def _http(self, method: str, path: str, body) -> dict:
        req = urllib.request.Request(BASE + path, method=method,
                                     data=None if body is None else json.dumps(body).encode("utf-8"),
                                     headers={"Content-Type": "application/json", "Authorization": f"Basic {self.b64}",
                                              "User-Agent": "jasonzhu-geo-panel/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=120) as res:
                return json.load(res)
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"HTTP {exc.code}: {' '.join(exc.read().decode('utf-8', 'replace').split())[:160]}") from exc


# ───────────── 自测：不连网，假的 DataForSEO ─────────────

class _FakeDfs:
    """task_post 收任务；每个任务被 task_get 问到第 3 次才出结果；关键词以 fail 开头的第一个任务出错；perplexity 走实时。"""

    def __init__(self):
        self.tasks: dict[str, dict] = {}
        self.failed: set[str] = set()
        self.posts = 0
        self.gets = 0
        self.live_calls = 0
        self.n = 0

    def transport(self, method: str, path: str, body):
        if path.endswith("/task_post"):
            self.posts += 1
            assert len(body) <= BATCH
            out = []
            for b in body:
                self.n += 1
                tid = f"t{self.n}"
                self.tasks[tid] = {"body": b, "polls": 0}
                out.append({"id": tid, "status_code": 20100, "status_message": "Task Created.", "cost": 0.0012,
                            "data": {"tag": b["tag"], "keyword": b.get("keyword")}})
            return {"status_code": 20000, "tasks": out}
        assert "/task_get/" in path, path
        self.gets += 1
        t = self.tasks[path.rsplit("/", 1)[1]]
        t["polls"] += 1
        if t["polls"] <= 2:
            return {"status_code": 20000, "tasks": [{"status_code": 40602, "status_message": "Task In Queue."}]}
        kw = t["body"].get("keyword", "")
        if kw.startswith("fail") and kw not in self.failed:        # 同一个词只错第一次，重问那次能出来
            self.failed.add(kw)
            return {"status_code": 20000, "tasks": [{"status_code": 50000, "status_message": "Internal Error."}]}
        return {"status_code": 20000, "tasks": [{"status_code": 20000,
                                                 "result": [{"keyword": kw, "markdown": f"answer {path.rsplit('/', 1)[1]}"}]}]}

    def live(self, path: str, body: dict):
        self.live_calls += 1
        return {"text": f"live {body['user_prompt']}"}, 6_000


def _ticking(step: float = 5.0):
    """假时钟：每读一次往前走 step 秒，自测不用真等。"""
    t = [0.0]

    def clock() -> float:
        t[0] += step
        return t[0]
    return clock


def selftest() -> None:
    class Err(RuntimeError):
        pass

    class Over(Exception):
        pass

    def make(fake, **kw):
        return QueueRest("x", fake.live, Err, Over, transport=fake.transport, poll_s=0, sleep=lambda s: None,
                         clock=kw.pop("clock", _ticking()), log=lambda m: None, **kw)

    assert queue_paths("ai_optimization/chat_gpt/llm_scraper/live/advanced") == (
        "ai_optimization/chat_gpt/llm_scraper/task_post", "ai_optimization/chat_gpt/llm_scraper/task_get/advanced/")
    assert queue_paths("serp/google/organic/live/regular")[1] == "serp/google/organic/task_get/regular/"
    assert queue_paths("ai_optimization/perplexity/llm_responses/live") is None
    assert queue_estimate({"keyword": "site:jasonzhu.ai"}) == 6_000 and queue_estimate({"keyword": "best mor 2026"}) == 1_200
    assert queue_estimate({"keyword": "stripe -site:stripe.com fees"}) == 6_000

    scraper, serp, llm = ("ai_optimization/chat_gpt/llm_scraper/live/advanced", "serp/google/organic/live/regular",
                          "ai_optimization/perplexity/llm_responses/live")
    fake = _FakeDfs()
    q = make(fake, estimates={llm: 8_000})

    def job():
        """像 asked：同一题问 3 遍（请求一模一样）+ 一家走实时；像 ranks：出错了再问一次；拿到答案后才知道要搜什么。"""
        got = [q(scraper, {"keyword": "q1"}) for _ in range(3)]
        got.append(q(llm, {"user_prompt": "q1"}))
        try:
            got.append(q(serp, {"keyword": "fail-once"}))
        except Err:
            got.append(("retried", q(serp, {"keyword": "fail-once"})))
        follow = [q(serp, {"keyword": "from " + r[0]["markdown"]}) for r in got[:1] if r[0].get("markdown")]
        return got, follow

    (got, follow), paid = q.run(job, cap_usd=1.0), q.spent
    assert len({r[0]["markdown"] for r in got[:3]}) == 3, "每遍是各自的任务"
    assert got[3] == ({"text": "live q1"}, 6_000) and fake.live_calls == 1, "实时只调一次"
    assert got[4][0] == "retried" and got[4][1] == ({"keyword": "fail-once", "markdown": got[4][1][0]["markdown"]}, 1_200)
    assert q.totals["errors"] == 1, "出错照实时的样子抛，重问那次是新任务"
    assert len(follow) == 1 and follow[0][0]["keyword"].startswith("from answer"), "依赖上一步结果的请求第二轮才交"
    assert paid == 6_000 + 1_200 * 6, paid                      # 3 遍 + 出错 1 + 重问 1 + 后续 1，加实时
    assert q.totals["rounds"] == 3

    fake2 = _FakeDfs()
    q2 = make(fake2)

    def many():
        out = []
        for i in range(5):
            try:
                out.append(q2(scraper, {"keyword": f"k{i}"}))
            except Over:
                out.append("left")
        return out
    res = q2.run(many, cap_usd=0.0036)                           # 只够 3 个任务
    assert res.count("left") == 2 and len(q2.left_out) == 2 and q2.spent == 3_600

    fake3 = _FakeDfs()
    q3 = make(fake3)
    q3.run(lambda: [q3(scraper, {"keyword": f"b{i}"}) for i in range(BATCH * 2 + 5)])
    assert fake3.posts == 3, fake3.posts                         # 100 + 100 + 5，一批最多 100 个
    assert fake3.gets <= 205 * 3 + CHECK_MAX, fake3.gets          # 每个任务问到出结果为止，不多问

    fake5 = _FakeDfs()
    q5 = make(fake5)
    assert q5(scraper, {"keyword": "x", "user_prompt": "outside"}) == ({"text": "live outside"}, 6_000)
    assert fake5.posts == 0 and fake5.live_calls == 1, "run() 外面照旧走实时，能排队的路径也不排"

    fake4 = _FakeDfs()
    fake4.transport = (lambda orig: lambda m, p, b: ({"status_code": 20000, "tasks": [{"status_code": 40602}]}
                                                      if "/task_get/" in p else orig(m, p, b)))(fake4.transport)
    q4 = make(fake4, clock=_ticking(30.0), max_wait_s=600)

    def stuck():
        try:
            return q4(scraper, {"keyword": "never"})
        except Err as exc:
            return str(exc)
    assert "还没出结果" in q4.run(stuck)


if __name__ == "__main__":
    selftest()
    print("dfs_queue 自测通过")
