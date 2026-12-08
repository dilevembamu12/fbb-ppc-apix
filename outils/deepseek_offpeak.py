#!/usr/bin/env python3
"""Garde-fou tarifaire DeepSeek API : heures creuses (-50 %) vs heures de pointe.

Règle officielle (api-docs.deepseek.com/quick_start/pricing) :
  - POINTE : 01:00-04:00 et 06:00-10:00 UTC, du lundi au vendredi,
    hors jours fériés chinois ;
  - tout le reste est en CREUX (tarif moitié prix), week-ends et fériés compris.

À Kinshasa (UTC+1) : pointe de 02:00 à 05:00 et de 07:00 à 10:00.

Volontairement aligné sur l'extension VS Code `outils/deepseek-offpeak-vscode`
(mêmes règles, mêmes plages par défaut).

Exemples
--------
    # État courant (code 0 = creux, 2 = pointe)
    python outils/deepseek_offpeak.py check

    # Détail lisible / JSON
    python outils/deepseek_offpeak.py status
    python outils/deepseek_offpeak.py status --json

    # Attendre l'ouverture des heures creuses, puis lancer une commande
    python outils/deepseek_offpeak.py run -- python outils/build_docs.py
    python outils/deepseek_offpeak.py run --wait -- python outils/build_docs.py

    # Ne pas attendre, lancer quand même
    python outils/deepseek_offpeak.py run --allow-peak -- python outils/build_docs.py

Codes de sortie
---------------
    0  heures creuses (ou commande exécutée)
    2  heures de pointe (mode check)
    3  refus d'exécution en heures de pointe (mode run sans --wait/--allow-peak)
    4  attente maximale dépassée (--max-wait-minutes)
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Iterable, Sequence

UTC = timezone.utc
MINUTES_PER_DAY = 1440
SEARCH_DAYS = 21
DEFAULT_PEAK_RANGES: tuple[str, ...] = ("01:00-04:00", "06:00-10:00")

EXIT_OK = 0
EXIT_PEAK = 2
EXIT_REFUSED = 3
EXIT_TIMEOUT = 4


@dataclass(frozen=True)
class Window:
    """Plage de pointe exprimée en minutes depuis 00:00 UTC."""

    start: int
    end: int
    spec: str

    def contains(self, minute: int) -> bool:
        if self.end <= MINUTES_PER_DAY:
            return self.start <= minute < self.end
        # Plage à cheval sur minuit : se termine le lendemain.
        return minute >= self.start or minute + MINUTES_PER_DAY < self.end


def parse_time(text: str) -> int | None:
    """'01:30' -> 90 minutes. Retourne None si invalide."""
    parts = text.strip().split(":")
    if len(parts) != 2:
        return None
    try:
        hours, minutes = int(parts[0]), int(parts[1])
    except ValueError:
        return None
    if not (0 <= hours <= 23 and 0 <= minutes <= 59):
        return None
    return hours * 60 + minutes


def parse_range(spec: str) -> Window | None:
    """'01:00-04:00' -> Window(start=60, end=240)."""
    text = spec.strip()
    if text.count("-") != 1:
        return None
    start_text, end_text = text.split("-")
    start, end = parse_time(start_text), parse_time(end_text)
    if start is None or end is None:
        return None
    return Window(start, end if end > start else end + MINUTES_PER_DAY, text)


def parse_holidays(values: Iterable[str]) -> set[date]:
    """Convertit des chaînes AAAA-MM-JJ (ou des chemins de fichiers) en dates."""
    holidays: set[date] = set()
    for value in values:
        candidate = Path(value)
        if candidate.is_file():
            lines = candidate.read_text(encoding="utf-8").splitlines()
        else:
            lines = value.split(",")
        for line in lines:
            line = line.split("#", 1)[0].strip()
            if not line:
                continue
            try:
                holidays.add(datetime.strptime(line, "%Y-%m-%d").date())
            except ValueError:
                raise SystemExit(f"Date de férié invalide : {line!r} (attendu AAAA-MM-JJ)")
    return holidays


class Schedule:
    """Calendrier tarifaire DeepSeek."""

    def __init__(
        self,
        peak_ranges: Sequence[str] = DEFAULT_PEAK_RANGES,
        holidays: Iterable[date] = (),
        weekdays_only: bool = True,
    ) -> None:
        windows = tuple(w for w in (parse_range(r) for r in peak_ranges) if w)
        if not windows:
            raise ValueError("Aucune plage de pointe valide")
        self.windows = windows
        self.holidays = frozenset(holidays)
        self.weekdays_only = weekdays_only

    def is_peak(self, moment: datetime) -> bool:
        moment = moment.astimezone(UTC)
        if self.weekdays_only and moment.weekday() >= 5:
            return False
        if moment.date() in self.holidays:
            return False
        minute = moment.hour * 60 + moment.minute
        return any(window.contains(minute) for window in self.windows)

    def next_transition(self, moment: datetime) -> datetime | None:
        """Premier instant (à la minute) où le tarif change."""
        current = self.is_peak(moment)
        start = moment.astimezone(UTC).replace(second=0, microsecond=0) + timedelta(minutes=1)
        for offset in range(MINUTES_PER_DAY * SEARCH_DAYS):
            candidate = start + timedelta(minutes=offset)
            if self.is_peak(candidate) != current:
                return candidate
        return None

    def status(self, moment: datetime | None = None) -> dict:
        moment = moment or datetime.now(tz=UTC)
        peak = self.is_peak(moment)
        following = self.next_transition(moment)
        return {
            "peak": peak,
            "state": "pointe" if peak else "creux",
            "discount_percent": 0 if peak else 50,
            "now_local": moment.astimezone().strftime("%Y-%m-%d %H:%M"),
            "now_utc": moment.astimezone(UTC).strftime("%Y-%m-%d %H:%M"),
            "next_change_local": (
                following.astimezone().strftime("%Y-%m-%d %H:%M") if following else None
            ),
            "next_state": (
                None if not following else ("creux" if peak else "pointe")
            ),
            "seconds_until_change": (
                int((following - moment.astimezone(UTC)).total_seconds()) if following else None
            ),
            "peak_ranges_utc": [window.spec for window in self.windows],
            "weekdays_only": self.weekdays_only,
            "holidays": sorted(day.isoformat() for day in self.holidays),
        }


def format_delay(seconds: float | int | None) -> str:
    if seconds is None:
        return "?"
    total = max(0, int(round(seconds / 60)))
    hours, minutes = divmod(total, 60)
    if hours == 0:
        return f"{minutes} min"
    return f"{hours} h {minutes:02d}"


def print_status(status: dict) -> None:
    if status["peak"]:
        print("🔴 DeepSeek API — HEURES DE POINTE (tarif plein)")
    else:
        print("🟢 DeepSeek API — HEURES CREUSES (tarif -50 %)")
    print(f"   Maintenant      : {status['now_local']} locale / {status['now_utc']} UTC")
    print(f"   Créneaux pointe : {', '.join(status['peak_ranges_utc'])} UTC")
    if status["weekdays_only"]:
        print("   Règle           : lundi-vendredi, hors fériés chinois")
    if status["next_change_local"]:
        print(
            f"   Prochain changement : {status['next_change_local']} "
            f"→ {status['next_state']} (dans {format_delay(status['seconds_until_change'])})"
        )


def wait_for_offpeak(schedule: Schedule, max_wait_minutes: float | None, poll_seconds: int) -> bool:
    """Attend l'ouverture des heures creuses. Retourne False si le délai max est dépassé."""
    announced = False
    while True:
        now = datetime.now(tz=UTC)
        if not schedule.is_peak(now):
            if announced:
                print("\nHeures creuses ouvertes.")
            return True
        following = schedule.next_transition(now)
        remaining = (following - now).total_seconds() if following else None
        if max_wait_minutes is not None and (
            remaining is None or remaining > max_wait_minutes * 60
        ):
            print(
                f"Heures de pointe : attente de {format_delay(remaining)} "
                f"supérieure à --max-wait-minutes={max_wait_minutes:g}.",
                file=sys.stderr,
            )
            return False
        if not announced:
            print(
                "Heures de pointe — ouverture des heures creuses dans "
                f"{format_delay(remaining)}."
            )
            announced = True
        pause = poll_seconds if remaining is None else min(poll_seconds, max(1.0, remaining))
        time.sleep(pause)


