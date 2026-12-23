"""No network: the report must monitor the configured X provider, even without Glasser."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ops" / "analytics"))
import fetch_channels as channels


class XDataChannelsTest(unittest.TestCase):
    def collect(self, key="test-key", balance=9000, glasser=False):
        secrets = {"XDATAAPI_IO_KEY": key, "GLASSER_API_KEY": "test-glasser" if glasser else None}
        with patch.object(channels, "secret", side_effect=lambda name, filename=None: secrets.get(name)), \
             patch.object(channels, "xdataapi_balance", return_value=(200, balance, "")) as probe, \
             patch.object(channels, "glasser_balance", return_value=(200, 20, "")), \
             patch.object(channels, "save") as save:
            channels.main()
            checks = save.call_args.args[1]["checks"]
        return checks, probe

    def test_xdata_is_required_primary_with_or_without_glasser(self):
        for glasser in (False, True):
            with self.subTest(glasser=glasser):
                checks, probe = self.collect(glasser=glasser)
                rows = [c for c in checks if "X 数据" in c["channel"]]
                self.assertEqual(len(rows), 1)
                self.assertEqual(rows[0]["channel"], "xdataapi.io · X 数据（主）")
                self.assertTrue(rows[0]["ok"])
                probe.assert_called_once_with("test-key")
                self.assertFalse(any("twitterapi.io" in c["channel"] or "AIsa" in c["channel"] for c in checks))

    def test_missing_key_is_an_alert(self):
        checks, probe = self.collect(key=None)
        rows = [c for c in checks if "xdataapi.io" in c["channel"]]
        self.assertEqual(len(rows), 1)
        self.assertFalse(rows[0]["ok"])
        probe.assert_not_called()

    def test_low_balance_is_an_alert(self):
        checks, _ = self.collect(balance=4999)
        row = next(c for c in checks if "xdataapi.io" in c["channel"])
        self.assertFalse(row["ok"])
        self.assertIn("4,999", row["detail"])


if __name__ == "__main__":
    unittest.main()
