using DownfallArena.Application.Agents;
using DownfallArena.Application.Evaluation;
using DownfallArena.Application.Learning;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;

namespace DownfallArena.Application.Tests.Evaluation;

public sealed class EvaluationRunnerTests
{
    private static readonly RuleSet Rules = MatchStore.TwoOnTwo(roundCap: 6);

    /// <summary>Seeds on which the random agents declare at least one spell on every side.</summary>
    private static readonly int[] EverySideSeeds = [1, 2, 3, 5];
    private static readonly RunStamp Stamp = RunStamp.Create(new EngineVersion("abc123def456", false), TestContent.Resources, Rules, FeatureSchema.Build(TestContent.Resources, Rules), "Random", "Random", 1);

    [Fact]
    public async Task Every_seed_is_played_twice_with_the_agents_swapped()
    {
        var evaluation = await EvaluateAsync([11, 12, 13], withCombat: true);

        evaluation.Matches.ShouldBe(6);
        evaluation.Pairs.Select(pair => pair.Seed).ShouldBe([11, 12, 13]);
        evaluation.Pairs.ShouldAllBe(pair => pair.AFirst.Seed == pair.Seed && pair.BFirst.Seed == pair.Seed);
        evaluation.Pairs.ShouldAllBe(pair => pair.AFirst.MatchId != pair.BFirst.MatchId);
        evaluation.Pairs.ShouldAllBe(pair => pair.WinsOfA + pair.WinsOfB + pair.Draws == 2);
        (evaluation.AgentA.Wins + evaluation.AgentB.Wins + evaluation.Draws).ShouldBe(6);
        evaluation.AverageRounds.ShouldBeInRange(1, 6);
        evaluation.RoundCapShare.ShouldBeInRange(0, 1);
        evaluation.Stamp.ShouldBe(Stamp);
        evaluation.AgentA.Agent.ShouldBe("Random");
    }

    [Fact]
    public async Task Reports_carry_the_paired_interval_the_spell_usage_and_the_combat_rates()
    {
        var evaluation = await EvaluateAsync([1, 2, 3, 4], withCombat: true);

        foreach (var report in new[] { evaluation.AgentA, evaluation.AgentB })
        {
            report.WinRate.Mean.ShouldBe(report.Wins / 8.0, 1e-9);
            report.WinRate.Low.ShouldBeLessThanOrEqualTo(report.WinRate.Mean);
            report.WinRate.High.ShouldBeGreaterThanOrEqualTo(report.WinRate.Mean);
            report.SpellUsage.ShouldNotBeEmpty();
            report.SpellUsage.Values.Sum().ShouldBeGreaterThan(0);
            report.SpellEntropy.ShouldBeGreaterThanOrEqualTo(0);
            report.Actions.ShouldBeGreaterThan(0);
            report.Fizzles.ShouldBeLessThanOrEqualTo(report.Actions);
            report.Criticals.ShouldBeLessThanOrEqualTo(report.Actions);
            report.AverageRemainingHealth.ShouldBeGreaterThanOrEqualTo(0);
        }

        (evaluation.AgentA.Score.Mean + evaluation.AgentB.Score.Mean).ShouldBe(1, 1e-9);
        evaluation.AgentA.SpellUsage.Values.Sum().ShouldBe(evaluation.AgentA.Actions, "every declared intent resolves once, fizzled or not");
    }

    /// <summary>
    /// ADR 0110. Under a rule set that declares no intent, the spell a side chose at its slot is counted as a
    /// declared one is. Every chosen action resolves exactly once there -- a slot that cannot act is skipped,
    /// not fizzled -- so each agent's usage adds up to its actions.
    /// </summary>
    [Fact]
    public async Task Under_activation_declaration_the_spells_chosen_at_the_slot_are_counted()
    {
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);
        var store = new MatchStore();
        var combat = new CombatStatsRecorder(store.Repository);
        var runner = new EvaluationRunner(Handlers.Runner(store.WorkflowWith(combat), new TestRandomFactory()), combat);
        var stamp = RunStamp.Create(new EngineVersion("abc123def456", false), TestContent.Resources, rules, FeatureSchema.Build(TestContent.Resources, rules), "Greedy", "Random", 1);
        var scenario = new EvaluationScenario { RuleSet = rules, Roster = MatchStore.Roster(rules), AgentA = AgentSpec.Greedy, AgentB = AgentSpec.Random, Seeds = [1, 2] };

