"""模型通道体检：每天给快讯 / 提示词库用到的每条通道发一个极小的请求（max_tokens=8），哪条不通就在日报开头告警。

起因：CI 里的 apimart key 4 月起就调不了 Claude，2026-10-04 主代理一限流，备用全挂，11 个作品卡进待审——
平时没人发现，因为主代理一直在顶着。生图（gpt-image-2.5-flare）用空 prompt 探测：返回 400 = 有权限，403 = 没权限，不花钱。

X 数据：提示词库优先直连 twitterapi.io，出错自动切换 xdataapi.io（备用 #1），再回落 AIsa（scripts/opus-prompts/lib/x.mjs）。
两边查余额，任一边不到阈值就告警。11-06 twitterapi.io 余额用完，两个库停了一天，第二天下午才在日报里看到失败。
"""
import os

import requests

from common import run, save, secret

APIMART = "https://api.apimart.ai"
FLATROUTER = (os.environ.get("FLATROUTER_BASE_URL") or "https://api.apimart.ai/v1").removesuffix("/v1").rstrip("/")
IMAGE_MODEL = os.environ.get("APIMART_IMAGE_MODEL") or "gpt-image-2.5-flare"   # 和封面脚本用同一个模型
AISA_BALANCE = "https://api.aisa.one/v1/credits/balance"
GLASSER_BALANCE = "https://api.glasser.ai/v1/balance"
TWITTERAPI_INFO = "https://api.twitterapi.io/oapi/my/info"
XDATAAPI_ME = "https://api.xdataapi.io/v1/me"
MIN_USD = 1.0   # 主通道一天约 0.1 美元，低于 1 美元时还够用一周多，留出充值的时间
# DataForSEO 另算：GEO 周面板（含 12-15、01-01 的 GIGALinks 实验复测）和 AI 推荐月榜都直连它，
# 周面板一次约 $5.5（12-01 那次 657 个回答 $5.47），不到 $1 才报就晚了。低于这个数还够跑大约两次周面板
DATAFORSEO_MIN_USD = 12.0
DATAFORSEO_BALANCE = "https://api.dataforseo.com/v3/appendix/user_data"
MIN_XDATA_CREDITS = 5000   # xdataapi.io 备用通道：1 credit/条，低于 5,000 条时提前告警


def anthropic_ping(base, key, model):
    r = requests.post(f"{base}/v1/messages", timeout=60,
                      headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                      json={"model": model, "max_tokens": 8, "stream": False, "messages": [{"role": "user", "content": "hi"}]})
    return r.status_code, r.text[:160]


def openai_ping(base, key, model):
    r = requests.post(f"{base}/v1/chat/completions", timeout=60, headers={"Authorization": f"Bearer {key}"},
                      json={"model": model, "max_tokens": 8, "stream": False, "messages": [{"role": "user", "content": "hi"}]})
    return r.status_code, r.text[:160]


def aisa_balance(key):
    r = requests.get(AISA_BALANCE, timeout=30, headers={"Authorization": f"Bearer {key}"})
    micros = r.json().get("available_balance_micros_usd") if r.status_code == 200 else None
    return r.status_code, (micros / 1e6 if isinstance(micros, (int, float)) else None), r.text[:160]


def dataforseo_balance(b64):
    r = requests.get(DATAFORSEO_BALANCE, timeout=30, headers={"Authorization": f"Basic {b64}"})
    if r.status_code != 200:
        return r.status_code, None, r.text[:160]
    try:
        usd = float(((r.json().get("tasks") or [{}])[0].get("result") or [{}])[0]["money"]["balance"])
    except (KeyError, IndexError, TypeError, ValueError):
        usd = None
    return r.status_code, usd, r.text[:160]


def glasser_balance(key):
    r = requests.get(
        GLASSER_BALANCE,
        timeout=30,
        headers={
            "Authorization": f"Bearer {key}",
            "User-Agent": "JasonZhu-HealthWatch/1.0",
            "Accept": "application/json",
        },
    )
    if r.status_code != 200:
        return r.status_code, None, r.text[:160]
    d = r.json()
    raw = d.get("available_usd") if d.get("available_usd") is not None else d.get("balance_usd")
    try:
        usd = float(raw) if raw is not None else None
    except (TypeError, ValueError):
        usd = None
    return r.status_code, usd, r.text[:160]


def twitterapi_balance(key):
    r = requests.get(TWITTERAPI_INFO, timeout=30, headers={"X-API-Key": key})
    credits = r.json().get("recharge_credits") if r.status_code == 200 else None
    return r.status_code, (credits / 100000 if isinstance(credits, (int, float)) else None), r.text[:160]   # 100,000 credits = $1


