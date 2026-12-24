"""日报 GA 过滤的行为测试：拿一个小求值器把 GA4 的 dimensionFilter 表达式套到一行维度值上，看这行算不算进报表。"""
import fetch_ga


def match(expr, row):
    if "andGroup" in expr:
        return all(match(e, row) for e in expr["andGroup"]["expressions"])
    if "orGroup" in expr:
        return any(match(e, row) for e in expr["orGroup"]["expressions"])
    if "notExpression" in expr:
        return not match(expr["notExpression"], row)
    f = expr["filter"]
    v = row.get(f["fieldName"], "")
    if "inListFilter" in f:
        return v in f["inListFilter"]["values"]
    s = f["stringFilter"]
    kind = s.get("matchType", "EXACT")
    if kind == "EXACT":
        return v == s["value"]
    if kind == "ENDS_WITH":
        return v.endswith(s["value"])
    raise AssertionError(f"unsupported matchType {kind}")


HUMAN = {"hostName": "jasonzhu.ai", "screenResolution": "1920x1080", "operatingSystem": "Windows"}
LINUX_BOT = {**HUMAN, "operatingSystem": "Linux", "screenResolution": "1536x960"}


def test_report_filter_drops_the_linux_1536x960_bot_cohort():
    assert match(fetch_ga.flt(), LINUX_BOT) is False


def test_report_filter_keeps_real_devices_that_share_only_one_trait():
    assert match(fetch_ga.flt(), HUMAN) is True
    assert match(fetch_ga.flt(), {**HUMAN, "screenResolution": "1536x960"}) is True  # Windows 笔记本 125% 缩放也是这个分辨率
    assert match(fetch_ga.flt(), {**HUMAN, "operatingSystem": "Linux"}) is True       # 真的 Linux 用户


def test_report_filter_still_drops_the_headless_screens():
    for screen in ("1366x1366", "1280x1200", "1280x1280"):
        assert match(fetch_ga.flt(), {**HUMAN, "screenResolution": screen}) is False


def test_bot_report_counts_both_kinds_of_bot_and_no_humans():
    assert match(fetch_ga.flt(bots=True), LINUX_BOT) is True
    assert match(fetch_ga.flt(bots=True), {**HUMAN, "screenResolution": "1280x1200"}) is True
    assert match(fetch_ga.flt(bots=True), HUMAN) is False
    assert match(fetch_ga.flt(bots=True), {**HUMAN, "screenResolution": "1536x960"}) is False
