using DownfallArena.Application.Matches.Projections;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Tests.Matches.Projections;

public sealed class PlayerBoardStateProjectionTests
{
    [Fact]
    public void A_match_waiting_for_players_has_no_round_and_no_creatures()
    {
        var match = new MatchStore().Empty();

        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);

        board.MatchId.ShouldBe(match.Id);
        board.State.ShouldBe(MatchState.WaitingForPlayers);
        board.ContentHash.ShouldBe("test-content");
        board.RoundNumber.ShouldBeNull();
        board.SubPhase.ShouldBeNull();
        board.Allies.ShouldBeEmpty();
        board.Enemies.ShouldBeEmpty();
        board.Timeline.ShouldBeEmpty();
        board.Outcome.ShouldBeNull();
    }

    [Fact]
    public void Each_player_sees_their_own_choices_and_intents_and_the_public_timeline()
    {
        var match = new MatchStore().Started();
        match.SubmitEvolutionChoice(PlayerSlot.Player1, new EvolutionChoice(CreatureId.From(1), TestContent.GuardPack));
        MatchStore.PassEvolution(match);
        match.SubmitSpeedChoice(PlayerSlot.Player1, new SpeedChoice(CreatureId.From(1), Speed.Quick));
        match.SubmitSpeedChoice(PlayerSlot.Player1, new SpeedChoice(CreatureId.From(2), Speed.Standard));
        match.SubmitSpeedChoice(PlayerSlot.Player2, new SpeedChoice(CreatureId.From(3), Speed.Standard));
        match.SubmitSpeedChoice(PlayerSlot.Player2, new SpeedChoice(CreatureId.From(4), Speed.Standard));
        MatchStore.KeepTieOrder(match);
        match.SubmitIntent(PlayerSlot.Player1, new CombatIntent(CreatureId.From(1), TestContent.Strike));

        var player1 = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);
        var player2 = PlayerBoardStateProjection.Build(match, PlayerSlot.Player2);

        player1.RoundNumber.ShouldBe(1);
        player1.Phase.ShouldBe(RoundPhase.Combat);
        player1.SubPhase.ShouldBe(RoundSubPhase.IntentSelection);
        player1.Allies.Select(creature => creature.Id).ShouldBe([CreatureId.From(1), CreatureId.From(2)]);
        player1.Enemies.Select(creature => creature.Id).ShouldBe([CreatureId.From(3), CreatureId.From(4)]);
        player1.EvolutionChoices.ShouldBe([new EvolutionChoice(CreatureId.From(1), TestContent.GuardPack)]);
        player1.HasPassedEvolution.ShouldBeTrue();
        player1.SpeedChoices.Select(choice => choice.Creature).ShouldBe([CreatureId.From(1), CreatureId.From(2)]);
        player1.Intents.ShouldBe([new CombatIntent(CreatureId.From(1), TestContent.Strike)]);
        player1.Timeline.Select(slot => slot.Creature).ShouldBe([CreatureId.From(1), CreatureId.From(2), CreatureId.From(3), CreatureId.From(4)]);
        player1.RevealedActions.ShouldBeEmpty();
        player1.ActivationCursor.ShouldBe(0);

        player2.EvolutionChoices.ShouldBeEmpty();
        player2.SpeedChoices.Select(choice => choice.Creature).ShouldBe([CreatureId.From(3), CreatureId.From(4)]);
        player2.Intents.ShouldBeEmpty();
        player2.Timeline.ShouldBe(player1.Timeline);
    }

    [Fact]
    public void A_mutation_round_names_itself_and_the_mutation_round_that_follows_it()
    {
        var match = new MatchStore().Started();

        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);

        board.RoundNumber.ShouldBe(1);
        board.NextEvolutionRound.ShouldBe(1, "round 1 offers mutations, and the next one counts this round");
        board.FollowingEvolutionRound.ShouldBe(3, "what a page says once this round's mutations are revealed");
    }

    [Fact]
    public void No_mutation_round_is_named_past_the_last_round()
    {
        var match = new MatchStore().Started(MatchStore.TwoOnTwo(roundCap: 2));

        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);

        board.NextEvolutionRound.ShouldBe(1);
        board.FollowingEvolutionRound.ShouldBeNull("round 3 is never played when the match ends after round 2");
    }

    [Fact]
    public void A_match_that_ends_before_its_first_mutation_round_names_none()
    {
        var match = new MatchStore().Started(RuleSet.Create(2, 2, 2, roundCap: 1, 2.0, firstEvolutionRound: 2));

        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);

        board.NextEvolutionRound.ShouldBeNull();
        board.FollowingEvolutionRound.ShouldBeNull();
    }

    /// <summary>The schedule an agent's imagined board carries is this one: asked of any round, capped the same way.</summary>
    [Fact]
    public void The_mutation_rounds_of_a_round_are_named_only_while_the_match_plays_them()
    {
        var rules = MatchStore.TwoOnTwo(roundCap: 4);

        PlayerBoardStateProjection.MutationRounds(rules, 1).ShouldBe((1, 3));
        PlayerBoardStateProjection.MutationRounds(rules, 2).ShouldBe((3, null));
        PlayerBoardStateProjection.MutationRounds(rules, 4).ShouldBe((null, null));
    }

    /// <summary>The dice behind the order are public, like the order: both seats see the same rolls (ADR 0063).</summary>
    [Fact]
    public void The_rolls_behind_the_timeline_are_public()
    {
        var match = new MatchStore().Started();
        MatchStore.PassEvolution(match);
        MatchStore.ChooseStandard(match);

        var player1 = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);
        var player2 = PlayerBoardStateProjection.Build(match, PlayerSlot.Player2);

        player1.RollOffs.Select(rollOff => rollOff.Creature).ShouldBe(player1.Timeline.Select(slot => slot.Creature));
        player1.RollOffs.Select(rollOff => rollOff.Rolls.Single()).ShouldBe([20, 19, 18, 17], "the fixture's dice count down, so the first to roll takes the first place");
        player2.RollOffs.ShouldBe(player1.RollOffs);
    }

    [Fact]
    public void Revealed_actions_and_the_cursor_are_public()
    {
        var match = new MatchStore().Started();
        MatchStore.PassEvolution(match);
        MatchStore.ChooseStandard(match);
        MatchStore.DeclareStrikes(match);
        var action = CombatAction.Bind(new CombatIntent(CreatureId.From(1), TestContent.Strike), [CreatureId.From(3)]);
        match.SubmitAction(PlayerSlot.Player1, action).IsSuccess.ShouldBeTrue();

        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player2);

        board.SubPhase.ShouldBe(RoundSubPhase.Activation);
        board.RevealedActions.ShouldBe([action]);
        board.ActivationCursor.ShouldBe(1);
    }

    [Fact]
    public void The_first_target_decision_sees_no_public_actions_and_the_fifth_sees_only_the_first_four()
    {
        var match = new MatchStore().Started(RuleSet.Create(3, 2, 2, 30, 2.0));
        MatchStore.PassEvolution(match);
        MatchStore.ChooseStandard(match);
        var round = match.CurrentRound.ShouldNotBeNull();
        var timeline = round.Timeline.Slots;

        foreach (var activation in timeline.Take(5))
        {
            match.SubmitIntent(activation.Owner, new CombatIntent(activation.Creature, TestContent.Strike)).IsSuccess.ShouldBeTrue();
        }

        foreach (var player in new[] { PlayerSlot.Player1, PlayerSlot.Player2 })
        {
            var hidden = PlayerBoardStateProjection.Build(match, player);
            hidden.SubPhase.ShouldBe(RoundSubPhase.IntentSelection);
            hidden.RevealedActions.ShouldBeEmpty();
            hidden.Intents.ShouldAllBe(intent => hidden.Allies.Any(creature => creature.Id == intent.Actor));
        }

        var last = timeline[^1];
        match.SubmitIntent(last.Owner, new CombatIntent(last.Creature, TestContent.Strike)).IsSuccess.ShouldBeTrue();

        foreach (var player in new[] { PlayerSlot.Player1, PlayerSlot.Player2 })
        {
            var revealed = PlayerBoardStateProjection.Build(match, player);
            revealed.SubPhase.ShouldBe(RoundSubPhase.Activation);
            revealed.RevealedActions.ShouldBeEmpty();
            revealed.ActivationCursor.ShouldBe(0);
        }

        foreach (var activation in timeline.Take(4))
        {
            var target = timeline.First(other => other.Owner != activation.Owner).Creature;
            var action = CombatAction.Bind(new CombatIntent(activation.Creature, TestContent.Strike), [target]);
            match.SubmitAction(activation.Owner, action).IsSuccess.ShouldBeTrue();
        }

        var fifth = PlayerBoardStateProjection.Build(match, timeline[4].Owner);
        fifth.RevealedActions.Select(action => action.Actor).ShouldBe(timeline.Take(4).Select(activation => activation.Creature));
        fifth.RevealedActions.ShouldAllBe(action => action.Targets.Count == 1);
        fifth.ActivationCursor.ShouldBe(4);
    }

    [Fact]
    public void Null_arguments_are_rejected()
    {
        Should.Throw<ArgumentNullException>(() => PlayerBoardStateProjection.Build(null!, PlayerSlot.Player1));
    }
}
