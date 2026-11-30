using DownfallArena.Application.Agents;
using DownfallArena.Application.Agents.Ports;
using DownfallArena.Application.Evaluation;
using DownfallArena.Application.Learning;
using DownfallArena.Application.Matches.Projections;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Matches.Rules.Combat;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Stats;
using NSubstitute;

namespace DownfallArena.Application.Tests.Agents;

public sealed class PolicyAgentTests
{
    private static readonly RuleSet Rules = MatchStore.TwoOnTwo();
    private static readonly FeatureSchema Schema = FeatureSchema.Build(TestContent.Resources, Rules);
    private static readonly CreatureId One = CreatureId.From(1);
    private static readonly CreatureId Two = CreatureId.From(2);
    private static readonly CreatureId Three = CreatureId.From(3);
    private static readonly CreatureId Four = CreatureId.From(4);
    private const string RendIntent = "intent:1:spell:rend:v1";
    private const string StrikeIntent = "intent:1:spell:strike:v1";

    [Fact]
    public void The_intent_is_the_castable_spell_whose_key_scores_best()
    {
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        Agent(Policy((RendIntent, 2.0), (StrikeIntent, 1.0))).DecideIntent(Board(enemyHealth: 20), option).ShouldBe(TestContent.Rend);
        Agent(Policy((RendIntent, 1.0), (StrikeIntent, 2.0))).DecideIntent(Board(enemyHealth: 20), option).ShouldBe(TestContent.Strike);
    }

    [Fact]
    public void A_feature_moves_the_choice()
    {
        var policy = Policy((RendIntent, 2.0), (StrikeIntent, 1.0)) with { Weights = Rows(Schema.Length, (1, "enemy0_health_fraction", 2.0)) };
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        Agent(policy).DecideIntent(Board(enemyHealth: 20), option).ShouldBe(TestContent.Strike, "1 + 2 x 1.0 beats 2");
        Agent(policy).DecideIntent(Board(enemyHealth: 3), option).ShouldBe(TestContent.Rend, "1 + 2 x 0.15 does not");
    }

    [Fact]
    public void An_action_the_policy_never_saw_scores_the_fallback()
    {
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        Agent(Policy((RendIntent, -5.0)) with { Fallback = 0.0 }).DecideIntent(Board(enemyHealth: 20), option).ShouldBe(TestContent.Strike);
        Agent(Policy((RendIntent, -5.0)) with { Fallback = -10.0 }).DecideIntent(Board(enemyHealth: 20), option).ShouldBe(TestContent.Rend);
    }

    [Fact]
    public void Ties_go_to_the_first_candidate()
    {
        var agent = Agent(Policy());

        agent.DecideIntent(Board(enemyHealth: 20), new IntentOption(Two, [TestContent.Rend, TestContent.Strike])).ShouldBe(TestContent.Rend);
        agent.DecideIntent(Board(enemyHealth: 20), new IntentOption(Two, [TestContent.Strike, TestContent.Rend])).ShouldBe(TestContent.Strike);
    }

