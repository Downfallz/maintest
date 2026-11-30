"""The tempos people took in recorded playtests, and the crits they gave up by acting first.

F6 of docs/tabletop/first-playtest-plan.md reads the tempo trade on the bots: every evaluation writes each
agent's share of creatures at Instinct, round by round, and its casts that could crit made at Instinct
(``tempo`` in ``evaluation.json``). A person may weigh the trade differently, and the bots cannot show how.
This module reads the same two numbers from the sessions people played, from each session's ``steps.jsonl``,
whose steps name who decided them (docs/learning/artifacts.md), and its ``catalogue.json``, the cards the
match was played with.

**The sums count creatures and casts, not people.** One person's choices resemble each other, a person on both
seats of a hotseat table is two seats, and a round's row can rest on one seat. So each seat is printed beside
the sum, and no interval is given: a share of a few seats is a description of those seats.

**Only what a person decided is counted.** A step a bot decided, or one that does not say who decided it, is
left out. So is a cast whose creature has no tempo a person chose that round, in that match: the trade read
here is one person choosing a tempo and then a spell. A seat changes hands only where a round begins, so
this is a session that starts mid-round or a step lost to a cut line, and it is counted and said.

**A session nobody finished has no steps** (the host holds them in memory until the match closes), so it is
listed as left out rather than read from its trace, which does not say who decided.

**A cast could crit when its card's chance is above zero.** The engine adds the caster's own chance to the
spell's (``CritCapable``); the catalogue carries the spell's alone. Every creature's own chance is zero in
the content played so far, so the two agree; a session played on content where it is not would undercount.
"""

from __future__ import annotations

import json
from collections import defaultdict
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, field
from pathlib import Path

from downfall_learning.artifacts import decided_by_a_person

STEPS = "steps.jsonl"
CATALOGUE = "catalogue.json"
SPEED = "Speed"
#: The steps that choose a spell: at the slot (ADR 0110), or as a hidden intent before combat. A hidden
#: intent's targets are a second step of the same cast and are not counted again.
CASTS = {"Act": "act:", "Intent": "intent:"}
#: The engine's names of the two tempos (docs/domain/player-terminology.md).
INSTINCT = "Quick"
PRECISION = "Standard"

NO_STEPS = "no steps: the match was not played to its end"
NOBODY_SAID = "its steps do not say who decided them"
NO_PERSON = "no step was decided by a person"


class TempoError(ValueError):
    """A session directory the reading cannot use."""


@dataclass
class Seat:
    """One person on one seat of one session: the tempos they took and the casts that could crit."""

    session: str
    slot: str
    decided_by: str
    rounds: dict[int, list[int]] = field(default_factory=lambda: defaultdict(lambda: [0, 0]))
    crit_capable_casts: int = 0
    crit_capable_at_instinct: int = 0
    casts_without_a_tempo: int = 0

    @property
    def instinct(self) -> int:
        return sum(instinct for instinct, _ in self.rounds.values())

    @property
    def precision(self) -> int:
        return sum(precision for _, precision in self.rounds.values())

    def cast(self, tempo: str | None) -> None:
        """A cast that could crit, at the tempo this person chose for its creature, or set aside without."""
        if tempo is None:
            self.casts_without_a_tempo += 1
            return
        self.crit_capable_casts += 1
        self.crit_capable_at_instinct += tempo == INSTINCT

    def summary(self) -> dict:
        return {
            "session": self.session,
            "slot": self.slot,
            "decidedBy": self.decided_by,
            "instinct": self.instinct,
            "precision": self.precision,
            "instinctShare": share(self.instinct, self.instinct + self.precision),
            "critCapableCasts": self.crit_capable_casts,
            "critCapableAtInstinct": self.crit_capable_at_instinct,
            "critCapableAtInstinctShare": share(self.crit_capable_at_instinct, self.crit_capable_casts),
            "rounds": rounds_of(self.rounds),
        }


@dataclass
class Session:
    """One recorded table: the seats people played, or why nothing of it is read, and its unreadable lines."""

    name: str
    seats: list[Seat] = field(default_factory=list)
    left_out: str | None = None
    unreadable: int = 0
    #: Steps that do not say who decided them, in a session where others do: left out, and counted.
    nobody_said: int = 0


