#!/usr/bin/env python3
"""Tests unitaires de outils/deepseek_offpeak.py (unittest, sans dépendance externe).

Lancement : python outils/test_deepseek_offpeak.py
"""

from __future__ import annotations

import io
import unittest
from contextlib import redirect_stdout
from datetime import date, datetime, timezone

from deepseek_offpeak import (
    EXIT_OK,
    EXIT_PEAK,
    Schedule,
    format_delay,
    main,
    parse_holidays,
    parse_range,
    parse_time,
)

UTC = timezone.utc


def at(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00"))


class ParseTests(unittest.TestCase):
    def test_parse_time(self) -> None:
        self.assertEqual(parse_time("01:30"), 90)
        self.assertIsNone(parse_time("25:00"))
        self.assertIsNone(parse_time("12"))

    def test_parse_range(self) -> None:
        window = parse_range("06:00-10:00")
        assert window is not None
        self.assertEqual((window.start, window.end), (360, 600))
        self.assertIsNone(parse_range("nawak"))

    def test_range_crossing_midnight(self) -> None:
        window = parse_range("22:00-02:00")
        assert window is not None
        self.assertTrue(window.contains(23 * 60))
        self.assertTrue(window.contains(60))
        self.assertFalse(window.contains(180))

    def test_parse_holidays(self) -> None:
        self.assertEqual(
            parse_holidays(["2027-01-01, 2027-02-06"]),
            {date(2027, 1, 1), date(2027, 2, 6)},
        )


class ScheduleTests(unittest.TestCase):
    def setUp(self) -> None:
        self.schedule = Schedule()

    def test_peak_windows(self) -> None:
        self.assertTrue(self.schedule.is_peak(at("2026-12-08T01:00:00Z")))
        self.assertTrue(self.schedule.is_peak(at("2026-12-08T03:59:00Z")))
        self.assertFalse(self.schedule.is_peak(at("2026-12-08T04:00:00Z")))
        self.assertTrue(self.schedule.is_peak(at("2026-12-08T09:59:00Z")))
        self.assertFalse(self.schedule.is_peak(at("2026-12-08T10:00:00Z")))

    def test_weekend_is_off_peak(self) -> None:
        self.assertFalse(self.schedule.is_peak(at("2026-12-12T02:00:00Z")))
        self.assertFalse(self.schedule.is_peak(at("2026-12-13T07:00:00Z")))

    def test_holiday_is_off_peak(self) -> None:
        schedule = Schedule(holidays=[date(2026, 12, 8)])
        self.assertFalse(schedule.is_peak(at("2026-12-08T02:00:00Z")))
        self.assertTrue(schedule.is_peak(at("2026-12-09T02:00:00Z")))

    def test_next_transition(self) -> None:
        self.assertEqual(
            self.schedule.next_transition(at("2026-12-08T00:30:00Z")),
            at("2026-12-08T01:00:00Z"),
        )
        self.assertEqual(
            self.schedule.next_transition(at("2026-12-08T03:00:00Z")),
            at("2026-12-08T04:00:00Z"),
        )

    def test_friday_next_peak_is_monday(self) -> None:
        self.assertEqual(
            self.schedule.next_transition(at("2026-12-11T10:00:00Z")),
            at("2026-12-14T01:00:00Z"),
        )

    def test_status_payload(self) -> None:
        status = self.schedule.status(at("2026-12-08T02:00:00Z"))
        self.assertTrue(status["peak"])
        self.assertEqual(status["discount_percent"], 0)
        self.assertEqual(status["next_state"], "creux")


def run_main(argv: list[str]) -> tuple[int, str]:
    buffer = io.StringIO()
    with redirect_stdout(buffer):
        code = main(argv)
    return code, buffer.getvalue()


class CliTests(unittest.TestCase):
    def test_default_command_is_status(self) -> None:
        code, output = run_main([])
        self.assertEqual(code, EXIT_OK)
        self.assertIn("DeepSeek API", output)

    def test_check_exit_codes(self) -> None:
        code, output = run_main(["check", "--now", "2026-12-08T02:00:00Z"])
        self.assertEqual(code, EXIT_PEAK)
        self.assertIn("POINTE", output)

        code, output = run_main(["check", "--now", "2026-12-08T20:00:00Z"])
        self.assertEqual(code, EXIT_OK)
        self.assertIn("CREUX", output)

    def test_status_json(self) -> None:
        code, output = run_main(["status", "--json", "--now", "2026-12-08T20:00:00Z"])
        self.assertEqual(code, EXIT_OK)
        self.assertIn('"state": "creux"', output)

    def test_holiday_option(self) -> None:
        code, _ = run_main(
            ["check", "--now", "2026-12-08T02:00:00Z", "--holidays", "2026-12-08"]
        )
        self.assertEqual(code, EXIT_OK)

    def test_run_executes_off_peak(self) -> None:
        code, _ = run_main(["run", "--now", "2026-12-08T20:00:00Z", "--", "cmd", "/c", "exit 0"])
        self.assertEqual(code, 0)

    def test_run_refuses_peak(self) -> None:
        code, _ = run_main(["run", "--now", "2026-12-08T02:00:00Z", "--", "cmd", "/c", "exit 0"])
        self.assertEqual(code, 3)

    def test_format_delay(self) -> None:
        self.assertEqual(format_delay(0), "0 min")
        self.assertEqual(format_delay(3900), "1 h 05")
        self.assertEqual(format_delay(None), "?")


if __name__ == "__main__":
    unittest.main(verbosity=2)
