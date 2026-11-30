using DownfallArena.Application.Agents;
using DownfallArena.Application.Learning;
using DownfallArena.Application.Simulation;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Resources;

namespace DownfallArena.Application.Evaluation;

/// <summary>
/// Plays every seed twice with the agents swapped, which cancels the first-mover advantage of player 1, and
/// reports each agent over the seed pairs. Combat rates come from a <see cref="CombatStatsRecorder"/> when one
/// listens to the matches; without it they read zero. The casts that could crit are told apart with the content
/// when it is given; without it the tempo reading counts the tempos alone.
/// </summary>
public sealed class EvaluationRunner(BatchRunner batches, CombatStatsRecorder? combat = null, IGameResources? resources = null)
{
    public Task<EvaluationResult> RunAsync(EvaluationScenario scenario, RunStamp stamp, CancellationToken cancellationToken = default) =>
        RunAsync(scenario, stamp, progress: null, cancellationToken);

    /// <summary>
    /// Plays the evaluation and reports to <paramref name="progress"/> each time a match ends. Both seatings
    /// are played side by side rather than one after the other, so that what has been played at any moment is
    /// spread over both seats: a run read halfway is then a smaller sample of the same question, not the first
    /// seat alone. Every match draws from its own seed, so the scheduling changes nothing a match does.
    /// </summary>
    public async Task<EvaluationResult> RunAsync(EvaluationScenario scenario, RunStamp stamp, IProgress<EvaluationProgress>? progress, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(scenario);
        ArgumentNullException.ThrowIfNull(stamp);
        ArgumentOutOfRangeException.ThrowIfZero(scenario.Seeds.Count);

        var aFirst = new IntentCounter(resources);
        var bFirst = new IntentCounter(resources);
        var tally = new ProgressTally(scenario.Seeds.Count * 2, progress);
        // One bound for both seatings: two batches each allowed the runner's parallelism would play twice that.
        using var gate = new SemaphoreSlim(batches.MaxParallelism);
        var firstRun = batches.RunAsync(Batch(scenario, scenario.AgentA, scenario.AgentB), aFirst, result => tally.Played(result, PlayerSlot.Player1), gate, cancellationToken);
        var secondRun = batches.RunAsync(Batch(scenario, scenario.AgentB, scenario.AgentA), bFirst, result => tally.Played(result, PlayerSlot.Player2), gate, cancellationToken);
        await Task.WhenAll(firstRun, secondRun);
        var first = await firstRun;
        var second = await secondRun;
        var pairs = scenario.Seeds.Select((seed, index) => new SeedPair(seed, first.Results[index], second.Results[index])).ToList();
        var all = first.Results.Concat(second.Results).ToList();

        // In self-play the second batch is a replay of the first, so its sides are the same sides again.
        // Counting them would double the sample the spell table's confidence rests on without adding a
        // single independent observation.
        var selfPlay = string.Equals(scenario.AgentA.ToString(), scenario.AgentB.ToString(), StringComparison.Ordinal);
        List<(IReadOnlyList<MatchResult> Results, IntentCounter Counter)> counted = selfPlay
            ? [(first.Results, aFirst)]
            : [(first.Results, aFirst), (second.Results, bFirst)];

        return new EvaluationResult
        {
            Stamp = stamp,
            AgentA = Report(scenario.AgentA.ToString(), pairs, pair => pair.WinsOfA, pair => pair.ScoreOfA, pair => pair.RemainingHealthOfA, Usage(aFirst, PlayerSlot.Player1, bFirst, PlayerSlot.Player2), Combat(pairs, PlayerSlot.Player1, PlayerSlot.Player2)) with
            {
                Tempo = aFirst.TemposOf(PlayerSlot.Player1).Plus(bFirst.TemposOf(PlayerSlot.Player2)),
            },
            AgentB = Report(scenario.AgentB.ToString(), pairs, pair => pair.WinsOfB, pair => 1 - pair.ScoreOfA, pair => pair.RemainingHealthOfB, Usage(bFirst, PlayerSlot.Player1, aFirst, PlayerSlot.Player2), Combat(pairs, PlayerSlot.Player2, PlayerSlot.Player1)) with
            {
                Tempo = bFirst.TemposOf(PlayerSlot.Player1).Plus(aFirst.TemposOf(PlayerSlot.Player2)),
            },
            Matches = all.Count,
            Draws = all.Count(result => result.Outcome.IsDraw),
            AverageRounds = all.Average(result => result.Rounds),
            RoundCapShare = (double)all.Count(result => result.Outcome.Reason == MatchEndReason.RoundCap) / all.Count,
            SelfPlay = selfPlay,
            SpellOutcomes = SpellOutcomes(counted, combat),
            Pairs = pairs,
        };
    }