def rounds_of(rounds: dict[int, list[int]]) -> list[dict]:
    """The tempos taken round by round, in round order, as an evaluation writes them, with the share."""
    return [
        {
            "round": number,
            "instinct": rounds[number][0],
            "precision": rounds[number][1],
            "instinctShare": share(rounds[number][0], sum(rounds[number])),
        }
        for number in sorted(rounds)
    ]


def share(part: int, whole: int) -> float | None:
    """A share, or nothing when there is nothing to take a share of: nought would read as "never"."""
    return part / whole if whole else None


def could_crit(catalogue: Path) -> frozenset[str]:
    """The spells of a session's catalogue whose card prints a critical chance above zero."""
    try:
        cards = json.loads(catalogue.read_text(encoding="utf-8"))["cards"]
        return frozenset(str(card["id"]) for card in cards if float(str(card["critical"]).rstrip("%")) > 0)
    except (KeyError, TypeError, ValueError) as error:
        raise TempoError(f"{catalogue}: not a catalogue of cards with a critical chance ({error}).") from None


def acting(action: str, prefix: str) -> tuple[int, str]:
    """The acting slot and the spell of a cast's key: ``act:1:spell:pummel:v1:3`` is slot 1 and Pummel.

    A spell id is three segments (``spell:<name>:v<n>``); what follows it at the slot is the targets.
    """
    slot, *rest = action.removeprefix(prefix).split(":")
    return int(slot), ":".join(rest[:3])


@dataclass(frozen=True)
class Choice:
    """One step as the reading needs it: where it was decided, by whom, and the tempo or spell it chose."""

    match: str
    slot: str
    round: int
    decided_by: str | None
    #: The creature's slot on its seat's board, for a tempo or a cast; None for any other step.
    creature: int | None = None
    tempo: str | None = None
    spell: str | None = None

    @classmethod
    def of(cls, line: str) -> Choice:
        """A line of ``steps.jsonl``; a line that is not a step raises a ``ValueError`` or a kin of it."""
        step = json.loads(line)
        kind, action, said = str(step["kind"]), str(step["action"]), step.get("decidedBy")
        where = (
            str(step["matchId"]),
            str(step["slot"]),
            int(step["round"]),
            None if said is None else str(said),
        )
        if kind == SPEED:
            _, creature, tempo = action.split(":")
            return cls(*where, creature=int(creature), tempo=tempo)
        if kind in CASTS:
            acting_slot, spell = acting(action, CASTS[kind])
            return cls(*where, creature=acting_slot, spell=spell)
        return cls(*where)


def choices(steps: Path, session: Session) -> Iterator[Choice]:
    """Every readable step of a session, the unreadable ones counted on it."""
    for line in steps.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            yield Choice.of(line)
        except (KeyError, TypeError, ValueError):
            # A host stopped mid-write leaves its last line cut; the lines before it are still the session.
            session.unreadable += 1


def why_left_out(read: int, said: int) -> str:
    """Why a session seats nobody: it has no steps, none says who decided it, or none was a person's."""
    if not read:
        return NO_STEPS
    return NO_PERSON if said else NOBODY_SAID


def load_session(directory: Path) -> Session:
    """A session directory as the host recorded it, or as an export unzipped under ``runs/``."""
    steps, catalogue = directory / STEPS, directory / CATALOGUE
    if not steps.is_file() or not catalogue.is_file():
        raise TempoError(f"{directory}: no {STEPS} and {CATALOGUE} here; is it a recorded session?")
    crits = could_crit(catalogue)
    session = Session(directory.name)
    seats: dict[tuple[str, str], Seat] = {}
    # The tempo a person chose, by match, seat, round and the creature's slot on that seat's board.
    tempos: dict[tuple[str, str, int, int | None], str] = {}
    read = said = 0
    for choice in choices(steps, session):
        read += 1
        said += choice.decided_by is not None
        if not decided_by_a_person(choice.decided_by):
            continue
        # A person's pick or pass seats them too: a seat with no tempo taken is a seat, not a bot's.
        key = (choice.slot, str(choice.decided_by))
        seat = seats.setdefault(key, Seat(session.name, *key))
        where = (choice.match, choice.slot, choice.round, choice.creature)
        if choice.tempo is not None:
            tempos[where] = choice.tempo
            seat.rounds[choice.round][0 if choice.tempo == INSTINCT else 1] += 1
        elif choice.spell in crits:
            seat.cast(tempos.get(where))
    session.seats = [seats[key] for key in sorted(seats)]
    session.nobody_said = read - said
    if not session.seats:
        session.left_out = why_left_out(read, said)
    return session


