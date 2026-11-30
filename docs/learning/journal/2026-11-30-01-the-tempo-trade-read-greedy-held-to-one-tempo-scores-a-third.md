# 2026-11-30. The tempo trade read: Greedy held to one tempo scores a third against the free choice

Content `9c6b79d5`, the default rule set (3v3, spells chosen at the slot, round cap 20), engine `770cff6` with this
change. The friend's doubt of the first outside playtest, "whether giving up the critical to act first is a fair
trade" (F6 of `docs/tabletop/first-playtest-plan.md`), read before any rule moves. No rule, content or digest
changes: the benchmark digest of `9c6b79d5` stands.

Agent A is `tempo:instinct` or `tempo:precision`, Greedy whose every creature takes that tempo every round; agent
B is Greedy, which chooses (ADR 0084). Greedy against itself is the free choice on both sides, 0.500 by
construction. Greedy is seeded from the match seed, so the three samples ADR 0049 asks for are three disjoint seed
sets, fixed before the run: the 200 benchmark seeds, the 400 confirmation seeds, and seeds 1 to 200.

```bash
dotnet run --project src/DownfallArena.Cli -c Release -- evaluate --p1 tempo:instinct --p2 greedy --seeds benchmarks/benchmark-seeds.json --out runs/f6/benchmark-tempo-instinct.json
# and tempo:precision, and greedy against itself; --seeds benchmarks/confirmation-seeds.json; --seed 1 --matches 200
uv run --project learning paired runs/f6/<set>-tempo-instinct.json runs/f6/<set>-tempo-precision.json
```

| score of the held side against the free choice (95 % interval) | benchmark | confirmation | seeds 1 to 200 | minimum |
| --- | --- | --- | --- | --- |
| held to Instinct | 0.331 (0.30 to 0.37) | 0.334 (0.31 to 0.36) | 0.306 (0.27 to 0.34) | 0.306 |
| held to Precision | 0.304 (0.26 to 0.35) | 0.305 (0.28 to 0.33) | 0.286 (0.24 to 0.33) | 0.286 |
| Instinct minus Precision, paired | +0.028 (−0.03 to +0.08) | +0.029 (−0.01 to +0.07) | +0.020 (−0.03 to +0.07) | |

| the free choice | benchmark | confirmation | seeds 1 to 200 |
| --- | --- | --- | --- |
| share of Instinct, Greedy against itself | 41.9 % | 42.5 % | 42.9 % |
| casts that could crit made at Instinct | 800 of 5079 (15.8 %) | 1656 of 9867 (16.8 %) | 738 of 4884 (15.1 %) |
| share of Instinct, against a side held to Instinct | 55.1 % | 55.3 % | 55.1 % |
| share of Instinct, against a side held to Precision | 41.4 % | 41.8 % | 41.6 % |

- **The trade decides something.** On every set, a side that may not choose its tempo scores about 0.3 against the
  same agent choosing it. The free choice is worth about 17 to 21 points of score, far outside every interval. The
  plan's other outcome, "a held tempo does as well as the free choice", did not happen.
- **What a held side loses.** Greedy chooses its spell and its target knowing the tempo it took. Held, it loses the
  choice of tempo and that fit between tempo and target: the 17 to 21 points are both.
- **No set settles which tempo to hold.** Held to Instinct scores 0.02 to 0.03 above held to Precision on every
  set, but every paired interval covers zero, and each reaches +0.07 to +0.08: the data is also consistent with
  Instinct being modestly better. What wins is choosing, creature by creature and round by round.
- **The free choice uses both.** These shares describe the runs; they carry no interval, and in Greedy against
  itself the mirrored pass replays the same matches. Greedy takes Instinct for about two creatures in five: about
  half of them in rounds 1 and 2, about 30 % at round 6, near 40 % from round 7. It gives up the critical on about
  one cast in six that could have crit. Facing a side that always goes first, it goes first more (55 %); facing
  one that always waits, about as often as against itself (41 %).
- Rounds 1 and 2 read the same share on each set (49.7 %, 50.1 %, 49.8 %): the openings are alike, and Greedy reads
  them alike. The rounds after 14 hold a handful of creatures each; their shares are noise.

What it does not show:

- **A person's choice.** Greedy prices a critical by the scorer and does not price acting first (ADR 0084); a person
  may weigh either otherwise. The shares from recorded human games need games the host does not hold yet.
- **The stronger bots.** Only Greedy was held. The table seats the lookahead; `tempo:instinct:lookahead` reads it
  the same way at many times the cost.
- **Whether the trade is fair**, in the sense of the friend's doubt. Both held tempos do about as badly, and no
  set separates them. That does not show that each critical given up is paid back exactly by acting first.
