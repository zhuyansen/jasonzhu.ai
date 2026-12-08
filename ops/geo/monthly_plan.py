"""月榜这一次跑哪几张（.github/workflows/ai-visibility-monthly.yml 的第一步）。

定时（2026-12-05 Jason 定）：每月最后一天（北京时间）跑，2027-01 起。以前定在每月 2 号，加上补跑，
11 月那期 11-29 出、12 月那期 12-05 才出，每期时间都不一样。

- 定时触发：今天（北京时间）不是这个月最后一天 → 不跑；期数早于 START → 不跑；
  否则只跑这个月还没发布的榜（同一天的第二档是补跑：第一档全发了，第二档就什么都不跑）。
- 手动触发：不看日期，period / boards 照填的跑（留空 = 这个月、全部榜）。

「发布了没有」看页面读的那份数据：收款榜 payments-mor-latest.json 的 issue，可读性榜 ai-readiness-100-latest.json
的 issue，中国出海榜看总榜 JSON 里这张榜的 period。

用法：python ops/geo/monthly_plan.py --event schedule      （结果写进 $GITHUB_OUTPUT：period、boards、reason）
      python ops/geo/monthly_plan.py --selftest
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CST = timezone(timedelta(hours=8))
START = "2027-01"
BOARDS = ["china-ai-global", "payments-mor", "ai-readiness-100"]


def published_period(board: str, root: Path = ROOT) -> str:
    """这张榜线上现在是哪一期（读不到就当没发布）。"""
    try:
        if board == "payments-mor":
            return json.loads((root / "src/data/indexes/payments-mor-latest.json").read_text(encoding="utf-8")).get("issue") or ""
        if board == "ai-readiness-100":
            return json.loads((root / "src/data/indexes/ai-readiness-100-latest.json").read_text(encoding="utf-8")).get("issue") or ""
        data = json.loads((root / "src/generated/ai-visibility-leaderboard.json").read_text(encoding="utf-8"))
        return next((b.get("period") or "" for b in data.get("boards") or [] if b.get("id") == board), "")
    except (OSError, ValueError):
        return ""


def plan(event: str, now: datetime, in_period: str = "", in_boards: str = "", root: Path = ROOT) -> tuple[str, list[str], str]:
    """返回 (期数, 要跑的榜, 原因)。要跑的榜是空列表 = 这次什么都不跑。"""
    now = now.astimezone(CST)
    period = now.strftime("%Y-%m")
    if event != "schedule":
        boards = [b.strip() for b in (in_boards or ",".join(BOARDS)).split(",") if b.strip()]
        return (in_period.strip() or period), boards, "手动触发"
    if (now + timedelta(days=1)).day != 1:
        return period, [], f"今天 {now:%Y-%m-%d} 不是月底"
    if period < START:
        return period, [], f"{START} 起才按月底定时跑（这次是 {period}）"
    todo = [b for b in BOARDS if published_period(b, root) != period]
    if not todo:
        return period, [], f"{period} 这一期三张榜都已发布"
    done = [b for b in BOARDS if b not in todo]
    return period, todo, f"月底定时：{period}" + (f"（已发布：{', '.join(done)}）" if done else "")


def _selftest() -> None:
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "src/data/indexes").mkdir(parents=True)
        (root / "src/generated").mkdir(parents=True)

        def publish(payments: str, readiness: str, china: str) -> None:
            (root / "src/data/indexes/payments-mor-latest.json").write_text(json.dumps({"issue": payments}))
            (root / "src/data/indexes/ai-readiness-100-latest.json").write_text(json.dumps({"issue": readiness}))
            (root / "src/generated/ai-visibility-leaderboard.json").write_text(
                json.dumps({"boards": [{"id": "china-ai-global", "period": china}, {"id": "payments-mor", "period": payments}]})
            )

        def at(s: str) -> datetime:  # 北京时间
            return datetime.fromisoformat(s).replace(tzinfo=CST)

        publish("2026-12", "2026-12", "2026-12")
        # 不是月底
        assert plan("schedule", at("2027-01-30 09:17"), root=root)[1] == []
        # 12-31 是月底，但 2027-01 才开始
        p, b, why = plan("schedule", at("2026-12-31 09:17"), root=root)
        assert (p, b) == ("2026-12", []) and "2027-01" in why, why
        # 1 月底：三张都没发 → 全跑
        assert plan("schedule", at("2027-01-31 09:17"), root=root)[:2] == ("2027-01", BOARDS)
        # UTC 已经是 1-31 但北京时间已经 2-1：不是月底（GitHub 晚跑到第二天就不跑，免得期数标错）
        assert plan("schedule", datetime(2027, 1, 31, 17, 0, tzinfo=timezone.utc), root=root)[1] == []
        # 第二档补跑：收款榜第一档发了，只跑另外两张
        publish("2027-01", "2026-12", "2026-12")
        assert plan("schedule", at("2027-01-31 14:17"), root=root)[1] == ["china-ai-global", "ai-readiness-100"]
        # 都发了 → 不跑
        publish("2027-01", "2027-01", "2027-01")
        assert plan("schedule", at("2027-01-31 14:17"), root=root)[1] == []
        # 2 月：平年 28 号、闰年 29 号是月底
        assert plan("schedule", at("2027-02-28 09:17"), root=root)[:2] == ("2027-02", BOARDS)
        assert plan("schedule", at("2028-02-28 09:17"), root=root)[1] == []
        assert plan("schedule", at("2028-02-29 09:17"), root=root)[:2] == ("2028-02", BOARDS)
        # 数据文件读不到 = 没发布
        (root / "src/data/indexes/ai-readiness-100-latest.json").unlink()
        assert "ai-readiness-100" in plan("schedule", at("2027-03-31 09:17"), root=root)[1]
        # 手动触发：不看日期，照填的跑
        assert plan("workflow_dispatch", at("2026-12-05 22:00"), "", "", root=root) == ("2026-12", BOARDS, "手动触发")
        assert plan("workflow_dispatch", at("2026-12-05 22:00"), "2026-11", "payments-mor", root=root)[:2] == ("2026-11", ["payments-mor"])
    print("monthly_plan selftest ok")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--event", default="schedule")
    ap.add_argument("--period", default="")
    ap.add_argument("--boards", default="")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    if args.selftest:
        _selftest()
        return 0
    period, boards, reason = plan(args.event, datetime.now(timezone.utc), args.period, args.boards)
    print(f"period={period} boards={','.join(boards) or '（不跑）'} — {reason}")
    lines = {"period": period, "boards": ",".join(boards), "reason": reason}
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.writelines(f"{k}={v}\n" for k, v in lines.items())
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(f"**月榜计划**：{reason}；这次跑：{', '.join(boards) or '不跑'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