def xdataapi_balance(key):
    r = requests.get(
        XDATAAPI_ME,
        timeout=30,
        headers={
            "x-api-key": key,
            "Accept": "application/json",
            "User-Agent": "JasonZhu-HealthWatch/1.0",
        },
    )
    if r.status_code != 200:
        return r.status_code, None, r.text[:160]
    bal = r.json().get("balance")
    return r.status_code, (int(bal) if isinstance(bal, (int, float)) else None), r.text[:160]


def apimart_balance(base, key):
    r = requests.get(f"{base}/v1/balance", timeout=30, headers={"Authorization": f"Bearer {key}"})
    d = r.json() if r.status_code == 200 else {}
    if r.status_code != 200 or not d.get("success"):
        return r.status_code, None, False, None, r.text[:160]
    unlim = bool(d.get("unlimited_quota"))
    rem = float(d.get("remain_balance") or 0)
    used = float(d.get("used_balance") or 0)
    return 200, (None if unlim else rem), unlim, used, r.text[:160]


def main():
    checks = []

    def add(channel, used_by, model, fn, ok_codes=(200,)):
        try:
            code, body = fn()
        except Exception as e:  # noqa: BLE001
            code, body = 0, f"{type(e).__name__}: {e}"[:160]
        checks.append({"channel": channel, "used_by": used_by, "model": model, "ok": code in ok_codes, "status": code,
                       "detail": "" if code in ok_codes else body})

    def add_balance(channel, used_by, env, fetch, min_usd=MIN_USD):
        """查余额：key 没配、请求失败、余额不到 min_usd 都算异常（min_usd=0 = 只列余额、不因为低告警）"""
        key = secret(env)
        if not key:
            checks.append({"channel": channel, "used_by": used_by, "model": "余额", "ok": False, "status": 0, "detail": f"{env} 没配或为空"})
            return
        try:
            code, usd, body = fetch(key)
        except Exception as e:  # noqa: BLE001
            code, usd, body = 0, None, f"{type(e).__name__}: {e}"[:160]
        ok = code == 200 and usd is not None and usd >= min_usd
        detail = "" if ok else (f"余额只剩 ${usd:.2f}，不到 ${min_usd:.0f}，该充值了" if code == 200 and usd is not None else body)
        checks.append({"channel": channel, "used_by": used_by, "model": f"余额 ${usd:,.2f}" if usd is not None else "余额",
                       "ok": ok, "status": code, "detail": detail})

    def add_xdata_balance(required=False):
        key = secret("XDATAAPI_IO_KEY", "xdataapi_io_key")
        if not key:
            if required:
                checks.append({
                    "channel": "xdataapi.io · X 数据（备）",
                    "used_by": "提示词库收录（twitterapi.io 异常时）",
                    "model": "余额",
                    "ok": False,
                    "status": 0,
                    "detail": "XDATAAPI_IO_KEY 没配或为空",
                })
            return
        try:
            code, bal, body = xdataapi_balance(key)
        except Exception as e:  # noqa: BLE001
            code, bal, body = 0, None, f"{type(e).__name__}: {e}"[:160]
        ok = code == 200 and bal is not None and bal >= MIN_XDATA_CREDITS
        detail = "" if ok else (
            f"余额只剩 {bal:,} credits，不到 {MIN_XDATA_CREDITS:,}，该充值了"
            if code == 200 and bal is not None else body
        )
        checks.append({
            "channel": "xdataapi.io · X 数据（备）",
            "used_by": "提示词库收录（twitterapi.io 异常时）",
            "model": f"余额 {bal:,} credits" if bal is not None else "余额",
            "ok": ok,
            "status": code,
            "detail": detail,
        })

    fr = secret("FLATROUTER_API_KEY")
    if fr:
        add("apimart（主力）", "快讯 + 提示词库", "gemini-4-hydrogen", lambda: openai_ping(FLATROUTER, fr, "gemini-4-hydrogen"))
    ac = secret("APIMART_CLAUDE_KEY") or secret("APIMART_API_KEY")
    if ac:
        add("apimart Claude（备用 + 终审）", "快讯 + 提示词库", "claude-opus-5-5", lambda: anthropic_ping(APIMART, ac, "claude-opus-5-5"))
    ai = secret("APIMART_API_KEY")
    if not ai:
        # 生图 key 为空也要报：2026-10-05 一次 `grep … | gh secret set` 没读到值，存进去空串，体检却静默跳过了
        checks.append({"channel": "apimart 生图", "used_by": "快讯封面 / 博客封面", "model": IMAGE_MODEL, "ok": False, "status": 0,
                       "detail": "APIMART_API_KEY 没配或为空"})
    else:
        # 空 prompt：有权限会因为参数不全返回 400，没权限返回 403，不会真的生成图片
        add("apimart 生图", "快讯封面 / 博客封面", IMAGE_MODEL,
            lambda: (lambda r: (r.status_code, r.text[:160]))(requests.post(f"{APIMART}/v1/images/generations", timeout=60,
                     headers={"Authorization": f"Bearer {ai}"}, json={"model": IMAGE_MODEL, "prompt": ""})),
            ok_codes=(200, 400, 422))
    jev = secret("JEV_API_KEY")
    if jev:
        # 一道两选项的小题（约 300 token），能答出来才算通
        add("Jev 官方（主）", "提示词库审核 + 快讯融资复核", "jev-latest",
            lambda: (lambda r: (r.status_code if r.status_code >= 300 or "answers" in r.text else 599, r.text[:160]))(
                requests.post("https://api.typesafe.ai/v1/systemone", timeout=60, headers={"Authorization": f"Bearer {jev}"},
                              json={"model": "jev-latest", "state": "Card c1: Acme raised $5M in a closed seed round.",
                                    "questions": {"c1": {"type": "choice", "instructions": "What does c1 describe?",
                                                         "criteria": {"done": "A completed funding round", "rumor": "Only rumored"}}}})))
    # APIMart 余额 / 用量检查（支持无限额度与固定余额两种 key）
    for label, used_by, base, key in (
        ("apimart（主力）额度", "快讯 + 提示词库", FLATROUTER, fr),
        ("apimart 生图额度", "快讯封面 / 博客封面", APIMART, ai),
    ):
        if not key:
            continue
        try:
            code, rem, unlim, used, body = apimart_balance(base, key)
        except Exception as e:  # noqa: BLE001
            code, rem, unlim, used, body = 0, None, False, None, f"{type(e).__name__}: {e}"[:160]
        ok = code == 200 and (unlim or (rem is not None and rem >= MIN_USD))
        model_txt = f"无限额度（已用 ${used:,.2f}）" if (code == 200 and unlim and used is not None) else (
            f"余额 ${rem:,.2f}（已用 ${used or 0:,.2f}）" if (code == 200 and rem is not None) else "额度")
        detail = "" if ok else (f"余额只剩 ${rem:.2f}，不到 ${MIN_USD:.0f}，该充值了" if code == 200 and rem is not None else body)
        checks.append({"channel": label, "used_by": used_by, "model": model_txt, "ok": ok, "status": code, "detail": detail})
    # DataForSEO 直连：GEO 周面板（12-01 起）和 AI 推荐月榜（12-05 起）都花它的钱，实体检查器 $1 高级版、OpenSEO 也用它。
    # 以前这里不查它：AIsa 11-30 前后见底时，周面板改了直连，月榜没改，12-03 月榜 360 次请求全 402，日报一句没报（12-05 修）
    add_balance("DataForSEO 直连", "GEO 周面板、AI 推荐月榜、实体检查器高级版", "DATAFORSEO_B64", dataforseo_balance, DATAFORSEO_MIN_USD)
    # 数据网关与 X 数据通道查余额：配了 GLASSER_API_KEY 后以 Glasser（DataForSEO / 选品周报）+ twitterapi.io（X 数据主通道）+ xdataapi.io（X 数据备用）为准
    if secret("GLASSER_API_KEY"):
        add_balance("Glasser · DataForSEO 网关", "出海选品周报（seller-weekly）", "GLASSER_API_KEY", glasser_balance)
        add_balance("twitterapi.io · X 数据（主）", "提示词库收录", "TWITTERAPI_IO_KEY", twitterapi_balance)
        add_xdata_balance(required=True)
        # AIsa 只剩 X 数据的末级兜底（twitterapi.io / xdataapi.io 都出错时），只列余额、不告警：余额是 0 时日报不用天天报一条用不上的通道
        add_balance("AIsa · X 数据（备）", "提示词库收录（twitterapi.io / xdataapi.io 出错时）", "AISA_API_KEY", aisa_balance, 0)
    else:
        add_balance("AIsa · X 数据（主）", "提示词库收录", "AISA_API_KEY", aisa_balance)
        add_balance("twitterapi.io · X 数据（备）", "提示词库收录（AIsa 出错时）", "TWITTERAPI_IO_KEY", twitterapi_balance)
        add_xdata_balance(required=False)
    if not checks:
        return save("channels", {"ok": False, "skipped": True, "reason": "没配任何模型通道的 key"})
    save("channels", {"ok": True, "checks": checks})


if __name__ == "__main__":
    run("channels", main)
