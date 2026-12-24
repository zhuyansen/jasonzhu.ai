"""日报的订阅数不算 2026-04-29..05-03 灌水那批（规则在 scripts/lib/subscriber-flood.json，和发信共用）。"""
import common
import fetch_site


class Resp:
    def __init__(self, total):
        self.headers = {"content-range": f"*/{total}"}

    def raise_for_status(self):
        pass


def test_flood_count_asks_for_the_window_and_the_six_forms():
    calls = []

    def get(path, **kw):
        calls.append((path, kw))
        return Resp(3957)

    assert fetch_site.flood_count(get) == 3957
    (path, kw), = calls
    assert path == "subscribers"
    assert kw["params"]["and"] == "(subscribed_at.gte.2026-04-29T00:00:00Z,subscribed_at.lt.2026-05-04T00:00:00Z)"
    sources = kw["params"]["source"]
    assert sources.startswith("in.(") and sources.endswith(")")
    assert len(sources[4:-1].split(",")) == 6 and "blog-x-growth-handbook" in sources
    assert kw["headers"]["Prefer"] == "count=exact"


def test_subscriber_total_text_reports_real_subscribers():
    assert common.subscriber_total_text({"total": 5114, "flood": 3957}) == "累计 1,157，不含 4 月底灌水的 3,957 个假邮箱"


def test_subscriber_total_text_without_a_flood_count_keeps_the_plain_total():
    assert common.subscriber_total_text({"total": 5114}) == "累计 5,114"
    assert common.subscriber_total_text({"total": 5114, "flood": None}) == "累计 5,114"
