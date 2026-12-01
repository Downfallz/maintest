"""The tempos people took in recorded playtests (docs/tabletop/first-playtest-plan.md, F6)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from downfall_learning import cli
from downfall_learning.playtest_tempo import (
    NO_PERSON,
    NO_STEPS,
    NOBODY_SAID,
    TempoError,
    load_session,
    read_tempo,
)

PUMMEL = "spell:pummel:v1"
WAIT = "spell:wait:v1"
MK = "human:mk"


def step(
    kind: str, action: str, round_: int = 1, slot: str = "Player1", by: str | None = MK, match: str = "m"
) -> dict:
    """A step as the host writes it, without the observation the reading never opens."""
    return {
        "matchId": match,
        "slot": slot,
        "round": round_,
        "subPhase": "Speed" if kind == "Speed" else "Activation",
        "kind": kind,
        "candidates": [action],
        "action": action,
        "decidedBy": by,
    }


def tempo(creature: int, taken: str, **where: object) -> dict:
    return step("Speed", f"speed:{creature}:{taken}", **where)


def cast(creature: int, spell: str = PUMMEL, **where: object) -> dict:
    return step("Act", f"act:{creature}:{spell}:3", **where)


def session(root: Path, name: str, steps: list[dict], tail: str = "") -> Path:
    """A recorded session directory: its steps, and a catalogue where Pummel can crit and Wait cannot."""
    directory = root / name
    directory.mkdir()
    cards = [{"id": PUMMEL, "critical": "40%"}, {"id": WAIT, "critical": "0%"}]
    (directory / "catalogue.json").write_text(json.dumps({"cards": cards}), encoding="utf-8")
    lines = "".join(json.dumps(one) + "\n" for one in steps) + tail
    (directory / "steps.jsonl").write_text(lines, encoding="utf-8")
    return directory


def test_the_share_at_instinct_is_counted_round_by_round(tmp_path: Path) -> None:
    steps = [
        tempo(0, "Quick"),
        tempo(1, "Standard"),
        tempo(2, "Standard"),
        tempo(0, "Quick", round_=2),
        tempo(1, "Quick", round_=2),
    ]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (reading["instinct"], reading["precision"]) == (3, 2)
    assert reading["instinctShare"] == pytest.approx(0.6)
    assert [(row["round"], row["instinct"], row["precision"]) for row in reading["rounds"]] == [
        (1, 1, 2),
        (2, 2, 0),
    ]


def test_a_cast_that_could_crit_is_counted_at_the_tempo_its_creature_took(tmp_path: Path) -> None:
    steps = [tempo(0, "Quick"), tempo(1, "Standard"), cast(0), cast(1)]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (reading["critCapableCasts"], reading["critCapableAtInstinct"]) == (2, 1)
    assert reading["critCapableAtInstinctShare"] == pytest.approx(0.5)


def test_a_cast_that_cannot_crit_gives_nothing_up(tmp_path: Path) -> None:
    steps = [tempo(0, "Quick"), cast(0, WAIT)]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert reading["critCapableCasts"] == 0
    assert reading["critCapableAtInstinctShare"] is None


def test_a_tempo_belongs_to_its_round_and_its_seat(tmp_path: Path) -> None:
    """Slot 0 is each seat's own first creature, and last round's tempo says nothing of this round's cast."""
    steps = [
        tempo(0, "Quick"),
        tempo(0, "Standard", slot="Player2"),
        tempo(0, "Standard", round_=2),
        cast(0, slot="Player2"),
        cast(0, round_=2),
    ]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (reading["critCapableCasts"], reading["critCapableAtInstinct"]) == (2, 0)


def test_a_hidden_intent_is_the_cast_and_its_targets_are_not_a_second_one(tmp_path: Path) -> None:
    steps = [
        tempo(0, "Quick"),
        step("Intent", f"intent:0:{PUMMEL}"),
        step("Targets", f"targets:0:{PUMMEL}:3"),
    ]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (reading["critCapableCasts"], reading["critCapableAtInstinct"]) == (1, 1)


def test_what_a_bot_decided_is_not_read(tmp_path: Path) -> None:
    steps = [
        tempo(0, "Quick", slot="Player2", by="Greedy"),
        cast(0, slot="Player2", by="Greedy"),
        tempo(0, "Standard"),
        cast(0),
    ]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (reading["instinct"], reading["precision"]) == (0, 1)
    assert [seat["decidedBy"] for seat in reading["seats"]] == [MK]


def test_a_tempo_belongs_to_its_match(tmp_path: Path) -> None:
    """A directory can hold several matches, and creature 0 of one is not creature 0 of the next."""
    steps = [tempo(0, "Quick", match="a"), cast(0, match="b")]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (reading["critCapableCasts"], reading["castsWithoutATempo"]) == (0, 1)


