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
NONE = {}  # 窗口内没有任何点击（或曝光）


def url(lang, wid, lib=LIB):
    return f"https://jasonzhu.ai/{lang}/prompts/{lib}/{wid}"


def test_old_work_with_zero_clicks_and_no_impressions_is_noindexed():
    assert pn.classify(LIB, [OLD], NONE, NONE, CHECK) == {"noindex": [OLD["id"]], "recheck": []}


def test_work_with_any_click_is_never_noindexed():
    clicks = {(LIB, OLD["id"]): 1}
    assert pn.classify(LIB, [OLD], clicks, NONE, CHECK) == {"noindex": [], "recheck": []}


def test_zero_click_work_that_still_shows_in_search_stays_indexable():
    # 长尾页：一个月零点击，但还在被搜到。2026-12-12 回测，这类页之后仍拿到同期一成多的点击
    shown = {(LIB, OLD["id"]): pn.MAX_IMPRESSIONS + 1}
    assert pn.classify(LIB, [OLD], NONE, shown, CHECK) == {"noindex": [], "recheck": []}


def test_impressions_at_the_limit_still_count_as_dead():
    shown = {(LIB, OLD["id"]): pn.MAX_IMPRESSIONS}
    assert pn.classify(LIB, [OLD], NONE, shown, CHECK)["noindex"] == [OLD["id"]]


def test_young_work_goes_to_recheck_not_noindex():
    assert pn.classify(LIB, [YOUNG], NONE, NONE, CHECK) == {"noindex": [], "recheck": [YOUNG["id"]]}


def test_exactly_min_age_counts_as_old():
    assert pn.classify(LIB, [EDGE], NONE, NONE, CHECK)["noindex"] == [EDGE["id"]]


def test_work_without_a_date_is_not_noindexed():
    assert pn.classify(LIB, [NODATE], NONE, NONE, CHECK) == {"noindex": [], "recheck": [NODATE["id"]]}


def test_protected_work_is_never_noindexed():
    out = pn.classify(LIB, [OLD], NONE, NONE, CHECK, protected=frozenset({(LIB, OLD["id"])}))
    assert out == {"noindex": [], "recheck": []}


def test_falls_back_to_posted_at_when_added_at_is_missing():
    work = {"id": "2100000000000000005", "postedAt": "2026-09-29T13:21:47.000Z"}
    assert pn.classify(LIB, [work], NONE, NONE, CHECK)["noindex"] == [work["id"]]


def test_listed_work_stays_listed_whatever_its_impressions():
    # 已经 noindex 的页，曝光是 Google 还没处理完剩下的，说明不了什么：不因为曝光把它放出来
    shown = {(LIB, OLD["id"]): 50}
    out = pn.classify(LIB, [OLD], NONE, shown, CHECK, listed=frozenset({OLD["id"]}))
    assert out == {"noindex": [OLD["id"]], "recheck": []}


def test_listed_work_with_a_click_is_released():
    clicks = {(LIB, OLD["id"]): 1}
    out = pn.classify(LIB, [OLD], clicks, NONE, CHECK, listed=frozenset({OLD["id"]}))
    assert out == {"noindex": [], "recheck": []}


def test_listed_work_that_became_protected_is_released():
    out = pn.classify(LIB, [OLD], NONE, NONE, CHECK, protected=frozenset({(LIB, OLD["id"])}), listed=frozenset({OLD["id"]}))
    assert out == {"noindex": [], "recheck": []}


