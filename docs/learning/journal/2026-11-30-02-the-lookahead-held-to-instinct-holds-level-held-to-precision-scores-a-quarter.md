# 2026-11-30. The lookahead held to Instinct holds level with the free choice, held to Precision scores a quarter

Content `9c6b79d5`, the default rule set (3v3, spells chosen at the slot, round cap 20), engine `18131f7`. Two of
the three readings [the first entry of the day](2026-11-30-01-the-tempo-trade-read-greedy-held-to-one-tempo-scores-a-third.md)
left open (#1328, F6 of `docs/tabletop/first-playtest-plan.md`): the tempo trade read on the lookahead, and
Instinct against Precision on Greedy over the three seed sets pooled. No rule, content, agent or digest changes:
the benchmark digest of `9c6b79d5` stands.

The seed sets are the first entry's, fixed before it ran: the 200 benchmark seeds, the 400 confirmation seeds, and
seeds 1 to 200. They share no seed, so the pool is 800 seeds. The lookahead is the built-in one (`lookahead`), and
it is deterministic for a seed, so the three samples ADR 0049 asks for are again the three sets.

```bash
dotnet run --project src/DownfallArena.Cli -c Release -- evaluate --p1 tempo:instinct:lookahead --p2 lookahead --seeds benchmarks/benchmark-seeds.json --out runs/f6/benchmark-la-instinct.json
# and tempo:precision:lookahead; --seeds benchmarks/confirmation-seeds.json; --seed 1 --matches 200
uv run --project learning paired runs/f6/<set>-la-instinct.json runs/f6/<set>-la-precision.json
# Greedy, pooled: the three sets' seeds in one file, one evaluation an agent
dotnet run --project src/DownfallArena.Cli -c Release -- evaluate --p1 tempo:instinct --p2 greedy --seeds runs/f6/pooled-seeds.json --out runs/f6/pooled-tempo-instinct.json
uv run --project learning paired runs/f6/pooled-tempo-instinct.json runs/f6/pooled-tempo-precision.json
```

## The lookahead

Agent A is `tempo:instinct:lookahead` or `tempo:precision:lookahead`, agent B is `lookahead`, which
chooses its own tempo: the free choice below. No match was drawn.

| score of the held side against the free choice (95 % interval) | benchmark | confirmation | seeds 1 to 200 | minimum |
| --- | --- | --- | --- | --- |
| held to Instinct | 0.463 (0.42 to 0.51) | 0.509 (0.48 to 0.54) | 0.488 (0.44 to 0.53) | 0.463 |
| held to Precision | 0.270 (0.23 to 0.31) | 0.238 (0.21 to 0.26) | 0.265 (0.23 to 0.30) | 0.238 |
| Instinct minus Precision, paired | +0.193 (+0.13 to +0.25) | +0.271 (+0.23 to +0.31) | +0.223 (+0.17 to +0.28) | +0.193 |

| the free choice | benchmark | confirmation | seeds 1 to 200 |
| --- | --- | --- | --- |
| share of Instinct, against a side held to Instinct | 53.7 % | 53.6 % | 53.2 % |
| share of Instinct, against a side held to Precision | 53.8 % | 53.2 % | 52.9 % |
| casts that could crit made at Instinct, against a side held to Instinct | 705 of 4006 (17.6 %) | 1357 of 7913 (17.1 %) | 739 of 4110 (18.0 %) |
| casts that could crit made at Instinct, against a side held to Precision | 726 of 3929 (18.5 %) | 1591 of 8094 (19.7 %) | 819 of 4050 (20.2 %) |

- **The lookahead does not read the trade as Greedy does.** Greedy held to either tempo scored about 0.3. The
  lookahead held to Precision does as badly or worse, 0.24 to 0.27; held to Instinct it scores 0.46 to 0.51, and
  every set's interval covers one half.
- **Held to Instinct, no loss is shown, and a small one is not ruled out.** The three sets read 0.463, 0.509 and
  0.488, on both sides of one half. The lowest interval reaches down to 0.42: a loss of up to 8 points on a set is
  within the data. "Always act first costs the lookahead nothing" is not shown; "it costs far less than always
  waiting" is.
- **Held to Precision loses on every set**, 23 to 26 points under one half, and Instinct is above Precision by 19
  to 27 points, seed by seed, every interval far from zero. For the lookahead, the two held tempos are
  clearly apart on all three sets: never acting first is what costs.
- **The free choice takes Instinct a little more than half the time, whoever it faces**: about 53 % against a
  side held to Instinct and against one held to Precision. Greedy's share followed its opponent's tempo (55 % and
  42 %, first entry); the lookahead's does not. The lookahead takes Instinct on 17 to 20 % of the casts that could
  have crit, and those casts give up their critical. These shares describe the runs and carry no interval.
- The lookahead against itself was played on the benchmark seeds only, for the shares (the score is 0.500 by
  construction): it took Instinct 54.4 % of the time, and made 682 of 3542 casts that could crit at Instinct
  (19.3 %).

## Instinct against Precision on Greedy, pooled

Agent A is `tempo:instinct` or `tempo:precision`, agent B is Greedy, on the 800 seeds in one evaluation each. Each
set's scores inside the pool are the first entry's to the third decimal: the pool is the same matches, read
together, and not a new sample. Of the 1600 matches of each evaluation, 3 were drawn with Instinct held and 2
with Precision held; a drawn match scores one half.

| on 800 seeds (95 % interval) | score against the free choice |
| --- | --- |
| held to Instinct | 0.327 (0.31 to 0.34) |
| held to Precision | 0.300 (0.28 to 0.32) |
| Instinct minus Precision, paired | +0.027 (+0.00005 to +0.053) |

- **The pool does not settle it.** The interval's low end is +0.00005: the difference is 1.963 standard errors
  from zero, and the interval is cut at 1.960. `paired` prints "clear of zero" for any low end above zero. This
  one is too close to quote that way.
- **The question was asked after the data was seen.** The pool was read because each of the three sets leaned to
  Instinct. A reading chosen for a sign already seen is worth less than its interval says, and this one had no
  margin to give up.
- **What the pool does say** is the size: on Greedy, holding Instinct rather than Precision is worth between
  nothing and 5 points. Either held tempo scores 17 and 20 points under one half on the pool: choosing is worth
  far more than which tempo is held.

## What it does not show

- **That the lookahead searches the tempo.** It does not search it: its tempo is the one-step rule Greedy
  uses (`LookaheadAgent.DecideSpeed`), which does not price acting first (ADR 0084). What the lookahead plays out
  is the round after the tempos are taken. So "held to Instinct holds level with the free choice" compares always
  acting first with Greedy's tempo rule, applied to the lookahead's boards. It does not compare it with a tempo
  chosen by playing the round out. An agent that searched its tempo could do better than both.
- **That Instinct is the better tempo in the game.** The two bots read the tempos differently: on Greedy the
  two held tempos are close, on the lookahead they are 19 to 27 points apart. The reading belongs to the agent.
  The lookahead plays each move by how the round ends, and a creature that acts first shapes more of the round.
  That may be why acting first pays off for the lookahead and not for Greedy. Nothing here tests it.
- **Whether the trade is fair**, in the sense of the friend's doubt. A side held to Instinct, which never
  crits, keeps level with the lookahead. A side held to Precision, which keeps its critical, loses. That leans against "giving up the critical
  costs too much" for this bot, and says nothing of a person's weighing.
- **A person's choice.** The shares from recorded human games need games the host does not hold yet (#1328 stays
  open for them).
- **Other lookaheads.** Only the built-in `lookahead` was held: no weights file of a rung (`lookahead-55`), no
  `lookahead:4x4`.