def test_a_person_who_only_picked_is_a_seat_with_no_tempo(tmp_path: Path) -> None:
    steps = [step("Evolve", "evolve:0:tier:brute:v1")]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert reading["leftOut"] == []
    assert [(seat["decidedBy"], seat["instinctShare"]) for seat in reading["seats"]] == [(MK, None)]


def test_each_seat_carries_its_own_rounds(tmp_path: Path) -> None:
    steps = [tempo(0, "Quick"), tempo(0, "Standard", round_=2)]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert [(row["round"], row["instinctShare"]) for row in reading["seats"][0]["rounds"]] == [
        (1, 1.0),
        (2, 0.0),
    ]


def test_a_cast_with_no_tempo_a_person_chose_is_set_aside_and_said(tmp_path: Path) -> None:
    """The trade read is one person's tempo and then their spell; a tempo a bot took is not theirs."""
    steps = [tempo(0, "Quick", by="Greedy"), cast(0)]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert reading["critCapableCasts"] == 0
    assert reading["castsWithoutATempo"] == 1


def test_each_seat_stands_beside_the_sum(tmp_path: Path) -> None:
    a = session(tmp_path, "a", [tempo(0, "Quick"), tempo(0, "Standard", slot="Player2", by="human:jo")])
    b = session(tmp_path, "b", [tempo(0, "Quick")])

    reading = read_tempo([load_session(a), load_session(b)])

    assert reading["sessions"] == 2
    assert [(seat["session"], seat["slot"], seat["instinctShare"]) for seat in reading["seats"]] == [
        ("a", "Player1", 1.0),
        ("a", "Player2", 0.0),
        ("b", "Player1", 1.0),
    ]


def test_a_step_that_does_not_say_who_decided_it_is_left_out_and_counted(tmp_path: Path) -> None:
    steps = [tempo(0, "Quick"), tempo(1, "Quick", by=None)]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert reading["instinct"] == 1
    assert reading["stepsNobodySaid"] == 1


def test_one_person_on_both_seats_is_two_seats_under_one_name(tmp_path: Path) -> None:
    steps = [tempo(0, "Quick"), tempo(0, "Standard", slot="Player2")]

    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert (len(reading["seats"]), reading["names"]) == (2, 1)


@pytest.mark.parametrize(
    ("steps", "reason"),
    [
        ([], NO_STEPS),
        ([tempo(0, "Quick", by=None)], NOBODY_SAID),
        ([tempo(0, "Quick", by="Greedy")], NO_PERSON),
    ],
)
def test_a_session_with_nothing_a_person_decided_is_left_out_and_says_why(
    tmp_path: Path, steps: list[dict], reason: str
) -> None:
    reading = read_tempo([load_session(session(tmp_path, "a", steps))])

    assert reading["sessions"] == 0
    assert reading["leftOut"] == [{"session": "a", "reason": reason}]
    assert reading["instinctShare"] is None


def test_a_cut_last_line_is_skipped_and_counted_and_the_rest_is_read(tmp_path: Path) -> None:
    played = load_session(session(tmp_path, "a", [tempo(0, "Quick")], tail='{"kind":"Spe'))

    assert played.unreadable == 1
    assert played.seats[0].instinct == 1


def test_a_directory_that_is_not_a_session_is_refused_by_name(tmp_path: Path) -> None:
    with pytest.raises(TempoError, match=r"no steps\.jsonl"):
        load_session(tmp_path)


def test_a_catalogue_without_cards_is_refused(tmp_path: Path) -> None:
    directory = session(tmp_path, "a", [])
    (directory / "catalogue.json").write_text("{}", encoding="utf-8")

    with pytest.raises(TempoError, match="not a catalogue"):
        load_session(directory)


def test_the_command_prints_the_reading_and_writes_it(tmp_path: Path, capsys: pytest.CaptureFixture) -> None:
    a = session(tmp_path, "a", [tempo(0, "Quick"), tempo(1, "Standard"), cast(0), cast(1)], tail="{")
    b = session(tmp_path, "b", [])
    output = tmp_path / "tempo.json"

    code = cli.main(["playtest-tempo", str(a), str(b), "-o", str(output)])

    assert code == 0
    printed = capsys.readouterr()
    assert "1 session(s), 1 seat(s) played by a person, under 1 name(s)." in printed.out
    assert f"Left out: b ({NO_STEPS})." in printed.out
    assert "Creatures at Instinct: 50% (1 of 2)." in printed.out
    assert "| a | Player1 | human:mk | 50% (1 of 2) | 50% (1 of 2) |" in printed.out
    assert "1 unreadable line(s)" in printed.err
    assert json.loads(output.read_text(encoding="utf-8"))["critCapableAtInstinct"] == 1


def test_the_command_refuses_a_directory_that_is_not_a_session(tmp_path: Path) -> None:
    assert cli.main(["playtest-tempo", str(tmp_path)]) == 1
