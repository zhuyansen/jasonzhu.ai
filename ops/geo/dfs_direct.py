"""把 backlink-guard 的提问直连 DataForSEO v3，不经 AIsa（AI 推荐月榜用，2026-12-05 起）。

backlink-guard 的 asked 发出的每个请求都是 DataForSEO 的接口（ChatGPT 网页抓取、Gemini App 抓取、Google AI Mode、
Perplexity sonar……），AIsa 只是转发：https://api.aisa.one/apis/v1/dataforseo/<路径>。所以直连 DataForSEO 的同一条路径，
拿到的是同一份回答，解析、打分代码一行不用改，和 11 月那期（经 AIsa）同口径。

起因：AIsa 余额 11-30 前后见底。周面板 12-01 就改成直连了（ops/geo/panel_run.py 的 use_dataforseo_direct，这里是它的副本：
12-15、01-01 实验复测之前不动 panel_run.py），月榜的两个脚本当时没改，12-03 月榜 360 次请求、12-05 补跑 160 次请求全是 402。

用法：import backlink_guard.asked 之后调 use_dataforseo_direct()。没配 DATAFORSEO_B64 时什么都不改（还走 AIsa）。
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

BASE = "https://api.dataforseo.com/v3/"


def use_dataforseo_direct() -> bool:
    """配置了 DATAFORSEO_B64 时，把 backlink_guard.aisa.rest 换成直连 DataForSEO；换了返回 True。"""
    b64 = os.environ.get("DATAFORSEO_B64", "").strip()
    if not b64:
        return False
    try:
        from backlink_guard import aisa
    except ImportError:
        return False
    if getattr(aisa.rest, "_dfs_direct", False):
        return True

    def _dfs_rest(path: str, body: dict) -> tuple[dict, int]:
        req = urllib.request.Request(
            BASE + path,
            data=json.dumps([body]).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json", "Authorization": f"Basic {b64}", "User-Agent": aisa.UA},
        )
        try:
            with urllib.request.urlopen(req, timeout=aisa.TIMEOUT) as res:
                reply = json.load(res)
        except urllib.error.HTTPError as exc:
            detail = " ".join(exc.read().decode("utf-8", "replace").split())[:160]
            raise aisa.AisaError(f"DataForSEO HTTP {exc.code}: {detail}") from exc
        except (OSError, ValueError) as exc:
            raise aisa.AisaError(f"DataForSEO {type(exc).__name__}: {exc}") from exc
        task = (reply.get("tasks") or [{}])[0]
        if reply.get("status_code") != 20000 or task.get("status_code") != 20000:
            code = task.get("status_code") or reply.get("status_code") or 0
            msg = str(task.get("status_message") or reply.get("status_message") or "call failed")[:160]
            # DataForSEO 的状态码是 5 位（40200 = 余额不足）。写成「HTTP 402」，月榜日志的报错计数（error_summary）按它分组
            http = int(code) // 100 if isinstance(code, int) and code >= 10000 else code
            raise aisa.AisaError(f"DataForSEO HTTP {http} ({code}): {msg}")
        cost = float(reply.get("cost") or task.get("cost") or 0)
        return (task.get("result") or [{}])[0] or {}, int(round(cost * 1e6))

    _dfs_rest._dfs_direct = True
    aisa.rest = _dfs_rest
    return True
