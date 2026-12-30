"""Offline regression checks for unit conversion, sign and observation alignment."""

import csv
import json
import unittest
from datetime import date
from decimal import Decimal
from unittest.mock import patch

from scripts import update_liquidity as liq


class LiquidityTest(unittest.TestCase):
    def test_fred_units(self):
        for series, raw, expected in [
            ("RRPONTSYD", "0.725", 725),
            ("RRPONTSYD", "2553.716", 2553716),
            ("WALCL", "6758063", 6758063),
            ("SP500", "4100.25", 4100.25),
        ]:
            with self.subTest(series=series, raw=raw):
                data = f"observation_date,{series}\n2026-12-25,.\n2026-12-29,{raw}\n"
                with patch.object(liq, "get_text", return_value=data):
                    self.assertEqual(liq.fetch_fred(series), [liq.Point(date(2026, 12, 29), expected)])

    def test_asof_and_sign(self):
        def point(day, value):
            return liq.Point(date(2026, 12, day), value)

        rows = liq.build_daily_history(
            [point(23, 6758063)], [point(28, 947561)],
            [point(28, 850), point(29, 725)],
        )
        self.assertEqual(rows[-1]["net_liquidity_usd_mn"], "5809777.000")
        self.assertEqual(rows[-1]["tga_date"], "2026-12-28")
        self.assertEqual(rows[-1]["fed_total_assets_date"], "2026-12-23")
        self.assertEqual(liq.latest_snapshot(rows)["change_from_previous_observation_usd_mn"], 125)

    def test_published_history(self):
        with (liq.DATA_DIR / "liquidity_history.csv").open(newline="") as stream:
            rows = list(csv.DictReader(stream))
        latest = json.loads((liq.DATA_DIR / "liquidity_latest.json").read_text())
        self.assertEqual(rows[-1], latest["latest"])
        previous = ""
        for row in rows:
            self.assertLess(previous, row["date"])
            previous = row["date"]
            for name in ("fed_total_assets", "tga", "rrp"):
                self.assertLessEqual(row[name + "_date"], row["date"])
            self.assertEqual(
                Decimal(row["net_liquidity_usd_mn"]),
                Decimal(row["fed_total_assets_usd_mn"]) - Decimal(row["tga_usd_mn"]) - Decimal(row["rrp_usd_mn"]),
                row["date"],
            )