    /// <summary>
    /// Every spell against the outcomes of the sides that declared it, and what its casts did. This is the
    /// content signal rather than the agent one: it says which spells the winning side was holding and leaning
    /// on, which is what tuning a number moves. Each batch brings its own results and the counter that watched
    /// them, so a batch that adds no independent sides is simply not passed in.
    /// </summary>
    private static List<SpellOutcome> SpellOutcomes(
        IReadOnlyList<(IReadOnlyList<MatchResult> Results, IntentCounter Counter)> counted,
        CombatStatsRecorder? combat)
    {
        var outcomes = counted
            .SelectMany(batch => batch.Results)
            .ToDictionary(result => result.MatchId, result => result.Outcome);
        var tally = new Dictionary<string, Tally>(StringComparer.Ordinal);

        foreach (var (match, slot, usage) in counted.SelectMany(batch => batch.Counter.Sides()))
        {
            if (!outcomes.TryGetValue(match, out var outcome))
            {
                continue;
            }

            var won = !outcome.IsDraw && outcome.Winner == slot;
            var effects = combat?.SpellsOf(match, slot);
            foreach (var (spell, intents) in usage)
            {
                var current = tally.GetValueOrDefault(spell) ?? new Tally();
                current.Intents += intents;
                current.Sides++;
                current.Wins += won ? 1 : 0;
                current.Losses += !outcome.IsDraw && outcome.Winner != slot ? 1 : 0;
                current.Draws += outcome.IsDraw ? 1 : 0;

                var cast = effects?.GetValueOrDefault(spell) ?? SpellEffects.None;
                current.Effects = current.Effects.Plus(cast);
                current.ResolvedWhenWon += won ? cast.Resolved : 0;
                tally[spell] = current;
            }
        }

        return
        [
            .. tally
                .Select(entry => new SpellOutcome
                {
                    Spell = entry.Key,
                    Intents = entry.Value.Intents,
                    Sides = entry.Value.Sides,
                    Wins = entry.Value.Wins,
                    Losses = entry.Value.Losses,
                    Draws = entry.Value.Draws,
                    ResolvedWhenWon = entry.Value.ResolvedWhenWon,
                }.With(entry.Value.Effects))
                .OrderByDescending(outcome => outcome.Score)
                .ThenByDescending(outcome => outcome.Sides)
                .ThenBy(outcome => outcome.Spell, StringComparer.Ordinal),
        ];
    }

    /// <summary>The running count an evaluation reports, kept safe for matches that end on several threads.</summary>
    private sealed class ProgressTally(int total, IProgress<EvaluationProgress>? progress)
    {
        private readonly Lock _gate = new();
        private int _played;
        private int _winsOfA;
        private int _winsOfB;
        private int _draws;

        /// <summary>One match ended, with agent A in <paramref name="seatOfA"/>.</summary>
        public void Played(MatchResult result, PlayerSlot seatOfA)
        {
            if (progress is null)
            {
                return;
            }

            lock (_gate)
            {
                _played++;
                if (result.Outcome.IsDraw)
                {
                    _draws++;
                }
                else if (result.Outcome.Winner == seatOfA)
                {
                    _winsOfA++;
                }
                else
                {
                    _winsOfB++;
                }

                // Reported under the same lock the count was taken under, so reports arrive in count order.
                progress.Report(new EvaluationProgress(_played, total, _winsOfA, _winsOfB, _draws));
            }
        }
    }

    /// <summary>One spell's running totals while the sides are walked.</summary>
    private sealed class Tally
    {
        public int Intents { get; set; }

        public int Sides { get; set; }

        public int Wins { get; set; }

        public int Losses { get; set; }

        public int Draws { get; set; }

        public int ResolvedWhenWon { get; set; }

        public SpellEffects Effects { get; set; } = SpellEffects.None;
    }

    private static SimulationScenario Batch(EvaluationScenario scenario, AgentSpec player1, AgentSpec player2) => new()
    {
        RuleSet = scenario.RuleSet,
        Player1Roster = scenario.Roster,
        Player2Roster = scenario.Roster,
        Player1Agent = player1,
        Player2Agent = player2,
        Matches = scenario.Seeds.Count,
        Seeds = scenario.Seeds,
    };

    private static AgentReport Report(
        string agent,
        IReadOnlyList<SeedPair> pairs,
        Func<SeedPair, int> wins,
        Func<SeedPair, double> score,
        Func<SeedPair, int> health,
        IReadOnlyDictionary<string, int> usage,
        CombatStats combat)
    {
        var totalWins = pairs.Sum(wins);
        return new AgentReport
        {
            Agent = agent,
            Wins = totalWins,
            WinRate = PairedStatistics.Interval([.. pairs.Select(pair => wins(pair) / 2.0)]),
            Score = PairedStatistics.Interval([.. pairs.Select(score)]),
            AverageRemainingHealth = pairs.Average(pair => health(pair) / 2.0),
            SpellUsage = usage,
            SpellEntropy = PairedStatistics.Entropy(usage.Values),
            Actions = combat.Actions,
            Fizzles = combat.Fizzles,
            Criticals = combat.Criticals,
        };
    }

    private static Dictionary<string, int> Usage(IntentCounter firstBatch, PlayerSlot slotInFirst, IntentCounter secondBatch, PlayerSlot slotInSecond)
    {
        var usage = new Dictionary<string, int>(firstBatch.UsageOf(slotInFirst), StringComparer.Ordinal);
        foreach (var (spell, count) in secondBatch.UsageOf(slotInSecond))
        {
            usage[spell] = usage.GetValueOrDefault(spell) + count;
        }

        // By spell id: the merge appends whatever the second batch saw and the first did not, so the order
        // would otherwise depend on which spells came up in which pass. This dictionary is what the report
        // serializes.
        return usage.OrderBy(entry => entry.Key, StringComparer.Ordinal)
            .ToDictionary(entry => entry.Key, entry => entry.Value, StringComparer.Ordinal);
    }

    private CombatStats Combat(IReadOnlyList<SeedPair> pairs, PlayerSlot slotWhenAFirst, PlayerSlot slotWhenBFirst)
    {
        var stats = new CombatStats(0, 0, 0);
        if (combat is null)
        {
            return stats;
        }

        foreach (var pair in pairs)
        {
            stats = stats.Plus(combat.Of(pair.AFirst.MatchId, slotWhenAFirst)).Plus(combat.Of(pair.BFirst.MatchId, slotWhenBFirst));
        }

        return stats;
    }
}