def test_clicks_and_impressions_are_summed_over_both_languages_and_other_urls_are_ignored():
    rows = [
        {"page": url("zh", OLD["id"]), "clicks": 2, "impressions": 30},
        {"page": url("en", OLD["id"]), "clicks": 3, "impressions": 40},
        {"page": url("en", OLD["id"]) + "#prompt", "clicks": 1, "impressions": 5},  # 带锚点的同一页
        {"page": "https://jasonzhu.ai/en/prompts/claude-opus-5-5", "clicks": 50, "impressions": 900},  # 列表页
        {"page": "https://jasonzhu.ai/en/prompts/claude-opus-5-5/fable-5-5", "clicks": 9, "impressions": 90},  # 专题页
        {"page": "https://jasonzhu.ai/en/blog/some-post", "clicks": 7, "impressions": 70},
        {"page": "https://jasonzhu.ai/en/prompts/claude-animation/" + OLD["id"], "clicks": 8, "impressions": 80},  # 不在三个库里
        {"page": url("en", YOUNG["id"], "gemini-4"), "clicks": 4, "impressions": 6},
        {"page": url("zh", EDGE["id"]), "clicks": 0, "impressions": 3},  # 只有曝光、没有点击的页
    ]
    assert pn.clicks_by_work(rows) == {(LIB, OLD["id"]): 6, ("gemini-4", YOUNG["id"]): 4, (LIB, EDGE["id"]): 0}
    assert pn.impressions_by_work(rows) == {(LIB, OLD["id"]): 75, ("gemini-4", YOUNG["id"]): 6, (LIB, EDGE["id"]): 3}


def test_incomplete_page_data_is_rejected():
    # 2026-12-04 的情形：页面叠加了第二个维度，只拿到非匿名查询那两成点击
    with pytest.raises(ValueError, match="页面数据不全"):
        pn.check_complete(page_clicks_total=130, date_clicks_total=611)


def test_complete_page_data_passes():
    pn.check_complete(page_clicks_total=616, date_clicks_total=611)


@pytest.mark.parametrize(
    "noindex, clicks, impressions, protected, message",
    [
        ([OLD["id"]], {(LIB, OLD["id"]): 91}, {}, frozenset(), "次点击"),
        ([YOUNG["id"]], {}, {}, frozenset(), "收录不满"),
        ([NODATE["id"]], {}, {}, frozenset(), "收录不满"),
        ([OLD["id"]], {}, {}, frozenset({(LIB, OLD["id"])}), "面板题目"),
        (["2199999999999999999"], {}, {}, frozenset(), "不是带提示词的作品"),
        ([OLD["id"]], {}, {(LIB, OLD["id"]): 6}, frozenset(), "次曝光"),
    ],
)
def test_check_lists_rejects_a_bad_list(noindex, clicks, impressions, protected, message):
    works = {LIB: [OLD, YOUNG, NODATE]}
    lists = {LIB: {"noindex": noindex, "recheck": []}}
    with pytest.raises(ValueError, match=message):
        pn.check_lists(lists, works, clicks, impressions, CHECK, protected)


def test_check_lists_lets_a_carried_over_work_keep_its_impressions():
    works = {LIB: [OLD]}
    lists = {LIB: {"noindex": [OLD["id"]], "recheck": []}}
    pn.check_lists(lists, works, {}, {(LIB, OLD["id"]): 50}, CHECK, listed={LIB: frozenset({OLD["id"]})})


def test_check_lists_accepts_what_classify_produces():
    works = {LIB: [OLD, YOUNG, EDGE, NODATE]}
    clicks = {(LIB, EDGE["id"]): 2}
    lists = {LIB: pn.classify(LIB, works[LIB], clicks, NONE, CHECK)}
    pn.check_lists(lists, works, clicks, NONE, CHECK)
    assert lists[LIB] == {"noindex": [OLD["id"]], "recheck": sorted([YOUNG["id"], NODATE["id"]])}


def test_carry_over_returns_the_listed_ids_per_library():
    previous = {
        "minAgeDays": pn.MIN_AGE_DAYS,
        "maxImpressions": pn.MAX_IMPRESSIONS,
        "libraries": {LIB: {"noindex": [OLD["id"]], "recheck": [YOUNG["id"]]}},
    }
    listed = pn.carry_over(previous)
    assert listed[LIB] == frozenset({OLD["id"]})
    assert listed["gemini-4"] == frozenset()  # 现有名单里没有这个库


def test_carry_over_with_no_existing_file_starts_empty():
    assert pn.carry_over(None) == {library: frozenset() for library in pn.LIBRARIES}


def test_carry_over_refuses_a_list_built_with_other_thresholds():
    # 12-10 的名单建的时候还没有曝光这一条：不能当成「已经按现在的规则判过」沿用
    previous = {"minAgeDays": 28, "libraries": {LIB: {"noindex": [OLD["id"]], "recheck": []}}}
    with pytest.raises(ValueError, match="--from-scratch"):
        pn.carry_over(previous)
