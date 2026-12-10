"""Unit tests for ops/analytics/prompt_noindex.py：名单规则和写文件前的两道自检。"""
from datetime import date

import pytest

import prompt_noindex as pn

LIB = "claude-opus-5-5"
CHECK = date(2026, 12, 8)  # 检查窗口的最后一天
OLD = {"id": "2100000000000000001", "addedAt": "2026-10-01"}    # 收录 68 天
YOUNG = {"id": "2100000000000000002", "addedAt": "2026-11-20"}  # 收录 18 天
EDGE = {"id": "2100000000000000003", "addedAt": "2026-11-10"}   # 正好 28 天
NODATE = {"id": "2100000000000000004"}


def url(lang, wid, lib=LIB):
    return f"https://jasonzhu.ai/{lang}/prompts/{lib}/{wid}"


def test_old_work_with_zero_clicks_is_noindexed():
    assert pn.classify(LIB, [OLD], {}, CHECK) == {"noindex": [OLD["id"]], "recheck": []}


def test_work_with_any_click_is_never_noindexed():
    clicks = {(LIB, OLD["id"]): 1}
    assert pn.classify(LIB, [OLD], clicks, CHECK) == {"noindex": [], "recheck": []}


def test_young_work_goes_to_recheck_not_noindex():
    assert pn.classify(LIB, [YOUNG], {}, CHECK) == {"noindex": [], "recheck": [YOUNG["id"]]}


def test_exactly_min_age_counts_as_old():
    assert pn.classify(LIB, [EDGE], {}, CHECK)["noindex"] == [EDGE["id"]]


def test_work_without_a_date_is_not_noindexed():
    assert pn.classify(LIB, [NODATE], {}, CHECK) == {"noindex": [], "recheck": [NODATE["id"]]}


def test_protected_work_is_never_noindexed():
    out = pn.classify(LIB, [OLD], {}, CHECK, protected=frozenset({(LIB, OLD["id"])}))
    assert out == {"noindex": [], "recheck": []}


def test_falls_back_to_posted_at_when_added_at_is_missing():
    work = {"id": "2100000000000000005", "postedAt": "2026-09-29T13:21:47.000Z"}
    assert pn.classify(LIB, [work], {}, CHECK)["noindex"] == [work["id"]]


def test_clicks_are_summed_over_both_languages_and_other_urls_are_ignored():
    rows = [
        {"page": url("zh", OLD["id"]), "clicks": 2},
        {"page": url("en", OLD["id"]), "clicks": 3},
        {"page": url("en", OLD["id"]) + "#prompt", "clicks": 1},  # 带锚点的同一页
        {"page": "https://jasonzhu.ai/en/prompts/claude-opus-5-5", "clicks": 50},  # 列表页
        {"page": "https://jasonzhu.ai/en/prompts/claude-opus-5-5/fable-5-5", "clicks": 9},  # 专题页
        {"page": "https://jasonzhu.ai/en/blog/some-post", "clicks": 7},
        {"page": "https://jasonzhu.ai/en/prompts/claude-animation/" + OLD["id"], "clicks": 8},  # 不在三个库里
        {"page": url("en", YOUNG["id"], "gemini-4"), "clicks": 4},
    ]
    assert pn.clicks_by_work(rows) == {(LIB, OLD["id"]): 6, ("gemini-4", YOUNG["id"]): 4}


def test_incomplete_page_data_is_rejected():
    # 2026-12-04 的情形：页面叠加了第二个维度，只拿到非匿名查询那两成点击
    with pytest.raises(ValueError, match="页面数据不全"):
        pn.check_complete(page_clicks_total=130, date_clicks_total=611)


def test_complete_page_data_passes():
    pn.check_complete(page_clicks_total=616, date_clicks_total=611)


@pytest.mark.parametrize(
    "noindex, clicks, protected, message",
    [
        ([OLD["id"]], {(LIB, OLD["id"]): 91}, frozenset(), "次点击"),
        ([YOUNG["id"]], {}, frozenset(), "收录不满"),
        ([NODATE["id"]], {}, frozenset(), "收录不满"),
        ([OLD["id"]], {}, frozenset({(LIB, OLD["id"])}), "面板题目"),
        (["2199999999999999999"], {}, frozenset(), "不是带提示词的作品"),
    ],
)
def test_check_lists_rejects_a_bad_list(noindex, clicks, protected, message):
    works = {LIB: [OLD, YOUNG, NODATE]}
    lists = {LIB: {"noindex": noindex, "recheck": []}}
    with pytest.raises(ValueError, match=message):
        pn.check_lists(lists, works, clicks, CHECK, protected)


def test_check_lists_accepts_what_classify_produces():
    works = {LIB: [OLD, YOUNG, EDGE, NODATE]}
    clicks = {(LIB, EDGE["id"]): 2}
    lists = {LIB: pn.classify(LIB, works[LIB], clicks, CHECK)}
    pn.check_lists(lists, works, clicks, CHECK)
    assert lists[LIB] == {"noindex": [OLD["id"]], "recheck": sorted([YOUNG["id"], NODATE["id"]])}