def build_parser() -> argparse.ArgumentParser:
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--peak-ranges",
        default=",".join(DEFAULT_PEAK_RANGES),
        help="Créneaux de pointe en UTC, séparés par des virgules (défaut : %(default)s).",
    )
    common.add_argument(
        "--holidays",
        action="append",
        default=[],
        metavar="DATES|FICHIER",
        help="Jours fériés chinois AAAA-MM-JJ (liste séparée par des virgules ou fichier).",
    )
    common.add_argument(
        "--weekends-peak",
        action="store_true",
        help="Considérer la pointe aussi le week-end (règle officielle : non).",
    )
    common.add_argument(
        "--now",
        metavar="ISO",
        help="Simuler un instant donné (ex. 2026-12-08T02:00:00Z).",
    )
    common.add_argument("--json", action="store_true", help="Sortie JSON.")

    parser = argparse.ArgumentParser(
        prog="deepseek_offpeak",
        description="Garde-fou tarifaire DeepSeek API (heures creuses -50 %).",
        epilog="Exemple : python outils/deepseek_offpeak.py run -- python outils/build_docs.py",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    subparsers = parser.add_subparsers(dest="command")
    subparsers.add_parser("status", parents=[common], help="Afficher l'état courant (défaut).")
    subparsers.add_parser("check", parents=[common], help="Code retour : 0 en creux, 2 en pointe.")
    wait_parser = subparsers.add_parser(
        "wait", parents=[common], help="Attendre l'ouverture des heures creuses."
    )
    wait_parser.add_argument("--max-wait-minutes", type=float, default=None)
    wait_parser.add_argument("--poll-seconds", type=int, default=30)

    run_parser = subparsers.add_parser(
        "run", parents=[common], help="Lancer une commande en heures creuses."
    )
    run_parser.add_argument("--wait", action="store_true", help="Attendre l'ouverture.")
    run_parser.add_argument("--allow-peak", action="store_true", help="Lancer malgré la pointe.")
    run_parser.add_argument("--max-wait-minutes", type=float, default=None)
    run_parser.add_argument("--poll-seconds", type=int, default=30)
    run_parser.add_argument("argv", nargs=argparse.REMAINDER, help="Commande après --")
    return parser


def make_schedule(args: argparse.Namespace) -> Schedule:
    ranges = [item for item in args.peak_ranges.split(",") if item.strip()]
    return Schedule(
        peak_ranges=ranges,
        holidays=parse_holidays(args.holidays),
        weekdays_only=not args.weekends_peak,
    )


def parse_now(value: str | None) -> datetime:
    if not value:
        return datetime.now(tz=UTC)
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    moment = datetime.fromisoformat(text)
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command is None:
        # Sans sous-commande : comportement `status` avec les réglages par défaut.
        args.command = "status"
        args.peak_ranges = ",".join(DEFAULT_PEAK_RANGES)
        args.holidays = []
        args.weekends_peak = False
        args.now = None
        args.json = False
    schedule = make_schedule(args)
    moment = parse_now(args.now)
    command = args.command

    if command == "status":
        status = schedule.status(moment)
        if args.json:
            print(json.dumps(status, ensure_ascii=False, indent=2))
        else:
            print_status(status)
        return EXIT_OK

    if command == "check":
        status = schedule.status(moment)
        if args.json:
            print(json.dumps(status, ensure_ascii=False))
        else:
            label = "POINTE (tarif plein)" if status["peak"] else "CREUX (-50 %)"
            print(f"DeepSeek API : {label}")
        return EXIT_PEAK if status["peak"] else EXIT_OK

    if command == "wait":
        return EXIT_OK if wait_for_offpeak(schedule, args.max_wait_minutes, args.poll_seconds) else EXIT_TIMEOUT

    if command == "run":
        command_argv = list(args.argv)
        if command_argv and command_argv[0] == "--":
            command_argv = command_argv[1:]
        if not command_argv:
            parser.error("run attend une commande, ex. : run -- python outils/build_docs.py")
        if schedule.is_peak(moment):
            if args.wait and not args.allow_peak:
                if not wait_for_offpeak(schedule, args.max_wait_minutes, args.poll_seconds):
                    return EXIT_TIMEOUT
            elif not args.allow_peak:
                status = schedule.status(moment)
                print(
                    "Refus : heures de pointe DeepSeek (tarif plein). "
                    f"Ouverture des heures creuses dans {format_delay(status['seconds_until_change'])}.\n"
                    "Relancer avec --wait (attendre) ou --allow-peak (forcer).",
                    file=sys.stderr,
                )
                return EXIT_REFUSED
        return subprocess.run(command_argv).returncode

    parser.error(f"Commande inconnue : {command}")
    return EXIT_REFUSED


if __name__ == "__main__":
    sys.exit(main())