def read_tempo(sessions: Iterable[Session]) -> dict:
    """Every seat a person played, summed as an evaluation sums a side, and each seat beside the sum."""
    sessions = list(sessions)
    seats = [seat for session in sessions for seat in session.seats]
    rounds: dict[int, list[int]] = defaultdict(lambda: [0, 0])
    for seat in seats:
        for number, (instinct, precision) in seat.rounds.items():
            rounds[number][0] += instinct
            rounds[number][1] += precision
    instinct = sum(seat.instinct for seat in seats)
    precision = sum(seat.precision for seat in seats)
    capable = sum(seat.crit_capable_casts for seat in seats)
    at_instinct = sum(seat.crit_capable_at_instinct for seat in seats)
    return {
        "sessions": sum(1 for session in sessions if session.seats),
        "leftOut": [
            {"session": session.name, "reason": session.left_out}
            for session in sessions
            if session.left_out is not None
        ],
        "instinct": instinct,
        "precision": precision,
        "instinctShare": share(instinct, instinct + precision),
        "rounds": rounds_of(rounds),
        "critCapableCasts": capable,
        "critCapableAtInstinct": at_instinct,
        "critCapableAtInstinctShare": share(at_instinct, capable),
        "castsWithoutATempo": sum(seat.casts_without_a_tempo for seat in seats),
        "stepsNobodySaid": sum(session.nobody_said for session in sessions if session.seats),
        "names": len({seat.decided_by for seat in seats}),
        "seats": [seat.summary() for seat in seats],
    }


def format_tempo(reading: dict) -> str:
    """The sum, then the rounds, then each seat: a few people are not one player, so none hides in the sum."""

    def percent(value: float | None) -> str:
        return "-" if value is None else f"{value:.0%}"

    def tempos(row: dict) -> str:
        return f"{percent(row['instinctShare'])} ({row['instinct']} of {row['instinct'] + row['precision']})"

    def crits(row: dict) -> str:
        return (
            f"{percent(row['critCapableAtInstinctShare'])} "
            f"({row['critCapableAtInstinct']} of {row['critCapableCasts']})"
        )

    lines = [
        f"{reading['sessions']} session(s), {len(reading['seats'])} seat(s) played by a person, "
        f"under {reading['names']} name(s).",
        *(f"Left out: {left['session']} ({left['reason']})." for left in reading["leftOut"]),
        "",
        f"Creatures at Instinct: {tempos(reading)}.",
        f"Casts that could crit, made at Instinct: {crits(reading)}.",
    ]
    if reading["seats"]:
        lines.append(
            "The sums count creatures and casts, not people, and a cast could crit by its card's chance "
            "alone. No interval is given."
        )
    if reading["stepsNobodySaid"]:
        lines.append(f"{reading['stepsNobodySaid']} step(s) that do not say who decided them are left out.")
    if reading["castsWithoutATempo"]:
        lines.append(
            f"{reading['castsWithoutATempo']} cast(s) that could crit are not counted: "
            "no tempo a person chose is recorded for that creature in that round."
        )
    if reading["rounds"]:
        lines += ["", "| Round | At Instinct |", "| --- | --- |"]
        lines += [f"| {row['round']} | {tempos(row)} |" for row in reading["rounds"]]
    if reading["seats"]:
        lines += [
            "",
            "| Session | Seat | Who | At Instinct | Could crit, at Instinct |",
            "| --- | --- | --- | --- | --- |",
        ]
        lines += [
            f"| {seat['session']} | {seat['slot']} | {seat['decidedBy']} | {tempos(seat)} | {crits(seat)} |"
            for seat in reading["seats"]
        ]
    return "\n".join(lines)