        var evaluation = await runner.RunAsync(scenario, stamp, TestContext.Current.CancellationToken);

        evaluation.AgentA.SpellUsage.Values.Sum().ShouldBeGreaterThan(0);
        evaluation.AgentA.SpellUsage.Values.Sum().ShouldBe(evaluation.AgentA.Actions);
        evaluation.AgentB.SpellUsage.Values.Sum().ShouldBe(evaluation.AgentB.Actions);
        evaluation.SpellOutcomes.ShouldNotBeEmpty();
    }

    /// <summary>
    /// F6 of docs/tabletop/first-playtest-plan.md: a side held to Instinct takes it every round and makes every cast
    /// that could crit at Instinct; a side held to Precision never does; the free agent's reading adds up to its
    /// own tempos. The test content gives every creature a chance of its own, so every cast could crit.
    /// </summary>
    [Theory]
    [InlineData("tempo:instinct")]
    [InlineData("tempo:precision")]
    public async Task The_tempo_reading_counts_each_round_and_the_casts_that_could_crit_made_at_instinct(string held)
    {
        var store = new MatchStore();
        var resources = TestContent.Resources;
        var runner = new EvaluationRunner(Handlers.Runner(store.Workflow, new TestRandomFactory()), resources: resources);
        var scenario = new EvaluationScenario { RuleSet = Rules, Roster = MatchStore.Roster(Rules), AgentA = AgentSpec.Parse(held), AgentB = AgentSpec.Greedy, Seeds = [1, 2, 3] };

        var evaluation = await runner.RunAsync(scenario, Stamp, TestContext.Current.CancellationToken);

        var tempo = evaluation.AgentA.Tempo;
        var instinct = held.EndsWith("instinct", StringComparison.Ordinal);
        tempo.Rounds.ShouldNotBeEmpty();
        tempo.Rounds.Select(round => round.Round).ShouldBe(tempo.Rounds.Select(round => round.Round).Order());
        (instinct ? tempo.Precision : tempo.Instinct).ShouldBe(0);
        tempo.CritCapableCasts.ShouldBe(evaluation.AgentA.SpellUsage.Values.Sum());
        tempo.CritCapableAtInstinct.ShouldBe(instinct ? tempo.CritCapableCasts : 0);
        tempo.InstinctShare.ShouldBe(instinct ? 1 : 0);
        var free = evaluation.AgentB.Tempo;
        (free.Instinct + free.Precision).ShouldBeGreaterThan(0);
        free.CritCapableAtInstinct.ShouldBeLessThanOrEqualTo(free.CritCapableCasts);
    }

    /// <summary>Without the content, nothing says what could crit: the tempos are counted, the casts are not.</summary>
    [Fact]
    public async Task Without_the_content_the_tempo_reading_counts_no_cast()
    {
        var evaluation = await EvaluateAsync([1, 2], withCombat: false);

        (evaluation.AgentA.Tempo.Instinct + evaluation.AgentA.Tempo.Precision).ShouldBeGreaterThan(0);
        evaluation.AgentA.Tempo.CritCapableCasts.ShouldBe(0);
    }

    [Fact]
    public async Task Without_a_combat_listener_the_rates_read_zero()
    {
        var evaluation = await EvaluateAsync([1, 2], withCombat: false);

        evaluation.AgentA.Actions.ShouldBe(0);
        evaluation.AgentA.FizzleRate.ShouldBe(0);
        evaluation.AgentA.CriticalRate.ShouldBe(0);
    }

    [Fact]
    public async Task The_same_seeds_give_the_same_digest_twice()
    {
        var first = BenchmarkDigest.Of(await EvaluateAsync([5, 6, 7], withCombat: false));
        var second = BenchmarkDigest.Of(await EvaluateAsync([5, 6, 7], withCombat: false));

        first.DifferencesFrom(second).ShouldBeEmpty();
        first.Entries.Count.ShouldBe(6);
    }

    /// <summary>
    /// A long evaluation reports each match as it ends, so it can be read before it is over: one report a match,
    /// counted in order, the last one the whole evaluation.
    /// </summary>
    [Fact]
    public async Task Every_match_is_reported_as_it_ends_and_the_last_report_is_the_whole_evaluation()
    {
        var store = new MatchStore();
        var runner = new EvaluationRunner(Handlers.Runner(store.Workflow, new TestRandomFactory()));
        var reports = new List<EvaluationProgress>();

        var evaluation = await runner.RunAsync(Scenario([1, 2, 3]), Stamp, new Recorded(reports), TestContext.Current.CancellationToken);

        reports.Select(report => report.Played).ShouldBe([1, 2, 3, 4, 5, 6]);
        reports.ShouldAllBe(report => report.Total == 6 && report.WinsOfA + report.WinsOfB + report.Draws == report.Played);
        reports[^1].WinsOfA.ShouldBe(evaluation.AgentA.Wins);
        reports[^1].WinsOfB.ShouldBe(evaluation.AgentB.Wins);
        reports[^1].Draws.ShouldBe(evaluation.Draws);
    }

    /// <summary>Keeps every report on the thread that made it, as the console does.</summary>
    private sealed class Recorded(List<EvaluationProgress> reports) : IProgress<EvaluationProgress>
    {
        public void Report(EvaluationProgress value) => reports.Add(value);
    }

    [Fact]
    public async Task Invalid_inputs_are_rejected()
    {
        var store = new MatchStore();
        var runner = new EvaluationRunner(Handlers.Runner(store.Workflow, new TestRandomFactory()));

        await Should.ThrowAsync<ArgumentNullException>(() => runner.RunAsync(null!, Stamp, TestContext.Current.CancellationToken));
        await Should.ThrowAsync<ArgumentNullException>(() => runner.RunAsync(Scenario([1]), null!, TestContext.Current.CancellationToken));
        await Should.ThrowAsync<ArgumentOutOfRangeException>(() => runner.RunAsync(Scenario([]), Stamp, TestContext.Current.CancellationToken));
    }

    /// <summary>
    /// A spell every side declares sits at one half by construction: it is on the winning side and the losing
    /// side of every match. That is the reading the table rests on — one half means no signal. Random agents
    /// declare a spell on every side only on some seeds, and these are ones where they do: seed 4 stopped being
    /// one when ties started rolling a d20 (ADR 0063), since the rolls draw on the match's random source.
    /// </summary>
    [Fact]
    public async Task A_spell_every_side_declares_scores_one_half()
    {
        var evaluation = await EvaluateAsync(EverySideSeeds, withCombat: true);

        var everywhere = evaluation.SpellOutcomes.Where(outcome => outcome.Sides == SidesOf(evaluation)).ToList();

        everywhere.ShouldNotBeEmpty("a starting spell is declared by every side");
        everywhere.ShouldAllBe(outcome => outcome.Score == 0.5);
    }

    /// <summary>
    /// In self-play the mirrored pass replays the same matches, so counting both would double every side
    /// without adding one independent observation — and the sample is what the table's confidence rests on.
    /// </summary>
    [Fact]
    public async Task Self_play_counts_the_replayed_matches_once()
    {
        var seeds = EverySideSeeds;

        var evaluation = await EvaluateAsync(seeds, withCombat: true);

        evaluation.SelfPlay.ShouldBeTrue();
        evaluation.Matches.ShouldBe(seeds.Length * 2, "both batches are played");
        var everywhere = evaluation.SpellOutcomes.Where(outcome => outcome.Score == 0.5 && outcome.Sides == SidesOf(evaluation)).ToList();
        everywhere.ShouldNotBeEmpty();
        everywhere.ShouldAllBe(outcome => outcome.Sides == seeds.Length * 2, "one side per player of each seed, not of each replay");
        evaluation.SpellOutcomes.ShouldAllBe(outcome => outcome.Sides <= seeds.Length * 2);
    }

    /// <summary>The most sides a spell can be declared by: one per player of each independent match.</summary>
    private static int SidesOf(EvaluationResult evaluation) =>
        evaluation.SelfPlay ? evaluation.Matches : evaluation.Matches * 2;

    [Fact]
    public async Task Every_spell_outcome_accounts_for_each_side_that_declared_it()
    {
        var evaluation = await EvaluateAsync([5, 6, 7], withCombat: true);

        evaluation.SpellOutcomes.ShouldNotBeEmpty();
        foreach (var outcome in evaluation.SpellOutcomes)
        {
            outcome.Sides.ShouldBe(outcome.Wins + outcome.Losses + outcome.Draws);
            outcome.Sides.ShouldBeGreaterThan(0);
            outcome.Intents.ShouldBeGreaterThanOrEqualTo(outcome.Sides, "a side that declared it cast it at least once");
            outcome.Score.ShouldBeInRange(0, 1);
            outcome.IntentsPerSide.ShouldBe((double)outcome.Intents / outcome.Sides, 1e-9);
        }

        evaluation.SpellOutcomes.Select(outcome => outcome.Score).ShouldBeInOrder(SortDirection.Descending);
    }

    /// <summary>
    /// The agent reports count every match played; the spell table counts every match that is evidence. In
    /// self-play those differ by exactly the replayed batch, which is the whole point of dropping it.
    /// </summary>
    [Fact]
    public async Task The_spell_table_counts_the_intents_of_the_matches_it_treats_as_evidence()
    {
        var evaluation = await EvaluateAsync([8, 9], withCombat: true);

        var fromReports = evaluation.AgentA.SpellUsage.Values.Sum() + evaluation.AgentB.SpellUsage.Values.Sum();
        var fromTable = evaluation.SpellOutcomes.Sum(outcome => outcome.Intents);

        evaluation.SelfPlay.ShouldBeTrue();
        fromTable.ShouldBe(fromReports / 2, "self-play replays each match once more, and the table counts it once");
        (fromReports % 2).ShouldBe(0, "the replay declares exactly what the first pass declared");
    }

    /// <summary>
    /// Two agents of the same spec are seeded alike, so the mirrored pass replays the same matches. The result
    /// says so, because the even split that follows is arithmetic rather than a measurement.
    /// </summary>
    [Fact]
    public async Task An_evaluation_of_an_agent_against_itself_is_flagged_as_self_play()
    {
        var evaluation = await EvaluateAsync([1, 2, 3], withCombat: true);

        // The score, which counts a draw as half, is what self-play pins at one half; the win rate only matches
        // across the two sides, since a seed that draws both its matches gives neither side a win.
        evaluation.SelfPlay.ShouldBeTrue();
        evaluation.AgentA.Score.Mean.ShouldBe(0.5, 1e-9);
        evaluation.AgentB.Score.Mean.ShouldBe(0.5, 1e-9);
        evaluation.AgentA.WinRate.Mean.ShouldBe(evaluation.AgentB.WinRate.Mean, 1e-9);
        evaluation.AgentA.SpellUsage.ShouldBe(evaluation.AgentB.SpellUsage);
    }

    [Fact]
    public async Task What_a_spell_did_is_counted_beside_how_often_it_was_chosen()
    {
        var evaluation = await EvaluateAsync([5, 6, 7], withCombat: true);

        foreach (var outcome in evaluation.SpellOutcomes)
        {
            (outcome.Resolved + outcome.Fizzled).ShouldBeLessThanOrEqualTo(
                outcome.Intents,
                "a declaration can go unresolved when the creature dies before acting, never the other way round");
            outcome.ResolvedWhenWon.ShouldBeLessThanOrEqualTo(outcome.Resolved);
            outcome.ResolveRate.ShouldBeInRange(0, 1);
            outcome.CastShareWhenWon.ShouldBeInRange(0, 1);
        }

        evaluation.SpellOutcomes.Sum(outcome => outcome.Resolved).ShouldBeGreaterThan(0, "the run resolved something");
        evaluation.SpellOutcomes.Sum(outcome => outcome.Damage).ShouldBeGreaterThan(0, "and something landed");

        // The test content's Slam stuns, Rend bleeds and Guard buffs, so a run that casts them proves each
        // condition kind reaches its own column rather than all of them landing in one.
        var conditions = evaluation.SpellOutcomes.Sum(outcome => outcome.Stuns + outcome.Bleeds + outcome.DefenseBuffs);
        conditions.ShouldBeGreaterThan(0, "the content's conditions are counted, not dropped");
    }

    /// <summary>
    /// The table's totals are the combat recorder's totals for the matches it treats as evidence, which is what
    /// makes "what this spell did" the same quantity the fizzle rate is computed from.
    /// </summary>
    [Fact]
    public async Task The_casts_the_table_counts_are_the_casts_the_agent_reports()
    {
        var evaluation = await EvaluateAsync([5, 6, 7], withCombat: true);

        var fromTable = evaluation.SpellOutcomes.Sum(outcome => outcome.Resolved + outcome.Fizzled);
        var fromReports = evaluation.AgentA.Actions + evaluation.AgentB.Actions;

        evaluation.SelfPlay.ShouldBeTrue();
        fromTable.ShouldBe(fromReports / 2, "self-play replays each match once more, and the table counts it once");
    }

    /// <summary>
    /// Every count <see cref="SpellEffects"/> holds reaches the column of its own name. The copy is eighteen
    /// lines of one shape, so a wrong namesake -- <c>DefenseDebuffs = effects.InitiativeDebuffs</c> -- compiles,
    /// keeps every total right, and moves only the one column nothing asserts on. Giving each count a value of
    /// its own is what tells them apart, and reading the field list off the record's own constructor is what
    /// makes a count added later fail here rather than go quietly uncopied.
    /// </summary>
    [Fact]
    public void Every_count_a_spell_did_is_copied_onto_the_column_of_its_own_name()
    {
        var constructor = typeof(SpellEffects).GetConstructors().Single(candidate => candidate.GetParameters().Length > 1);
        var counts = constructor.GetParameters();
        var effects = (SpellEffects)constructor.Invoke([.. counts.Select((_, index) => (object)(index + 1))]);

        var outcome = new SpellOutcome { Spell = "spell:strike:v1", Intents = 0, Sides = 0, Wins = 0, Losses = 0, Draws = 0 }.With(effects);

        counts.Length.ShouldBeGreaterThan(10, "this is the whole point of the test: there are many of them");
        foreach (var count in counts)
        {
            var column = typeof(SpellOutcome).GetProperty(count.Name!).ShouldNotBeNull($"'{count.Name}' has no column of its own");
            column.GetValue(outcome).ShouldBe(typeof(SpellEffects).GetProperty(count.Name!)!.GetValue(effects), $"'{count.Name}' is copied from another count");
        }
    }

    [Fact]
    public async Task An_evaluation_without_a_combat_recorder_reports_no_effects_rather_than_wrong_ones()
    {
        var evaluation = await EvaluateAsync([5, 6], withCombat: false);

        evaluation.SpellOutcomes.ShouldNotBeEmpty();
        evaluation.SpellOutcomes.ShouldAllBe(outcome => outcome.Resolved == 0 && outcome.Damage == 0);
        evaluation.SpellOutcomes.ShouldAllBe(outcome => outcome.Sides > 0, "the sides are counted without it");
    }

    /// <summary>
    /// That the credited damage is the damage that landed is pinned where it is decided, in
    /// <see cref="CombatStatsRecorderTests"/>; a run where nothing overkills totals the same either way. What
    /// is worth checking here is that the per-cast figure is the total divided by the casts it came from.
    /// </summary>
    [Fact]
    public async Task Damage_per_cast_is_the_damage_over_the_casts_it_came_from()
    {
        var evaluation = await EvaluateAsync([5, 6, 7], withCombat: true);

        foreach (var outcome in evaluation.SpellOutcomes.Where(outcome => outcome.Resolved > 0))
        {
            outcome.DamagePerCast.ShouldBe((double)outcome.Damage / outcome.Resolved, 1e-9);

            // ADR 0043. Every landed cast of a damaging spell puts damage on at least one target, and a
            // single-target one on exactly its casts, so the per-target reading is never the softer of the
            // two: dividing by the reach a spell is *allowed* would make a sweep read weaker the more
            // targets it may have found.
            if (outcome.Damage > 0)
            {
                outcome.Hits.ShouldBeGreaterThanOrEqualTo(outcome.Resolved);
                outcome.DamagePerTarget.ShouldBe((double)outcome.Damage / outcome.Hits, 1e-9);
                outcome.DamagePerTarget.ShouldBeLessThanOrEqualTo(outcome.DamagePerCast);
            }
        }

        evaluation.SpellOutcomes.ShouldAllBe(outcome => outcome.Damage >= 0 && outcome.Healing >= 0);
    }

    private static async Task<EvaluationResult> EvaluateAsync(IReadOnlyList<int> seeds, bool withCombat)
    {
        var store = new MatchStore();
        var combat = new CombatStatsRecorder(store.Repository);
        var workflow = withCombat ? store.WorkflowWith(combat) : store.Workflow;
        var runner = new EvaluationRunner(Handlers.Runner(workflow, new TestRandomFactory()), withCombat ? combat : null);
        return await runner.RunAsync(Scenario(seeds), Stamp, TestContext.Current.CancellationToken);
    }

    private static EvaluationScenario Scenario(IReadOnlyList<int> seeds) => new()
    {
        RuleSet = Rules,
        Roster = MatchStore.Roster(Rules),
        AgentA = AgentSpec.Random,
        AgentB = AgentSpec.Random,
        Seeds = seeds,
    };
}
