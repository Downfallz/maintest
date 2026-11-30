using DownfallArena.Application.Agents;
using DownfallArena.Application.Agents.Ports;
using DownfallArena.Application.Matches.Projections;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Matches.Rules.Combat;
using DownfallArena.SharedKernel.Identifiers;
using NSubstitute;

namespace DownfallArena.Application.Tests.Agents;

public sealed class HeldTempoAgentTests
{
    private static readonly RuleSet Rules = MatchStore.TwoOnTwo();
    private static readonly CreatureId One = CreatureId.From(1);

    /// <summary>F6: every creature takes the held tempo, whatever the inner agent would have chosen.</summary>
    [Theory]
    [InlineData(Speed.Quick, Speed.Standard)]
    [InlineData(Speed.Standard, Speed.Quick)]
    public void Every_creature_takes_the_held_tempo_over_the_inner_agents(Speed held, Speed innerChoice)
    {
        var inner = Substitute.For<IPlayerAgent>();
        inner.DecideSpeed(Arg.Any<PlayerBoardState>(), Arg.Any<CreatureId>()).Returns(innerChoice);

        new HeldTempoAgent(held, inner).DecideSpeed(Board(), One).ShouldBe(held);
        inner.DidNotReceive().DecideSpeed(Arg.Any<PlayerBoardState>(), Arg.Any<CreatureId>());
    }

    /// <summary>Only the tempo is held: the purchases and the actions are the inner agent's own, an action asked as one (ADR 0110).</summary>
    [Fact]
    public void Everything_but_the_tempo_is_the_inner_agents()
    {
        var inner = Substitute.For<IPlayerAgent>();
        var chosen = new ChosenAction(TestContent.Strike, [CreatureId.From(4)]);
        var options = new ActionOptions(One, [new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [CreatureId.From(3), CreatureId.From(4)]))]);
        var evolution = new EvolutionOptions(1, [new EvolutionOption(One, [TestContent.JabPack])]);
        var decision = EvolutionDecision.Unlock(new EvolutionChoice(One, TestContent.JabPack));
        inner.DecideAction(Arg.Any<PlayerBoardState>(), Arg.Any<ActionOptions>()).Returns(chosen);
        inner.DecideEvolution(Arg.Any<PlayerBoardState>(), Arg.Any<EvolutionOptions>()).Returns(decision);
        var agent = new HeldTempoAgent(Speed.Quick, inner);
        var board = Board();

        agent.DecideAction(board, options).ShouldBe(chosen);
        agent.DecideEvolution(board, evolution).ShouldBe(decision);
        inner.DidNotReceive().DecideIntent(Arg.Any<PlayerBoardState>(), Arg.Any<IntentOption>());
    }

    /// <summary>The spec names the tempo in the player's word, and Greedy plays the rest unless a third segment names another agent.</summary>
    [Fact]
    public void A_tempo_spec_names_the_tempo_in_the_players_word_and_wraps_greedy_by_default()
    {
        var factory = new AgentFactory(TestContent.Resources, Substitute.For<IScoringWeightsSource>(), Substitute.For<IPolicySource>());

        factory.Create(AgentSpec.Parse("tempo:instinct"), Rules, new TestRandom(1)).ShouldBeOfType<HeldTempoAgent>().Tempo.ShouldBe(Speed.Quick);
        factory.Create(AgentSpec.Parse("tempo:Precision:random"), Rules, new TestRandom(1)).ShouldBeOfType<HeldTempoAgent>().Tempo.ShouldBe(Speed.Standard);
        Should.Throw<ArgumentException>(() => factory.Create(AgentSpec.Parse("tempo:"), Rules, new TestRandom(1)));
        Should.Throw<ArgumentException>(() => factory.Create(AgentSpec.Parse("tempo:quick"), Rules, new TestRandom(1)));
        Should.Throw<ArgumentException>(() => factory.Create(AgentSpec.Parse("tempo:1"), Rules, new TestRandom(1)));
    }

    /// <summary>A held tempo over a weights file stamps as that file, as an exploring or an opening agent does.</summary>
    [Fact]
    public void A_tempo_spec_over_a_heuristic_stamps_the_heuristics_weights()
    {
        var weights = Substitute.For<IScoringWeightsSource>();
        weights.Load("w.json").Returns(ScoringWeights.Default);
        var factory = new AgentFactory(TestContent.Resources, weights, Substitute.For<IPolicySource>());

        var resolved = factory.Resolve(AgentSpec.Parse("tempo:instinct:heuristic:w.json"));

        resolved.Version.ShouldBe(ScoringWeights.Default.Fingerprint);
        factory.Resolve(AgentSpec.Parse("tempo:instinct")).Version.ShouldBeNull();
    }

    [Fact]
    public void Null_and_unknown_arguments_are_rejected()
    {
        Should.Throw<ArgumentNullException>(() => new HeldTempoAgent(Speed.Quick, null!));
        Should.Throw<ArgumentOutOfRangeException>(() => new HeldTempoAgent((Speed)7, Substitute.For<IPlayerAgent>()));
    }

    private static PlayerBoardState Board() =>
        Boards.Board(PlayerSlot.Player1, [Boards.Creature(1, PlayerSlot.Player1), Boards.Creature(2, PlayerSlot.Player1)], [Boards.Creature(3, PlayerSlot.Player2), Boards.Creature(4, PlayerSlot.Player2)]) with { RoundNumber = 2 };
}