    [Fact]
    public void Targets_are_the_best_scoring_set_and_none_when_the_spell_is_uncastable()
    {
        var agent = Agent(Policy(("targets:0:spell:strike:v1:3", 1.0), ("targets:0:spell:strike:v1:2", 0.0)));
        var board = Board(enemyHealth: 20);

        agent.DecideTargets(board, new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]))).ShouldBe([Four]);
        agent.DecideTargets(board, new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, []))).ShouldBeEmpty();
    }

    /// <summary>
    /// ADR 0110: a policy that learned actions at the slot scores every (spell, target set) pair on its key, the
    /// spell and the target together.
    /// </summary>
    [Fact]
    public void An_action_at_the_slot_is_the_pair_whose_key_scores_best()
    {
        var options = new ActionOptions(
            Two,
            [
                new TargetOptions(Two, TestContent.Rend, new LegalTargets(1, 1, [Three, Four])),
                new TargetOptions(Two, TestContent.Strike, new LegalTargets(1, 1, [Three, Four])),
            ]);
        var agent = Agent(Policy(("act:1:spell:strike:v1:3", 2.0), ("act:1:spell:rend:v1:2", 1.0)));

        agent.DecideAction(Board(enemyHealth: 20), options).ShouldBe(new ChosenAction(TestContent.Strike, [Four]));
    }

    /// <summary>
    /// A policy fitted on hidden intents never saw an <c>act:</c> key; scored on them, every pair would sit at its
    /// fallback. It declares and targets in turn on the keys it did learn instead (ADR 0110).
    /// </summary>
    [Fact]
    public void A_policy_that_never_learned_an_action_declares_then_targets_on_the_keys_it_knows()
    {
        var options = new ActionOptions(
            Two,
            [
                new TargetOptions(Two, TestContent.Rend, new LegalTargets(1, 1, [Three, Four])),
                new TargetOptions(Two, TestContent.Strike, new LegalTargets(1, 1, [Three, Four])),
            ]);
        var agent = Agent(Policy((RendIntent, 1.0), (StrikeIntent, 2.0), ("targets:1:spell:strike:v1:3", 1.0)));

        agent.DecideAction(Board(enemyHealth: 20), options).ShouldBe(new ChosenAction(TestContent.Strike, [Four]));
    }

    /// <summary>
    /// ADR 0051 at the slot: the candidate weights read each (spell, target set) pair's own terms, in the order the
    /// pairs are listed. Weighing the kill alone, only Strike on creature 4, at three health and the last of the
    /// three pairs, scores above zero; without the weights every pair ties and the first is taken. The one
    /// <c>act:</c> key, for another slot, only says the policy chooses at the slot.
    /// </summary>
    [Fact]
    public void Candidate_weights_read_each_pairs_own_terms_at_the_slot()
    {
        var killOnly = new double[ScoreTerms.Count];
        killOnly[ScoreTerms.Names.ToList().IndexOf("kill")] = 1.0;
        var policy = Policy(("act:0:spell:strike:v1:2", 0.0)) with { Fallback = 0.0 };
        var board = Board(enemyHealth: 20, fourthHealth: 3);
        var options = new ActionOptions(
            Two,
            [
                new TargetOptions(Two, TestContent.Rend, new LegalTargets(1, 1, [Three])),
                new TargetOptions(Two, TestContent.Strike, new LegalTargets(1, 1, [Three, Four])),
            ]);

        Agent(policy with { CandidateTermNames = ScoreTerms.Names, CandidateWeights = killOnly }).DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Strike, [Four]));
        Agent(policy).DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Rend, [Three]));
    }

    [Fact]
    public void Speed_and_evolution_follow_their_keys()
    {
        var board = Board(enemyHealth: 20);
        var unlock = new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.GuardPack])]);

        Agent(Policy(("speed:0:Quick", 1.0), ("speed:0:Standard", 0.0))).DecideSpeed(board, One).ShouldBe(Speed.Quick);
        Agent(Policy(("speed:0:Quick", 0.0), ("speed:0:Standard", 1.0))).DecideSpeed(board, One).ShouldBe(Speed.Standard);
        Agent(Policy(("evolve:0:tier:guard:v1", 1.0), ("pass", 0.0))).DecideEvolution(board, unlock).Choice.ShouldBe(new EvolutionChoice(One, TestContent.GuardPack));
        Agent(Policy(("evolve:0:tier:guard:v1", 0.0), ("pass", 1.0))).DecideEvolution(board, unlock).IsPass.ShouldBeTrue();
        Agent(Policy(("pass", -1.0))).DecideEvolution(board, new EvolutionOptions(2, [])).IsPass.ShouldBeTrue("passing is the only candidate");
    }

    [Fact]
    public void The_factory_seats_a_policy_stamped_with_its_fingerprint_and_refuses_another_schema()
    {
        var source = Substitute.For<IPolicySource>();
        source.Load("good.json").Returns(Policy((RendIntent, 1.0)));
        source.Load("other.json").Returns(Policy((RendIntent, 1.0)) with { SchemaId = "features:v6+000000000000" });
        source.Load("reordered.json").Returns(Policy((RendIntent, 1.0)) with { FeatureNames = [.. Schema.FeatureNames.Reverse()] });
        var factory = Handlers.Agents(source);

        factory.Resolve(AgentSpec.Parse("policy:good.json")).ToString().ShouldBe("Policy:good.json@0123abcd");
        factory.Create(AgentSpec.Parse("policy:good.json"), Rules, new TestRandom(1)).ShouldBeOfType<PolicyAgent>().Policy.Fingerprint.ShouldBe("0123abcd");
        Should.Throw<InvalidDataException>(() => factory.Create(AgentSpec.Parse("policy:other.json"), Rules, new TestRandom(1))).Message.ShouldContain(Schema.Id);
        Should.Throw<InvalidDataException>(() => factory.Create(AgentSpec.Parse("policy:reordered.json"), Rules, new TestRandom(1))).Message.ShouldContain("order");
        Should.Throw<ArgumentException>(() => factory.Create(new AgentSpec(AgentKind.Policy), Rules, new TestRandom(1)));
    }

    /// <summary>
    /// The feature schema does not carry the declaration mode, so a policy that only ever chose at the slot would
    /// score every intent at its fallback under hidden intents. It is refused there and seated where it learned
    /// (ADR 0110); the other way round, a policy that never chose at the slot declares then targets.
    /// </summary>
    [Fact]
    public void The_factory_refuses_a_policy_that_only_chose_at_the_slot_under_hidden_intents()
    {
        var source = Substitute.For<IPolicySource>();
        source.Load("slot.json").Returns(Policy(("act:1:spell:strike:v1:3", 1.0)));
        source.Load("both.json").Returns(Policy(("act:1:spell:strike:v1:3", 1.0), (StrikeIntent, 1.0)));
        source.Load("hidden.json").Returns(Policy((StrikeIntent, 1.0)));
        var factory = Handlers.Agents(source);
        var atActivation = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        Should.Throw<InvalidDataException>(() => factory.Create(AgentSpec.Parse("policy:slot.json"), Rules, new TestRandom(1))).Message.ShouldContain("--declaration at-activation");
        factory.Create(AgentSpec.Parse("policy:slot.json"), atActivation, new TestRandom(1)).ShouldBeOfType<PolicyAgent>();
        factory.Create(AgentSpec.Parse("policy:both.json"), Rules, new TestRandom(1)).ShouldBeOfType<PolicyAgent>();
        factory.Create(AgentSpec.Parse("policy:hidden.json"), atActivation, new TestRandom(1)).ShouldBeOfType<PolicyAgent>();
    }

    [Fact]
    public void A_policy_knows_which_kinds_of_decision_it_learned_and_reads_them_again_on_other_keys()
    {
        var policy = Policy(("act:1:spell:strike:v1:3", 1.0), ("pass", 0.0));

        policy.Learned("act:").ShouldBeTrue();
        policy.Learned("intent:").ShouldBeFalse();
        policy.Learned("act:1:").ShouldBeFalse("a kind is the text up to the first colon");
        (policy with { ActionKeys = [StrikeIntent, "pass"] }).Learned("intent:").ShouldBeTrue("a copy with other keys reads its own");
        Should.Throw<ArgumentException>(() => policy.Learned("act"));
    }

    /// <summary>
    /// What closes the loop: the policy a turn trained records the exploring dataset of the next one, so the
    /// turns are policy iteration rather than one isolated fit each. Until this, the text after the second
    /// colon was always read as a weights file, so a policy could not be the agent an exploring run deviates
    /// from. The random source never draws below the rate here, so every decision is the inner agent's: the
    /// policy's, not Greedy's, which is the whole point.
    /// </summary>
    [Fact]
    public void An_exploring_spec_can_deviate_from_a_policy()
    {
        var source = Substitute.For<IPolicySource>();
        source.Load("good.json").Returns(Policy((RendIntent, 2.0), (StrikeIntent, 1.0)));
        var factory = Handlers.Agents(source);
        var spec = AgentSpec.Parse("explore:0.2:policy:good.json");
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        var agent = factory.Create(spec, Rules, new ScriptedRandom(999));

        agent.ShouldBeOfType<ExploringAgent>().Rate.ShouldBe(0.2);
        agent.DecideIntent(Board(enemyHealth: 20), option).ShouldBe(TestContent.Rend);
        factory.Resolve(spec).ToString().ShouldBe("Explore:0.2:policy:good.json@0123abcd", "the policy it explores is as much its identity as a policy agent's is");
    }

    [Fact]
    public void A_policy_file_is_validated_against_the_contract()
    {
        var policy = Policy((RendIntent, 1.0));

        Should.Throw<InvalidDataException>(() => (policy with { Kind = "tree" }).Validated()).Message.ShouldContain("clone, value");
        Should.Throw<InvalidDataException>(() => (policy with { SchemaVersion = "features:v10", SchemaId = "features:v10+0123456789ab" }).Validated()).Message.ShouldContain("features:v9");
        Should.Throw<InvalidDataException>(() => (policy with { SchemaId = "features:v1+0123456789ab" }).Validated());
        Should.Throw<InvalidDataException>(() => (policy with { ActionKeys = [RendIntent, RendIntent], Weights = Rows(Schema.Length, 2), Bias = [0.0, 0.0] }).Validated());
        Should.Throw<InvalidDataException>(() => (policy with { Bias = [0.0, 0.0] }).Validated());
        Should.Throw<InvalidDataException>(() => (policy with { Weights = Rows(Schema.Length - 1) }).Validated());
        Should.Throw<InvalidDataException>(() => (policy with { Fallback = double.NaN }).Validated());
        Should.Throw<InvalidDataException>(() => (policy with { Bias = [double.PositiveInfinity] }).Validated());
        policy.Validated().ShouldBeSameAs(policy);
    }

    [Fact]
    public void Scoring_needs_an_observation_of_the_policy_width()
    {
        var policy = Policy((RendIntent, 1.0));

        policy.Score("unknown", [1f, 2f]).ShouldBe(policy.Fallback, "an unknown key never reads the features");
        Should.Throw<ArgumentException>(() => policy.Score(RendIntent, [1f, 2f]));
        Should.Throw<ArgumentNullException>(() => policy.Score(null!, []));
        Should.Throw<ArgumentNullException>(() => policy.Score(RendIntent, null!));
    }

    [Fact]
    public void The_baseline_lifts_every_score_by_the_same_amount_and_leaves_the_choice_alone()
    {
        var policy = Policy((RendIntent, 2.0), (StrikeIntent, 1.0));
        var weights = new double[Schema.Length];
        weights[0] = 4.0;
        var lifted = policy with { Baseline = new PolicyBaseline { Weights = weights, Bias = 0.5 } };
        var features = new float[Schema.Length];
        features[0] = 0.25f;
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        lifted.Score(RendIntent, features).ShouldBe(policy.Score(RendIntent, features) + 1.5, 1e-9, "4 x 0.25 + 0.5");
        lifted.Score(StrikeIntent, features).ShouldBe(policy.Score(StrikeIntent, features) + 1.5, 1e-9);
        lifted.Score("never-seen", features).ShouldBe(policy.Fallback + 1.5, 1e-9, "an unseen key rides on the position too");
        Agent(lifted).DecideIntent(Board(enemyHealth: 20), option).ShouldBe(Agent(policy).DecideIntent(Board(enemyHealth: 20), option));
    }

    [Fact]
    public void A_baseline_of_another_width_or_an_infinite_one_is_refused()
    {
        var policy = Policy((RendIntent, 1.0));

        Should.Throw<InvalidDataException>(() => (policy with { Baseline = new PolicyBaseline { Weights = new double[Schema.Length - 1], Bias = 0.0 } }).Validated()).Message.ShouldContain("one weight per feature");
        Should.Throw<InvalidDataException>(() => (policy with { Baseline = new PolicyBaseline { Weights = new double[Schema.Length], Bias = double.NaN } }).Validated()).Message.ShouldContain("baseline");
        (policy with { Baseline = new PolicyBaseline { Weights = new double[Schema.Length], Bias = 0.0 } }).Validated().Baseline.ShouldNotBeNull();
    }

    /// <summary>
    /// ADR 0051: a policy with no row of its own and the built-in weights as candidate weights reads every
    /// candidate the way the heuristic does, so it takes the heuristic's combat decisions. Here creature 1 can
    /// Strike creature 3 at twenty or creature 4 at three: the kill scores best on the terms and on nothing else.
    /// </summary>
    [Fact]
    public void Candidate_weights_make_a_policy_play_the_terms_the_heuristic_reads()
    {
        var policy = Policy() with { Fallback = 0.0, CandidateTermNames = ScoreTerms.Names, CandidateWeights = [.. ScoringWeights.Default.Named.Select(weight => weight.Value)] };
        var board = Board(enemyHealth: 20, fourthHealth: 3);
        var heuristic = new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules);
        var targets = new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]));
        var intent = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        Agent(policy).DecideTargets(board, targets).ShouldBe([Four]);
        Agent(policy).DecideTargets(board, targets).ShouldBe(heuristic.DecideTargets(board, targets));
        Agent(policy).DecideIntent(board, intent).ShouldBe(heuristic.DecideIntent(board, intent));
        Agent(Policy() with { Fallback = 0.0 }).DecideTargets(board, targets).ShouldBe([Three], "without candidate weights every target scores the fallback and the first wins");
    }

    [Fact]
    public void Candidate_weights_add_to_a_keys_own_score_and_to_the_fallback_alike()
    {
        var policy = Policy((RendIntent, 2.0)) with { CandidateTermNames = ScoreTerms.Names, CandidateWeights = [1.0, 0, 0, 0, 0, 0, 0, 0, 0] };
        var features = new float[Schema.Length];
        var terms = new float[ScoreTerms.Count];
        terms[0] = 3.5f;

        policy.Score(RendIntent, features, terms).ShouldBe(2.0 + 3.5, 1e-9);
        policy.Score("never-seen", features, terms).ShouldBe(policy.Fallback + 3.5, 1e-9);
        policy.Score(RendIntent, features).ShouldBe(2.0, "read without terms, a key scores as before");
        Should.Throw<ArgumentException>(() => policy.Score(RendIntent, features, [1f]));
    }

    [Fact]
    public void Candidate_weights_are_validated_against_the_engines_own_terms()
    {
        var policy = Policy((RendIntent, 1.0));
        var weights = new double[ScoreTerms.Count];

        (policy with { CandidateTermNames = ScoreTerms.Names, CandidateWeights = weights }).Validated().ReadsCandidateTerms.ShouldBeTrue();
        policy.Validated().ReadsCandidateTerms.ShouldBeFalse();
        Should.Throw<InvalidDataException>(() => (policy with { CandidateWeights = weights }).Validated()).Message.ShouldContain("together");
        Should.Throw<InvalidDataException>(() => (policy with { CandidateTermNames = [.. ScoreTerms.Names.Reverse()], CandidateWeights = weights }).Validated()).Message.ShouldContain("this engine reads");
        Should.Throw<InvalidDataException>(() => (policy with { CandidateTermNames = ScoreTerms.Names, CandidateWeights = [1.0] }).Validated()).Message.ShouldContain("one finite candidate weight");
        Should.Throw<InvalidDataException>(() => (policy with { CandidateTermNames = ScoreTerms.Names, CandidateWeights = [.. weights.Select((_, index) => index == 0 ? double.NaN : 0.0)] }).Validated());
    }

    [Fact]
    public void Invalid_inputs_are_rejected()
    {
        var agent = Agent(Policy());
        var board = Board(enemyHealth: 20);

        Should.Throw<ArgumentNullException>(() => agent.DecideEvolution(null!, new EvolutionOptions(1, [])));
        Should.Throw<ArgumentNullException>(() => agent.DecideEvolution(board, null!));
        Should.Throw<ArgumentNullException>(() => agent.DecideSpeed(null!, One));
        Should.Throw<ArgumentNullException>(() => agent.DecideIntent(board, null!));
        Should.Throw<ArgumentNullException>(() => agent.DecideTargets(null!, new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, []))));
        Should.Throw<ArgumentNullException>(() => agent.DecideTargets(board, null!));
        Should.Throw<InvalidOperationException>(() => agent.DecideIntent(board, new IntentOption(One, [])));
    }

    [Fact]
    public async Task A_policy_plays_a_match_to_its_end_and_replays_identically()
    {
        var rules = MatchStore.TwoOnTwo(roundCap: 8);
        var schema = FeatureSchema.Build(TestContent.Resources, rules);
        var source = Substitute.For<IPolicySource>();
        source.Load(Arg.Any<string>()).Returns(Policy(schema));
        var store = new MatchStore();
        var runner = new EvaluationRunner(Handlers.Runner(store.Workflow, new TestRandomFactory(), source), TestContent.Resources);
        var stamp = RunStamp.Create(new EngineVersion("abc123def456", false), TestContent.Resources, rules, schema, "Policy:p.json@0123abcd", "Random", 1);
        var scenario = new EvaluationScenario { RuleSet = rules, Roster = MatchStore.Roster(rules), AgentA = AgentSpec.Parse("policy:p.json"), AgentB = AgentSpec.Random, Seeds = [3, 4] };

        var first = BenchmarkDigest.Of(await runner.RunAsync(scenario, stamp, TestContext.Current.CancellationToken));
        var second = BenchmarkDigest.Of(await runner.RunAsync(scenario, stamp, TestContext.Current.CancellationToken));

        first.Entries.Count.ShouldBe(4);
        first.DifferencesFrom(second).ShouldBeEmpty();
    }

    private static PolicyAgent Agent(PolicyFile policy) =>
        new(policy.Validated(), new ObservationBuilder(Schema), new ActionEncoder(Schema), new CandidateTerms(TestContent.Resources, Rules));

    /// <summary>A policy under the test schema: the given keys with their bias, every weight zero, no fallback score.</summary>
    private static PolicyFile Policy(params (string Key, double Bias)[] keys) => Policy(Schema, keys);

    /// <summary>The same under another schema, for a match played under other rules (a round cap changes the id).</summary>
    private static PolicyFile Policy(FeatureSchema schema, params (string Key, double Bias)[] keys) => new()
    {
        Kind = "clone",
        SchemaId = schema.Id,
        SchemaVersion = schema.Version,
        FeatureNames = schema.FeatureNames,
        ActionKeys = [.. keys.Select(key => key.Key)],
        Weights = Rows(schema.Length, keys.Length),
        Bias = [.. keys.Select(key => key.Bias)],
        Fallback = -1e9,
        Fingerprint = "0123abcd",
    };

    private static List<IReadOnlyList<double>> Rows(int width, int count = 1) =>
        [.. Enumerable.Range(0, count).Select(_ => (IReadOnlyList<double>)new double[width])];

    /// <summary>Rows of zeros with one weight set: the row of the second key on the named feature.</summary>
    private static List<IReadOnlyList<double>> Rows(int width, (int Row, string Feature, double Weight) weight)
    {
        var rows = Rows(width, 2);
        var row = new double[width];
        row[Schema.IndexOf(weight.Feature)] = weight.Weight;
        rows[weight.Row] = row;
        return rows;
    }

    /// <summary>Creatures 1 (Strike) and 2 (Strike, Rend) of player 1 facing creatures 3 and 4 of player 2.</summary>
    private static PlayerBoardState Board(int enemyHealth, int? fourthHealth = null)
    {
        var one = Boards.Creature(1, PlayerSlot.Player1);
        var two = Boards.Creature(2, PlayerSlot.Player1) with { KnownSpells = new HashSet<SpellId> { TestContent.Strike, TestContent.Rend } };
        var three = Boards.Creature(3, PlayerSlot.Player2) with { Health = Health.Of(enemyHealth) };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(fourthHealth ?? enemyHealth) };
        return Boards.Board(PlayerSlot.Player1, [one, two], [three, four]);
    }
}
