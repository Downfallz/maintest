using DownfallArena.Application.Agents;
using DownfallArena.Application.Agents.Ports;
using DownfallArena.Application.Evaluation;
using DownfallArena.Application.Learning;
using DownfallArena.Application.Matches.Projections;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Creatures;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Matches.Rules.Combat;
using DownfallArena.Domain.Matches.Rules.Planning;
using DownfallArena.Domain.Resources;
using DownfallArena.Domain.Resources.Effects;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Stats;
using NSubstitute;

namespace DownfallArena.Application.Tests.Agents;

public sealed class LookaheadAgentTests
{
    private static readonly RuleSet Rules = MatchStore.TwoOnTwo();
    private static readonly LookaheadAgent Agent = new(ScoringWeights.Default, TestContent.Resources, Rules);
    private static readonly CreatureId One = CreatureId.From(1);
    private static readonly CreatureId Two = CreatureId.From(2);
    private static readonly CreatureId Three = CreatureId.From(3);
    private static readonly CreatureId Four = CreatureId.From(4);

    /// <summary>
    /// Two enemies at three health, one of them stunned and off the timeline, the other about to strike the
    /// ally Two down. Both kills score the same on the board they are cast on, so the one-step reading takes
    /// the first candidate; the round played out says killing Four is what keeps Two alive, and that Two then
    /// finishes Three for the elimination.
    /// </summary>
    [Fact]
    public void Targets_go_to_the_enemy_whose_death_changes_the_rest_of_the_round()
    {
        var board = FourAboutToKillTwo();
        var options = new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]));

        Agent.DecideTargets(board, options).ShouldBe([Four]);
        new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules).DecideTargets(board, options).ShouldBe([Three], "the one-step reading cannot tell the two kills apart");
    }

    /// <summary>
    /// The same board, with a stun the actor could cast instead: it kills nobody, so under weights that price a
    /// stun at nothing the one-step reading takes the kill. The round played out still takes the stun, because
    /// the board it leaves has Two alive and Three dead, which is worth more than a kill and a dead ally.
    /// </summary>
    [Fact]
    public void The_intent_is_the_spell_whose_round_ends_best_not_the_one_that_scores_best_on_its_own()
    {
        var weights = ScoringWeights.Default with { Stun = 0 };
        var board = FourAboutToKillTwo() with
        {
            Allies = [(FourAboutToKillTwo().Allies[0] with { Energy = Energy.Of(2) }).Bought(TestContent.SlamPack), FourAboutToKillTwo().Allies[1]],
            Timeline = [Slot(One, PlayerSlot.Player1), Slot(Four, PlayerSlot.Player2), Slot(Two, PlayerSlot.Player1)],
        };
        var option = new IntentOption(One, [TestContent.Slam, TestContent.Strike]);

        new LookaheadAgent(weights, TestContent.Resources, Rules).DecideIntent(board, option).ShouldBe(TestContent.Slam);
        new HeuristicAgent(weights, TestContent.Resources, Rules).DecideIntent(board, option).ShouldBe(TestContent.Strike, "a stun priced at nothing loses to a kill on the spot");
    }

    /// <summary>
    /// Four guarded itself on the slot before One's, and that action has already resolved: the buff is on the
    /// board (ADR 0083). Both readings see it, and the strike goes where it lands whole, rather than to Four
    /// by board order.
    /// </summary>
    [Fact]
    public void Targets_are_bound_on_the_board_as_the_earlier_slots_left_it()
    {
        var guarded = (Boards.Creature(4, PlayerSlot.Player2) with
        {
            TotalDefense = Defense.Of(2),
            Conditions = [new ConditionSnapshot(DefenseBuff.Of(2, Duration.OfRounds(1)), 1, new ConditionSource(Four, TestContent.Guard))],
        }).Bought(TestContent.GuardPack);
        // Four first on the board, so a reading that cannot tell the two apart takes it by order.
        var board = Boards.Board(PlayerSlot.Player1, [Boards.Creature(1, PlayerSlot.Player1)], [guarded, Boards.Creature(3, PlayerSlot.Player2)]) with
        {
            Timeline = [Slot(Four, PlayerSlot.Player2), Slot(One, PlayerSlot.Player1)],
            RevealedActions = [CombatAction.Bind(new CombatIntent(Four, TestContent.Guard), [Four])],
            ActivationCursor = 1,
        };
        var options = new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Four, Three]));

        Agent.DecideTargets(board, options).ShouldBe([Three]);
        new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules).DecideTargets(board, options).ShouldBe([Three]);
    }

    /// <summary>
    /// Under weights that price a kill at nothing, damage at next to nothing and energy at a thousand, Slam
    /// costs two energy and Strike none. Slam kills both enemies and ends the match; Strike kills one. The
    /// match won outranks the score whatever the weights, so the two thousand points of energy Strike keeps
    /// do not buy off the win. (Damage is not zero because a stun on a target the same cast kills scores
    /// nothing, and with nothing to tell them apart the scorer would aim Slam at one enemy only.)
    /// </summary>
    [Fact]
    public void A_round_that_wins_the_match_outranks_any_score_whatever_the_weights()
    {
        var weights = ScoringWeights.Default with { Damage = 0.001, Kill = 0, Energy = 1000 };
        var one = (Boards.Creature(1, PlayerSlot.Player1) with { Energy = Energy.Of(2) }).Bought(TestContent.SlamPack);
        var board = Boards.Board(PlayerSlot.Player1, [one], [Boards.Creature(3, PlayerSlot.Player2) with { Health = Health.Of(2) }, Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(2) }]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(One, PlayerSlot.Player1)],
        };

        new LookaheadAgent(weights, TestContent.Resources, Rules).DecideIntent(board, new IntentOption(One, [TestContent.Slam, TestContent.Strike])).ShouldBe(TestContent.Slam);
    }

    /// <summary>
    /// ADR 0099. Four is the last enemy, at three health, and acts first. It is guessed to strike, and on that guess
    /// either of One's casts wins: Strike kills Four at once, and after Rest Two's Strike does. Rest scores more
    /// at the weights here, so a reading of the guess alone takes it. But Four can mend itself instead, and then
    /// only the round in which both allies strike still wins. A win that survives the reply outranks one that
    /// needs the guess to be right.
    /// </summary>
    [Fact]
    public void A_win_that_survives_the_enemy_s_reply_outranks_one_that_needs_the_guess()
    {
        var (resources, board) = FourLastAndAboutToMend();

        new LookaheadAgent(ScoringWeights.Default with { Energy = 50 }, resources, Rules)
            .DecideIntent(board, new IntentOption(One, [Rest.Id, TestContent.Strike]))
            .ShouldBe(TestContent.Strike);
    }

    /// <summary>
    /// One (knows Rest and Strike) and Two (knows Strike) for Player1; Four, at three health, for Player2, knowing a
    /// mend of one and Steady. Four acts first, then One, then Two.
    /// </summary>
    private static (IGameResources Resources, PlayerBoardState Board) FourLastAndAboutToMend()
    {
        var mender = CreatureDefinitionId.Parse("creature:mender:v1");
        var striker = CreatureDefinitionId.Parse("creature:striker:v1");
        var resources = GameResources.Create(
            "test",
            [.. TestContent.Resources.Creatures, Definition(mender, Mend.Id, Steady.Id), Definition(striker, Rest.Id, TestContent.Strike)],
            [.. TestContent.Resources.Spells, Mend, Steady, Rest],
            [.. TestContent.Resources.TalentTrees],
            [.. TestContent.Resources.Tiers]);
        var one = Boards.Creature(1, PlayerSlot.Player1) with { DefinitionId = striker, KnownSpells = new HashSet<SpellId> { Rest.Id, TestContent.Strike } };
        var two = Boards.Creature(2, PlayerSlot.Player1) with { KnownSpells = new HashSet<SpellId> { TestContent.Strike } };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { DefinitionId = mender, Health = Health.Of(3), KnownSpells = new HashSet<SpellId> { Mend.Id, Steady.Id } };
        var board = Boards.Board(PlayerSlot.Player1, [one, two], [four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(Four, PlayerSlot.Player2), Slot(One, PlayerSlot.Player1), Slot(Two, PlayerSlot.Player1)],
        };
        return (resources, board);
    }

    /// <summary>A free heal of one on the caster: the reply that takes a kill out of reach by a single point.</summary>
    private static Spell Mend { get; } = Spell.Create(
        SpellId.Parse("spell:mend:v1"), "Mend", SpellType.Defensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Self), [Heal.Of(1)]);

    /// <summary>
    /// One and Two tie with Four and hold the first and third places, Four the second. Four has six health, so
    /// it takes both strikes, and it kills whichever ally it can: One, at three health. Seated as rolled, Two
    /// strikes first, Four kills One, and One never strikes; seated the other way, One strikes before it dies
    /// and Two finishes Four for the match. The one-step reading keeps the roll, since it has no view of who
    /// acts first.
    /// </summary>
    [Fact]
    public void The_ally_the_enemy_is_about_to_kill_takes_the_place_before_it()
    {
        var board = OneAboutToDie();
        var options = new TieOrderOptions([[Two, One]]);

        Agent.DecideTieOrder(board, options).ShouldBe([One, Two]);
    }

    [Fact]
    public void The_minimax_agent_seats_its_ties_the_same_way()
    {
        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, adversarial: true)
            .DecideTieOrder(OneAboutToDie(), new TieOrderOptions([[Two, One]])).ShouldBe([One, Two]);
    }

    /// <summary>
    /// Everybody at full health and Four at twenty: nobody dies this round whoever strikes first, the two
    /// seatings end alike, and the tie goes to the order as rolled.
    /// </summary>
    [Fact]
    public void A_seating_that_changes_nothing_keeps_the_order_as_rolled()
    {
        var board = OneAboutToDie() with
        {
            Allies = [Boards.Creature(1, PlayerSlot.Player1), Boards.Creature(2, PlayerSlot.Player1)],
            Enemies = [Boards.Creature(4, PlayerSlot.Player2)],
        };
        var options = new TieOrderOptions([[Two, One]]);

        Agent.DecideTieOrder(board, options).ShouldBe([Two, One]);
    }

    /// <summary>
    /// A tie of twenty-one creatures has more seatings than a long holds; the count stops at the limit instead
    /// of wrapping below it, so the roll is kept at once rather than enumerated.
    /// </summary>
    [Fact]
    public void A_tie_with_more_seatings_than_the_limit_keeps_the_roll()
    {
        IReadOnlyList<CreatureId> tie = [.. Enumerable.Range(1, 21).Select(CreatureId.From)];

        Agent.DecideTieOrder(OneAboutToDie(), new TieOrderOptions([tie])).ShouldBe(tie);
    }

    /// <summary>
    /// Four acts first and is guessed to Sap One, draining the two energy Slam costs, so in the round played out
    /// Slam fizzles and only Rest, which is free, still resolves. That is a reading of the guess, not of the
    /// spells: in every world where Four does something else Slam is the cast, and the round says nothing about
    /// those. The one-step reading decides, as it does when the actor is guessed dead.
    /// </summary>
    [Fact]
    public void A_guess_that_drains_the_actor_does_not_lure_it_into_the_free_spell()
    {
        var (resources, board) = FourAboutToSapOne();

        new LookaheadAgent(ScoringWeights.Default, resources, Rules).DecideIntent(board, new IntentOption(One, [Rest.Id, TestContent.Slam])).ShouldBe(TestContent.Slam);
    }

    /// <summary>
    /// The same board read by minimax: Sap is not a guess there but the worst Four can do, and against it Slam
    /// certainly fizzles while Rest resolves, so the round decides and the one-step reading does not.
    /// </summary>
    [Fact]
    public void Minimax_keeps_the_free_spell_against_a_drain_it_cannot_avoid()
    {
        var (resources, board) = FourAboutToSapOne();

        new LookaheadAgent(ScoringWeights.Default, resources, Rules, adversarial: true).DecideIntent(board, new IntentOption(One, [Rest.Id, TestContent.Slam])).ShouldBe(Rest.Id);
    }

    /// <summary>
    /// One (two energy, knows Rest, bought Slam) for Player1; Four (knows Sap) for Player2. Four acts first.
    /// </summary>
    private static (IGameResources Resources, PlayerBoardState Board) FourAboutToSapOne()
    {
        var rester = CreatureDefinitionId.Parse("creature:rester:v1");
        var sapper = CreatureDefinitionId.Parse("creature:sapper:v1");
        var resources = GameResources.Create(
            "test",
            [.. TestContent.Resources.Creatures, Definition(rester, Rest.Id), Definition(sapper, Sap.Id)],
            [.. TestContent.Resources.Spells, Sap, Rest],
            [.. TestContent.Resources.TalentTrees],
            [.. TestContent.Resources.Tiers]);
        var one = (Boards.Creature(1, PlayerSlot.Player1) with { DefinitionId = rester, Energy = Energy.Of(2), KnownSpells = new HashSet<SpellId> { Rest.Id } }).Bought(TestContent.SlamPack);
        var four = Boards.Creature(4, PlayerSlot.Player2) with { DefinitionId = sapper, KnownSpells = new HashSet<SpellId> { Sap.Id } };
        var board = Boards.Board(PlayerSlot.Player1, [one], [four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(Four, PlayerSlot.Player2), Slot(One, PlayerSlot.Player1)],
        };
        return (resources, board);
    }

    /// <summary>
    /// Four acts first and is guessed to Rest, which leaves it the two energy Slam costs. When One's slot comes,
    /// Four has already acted, so draining it takes energy and no action (ADR 0093): Steady's three damage is the
    /// better cast. Played out as if every enemy were still to act, the drain read as a stun round and won.
    /// </summary>
    [Fact]
    public void A_drain_on_an_enemy_that_has_already_acted_this_round_is_not_played_out_as_a_stun()
    {
        var sapper = CreatureDefinitionId.Parse("creature:sapper:v1");
        var rester = CreatureDefinitionId.Parse("creature:rester:v1");
        var resources = GameResources.Create(
            "test",
            [.. TestContent.Resources.Creatures, Definition(sapper, Sap.Id, Steady.Id), Definition(rester, Rest.Id)],
            [.. TestContent.Resources.Spells, Sap, Steady, Rest],
            [.. TestContent.Resources.TalentTrees],
            [.. TestContent.Resources.Tiers]);
        var one = Boards.Creature(1, PlayerSlot.Player1) with { DefinitionId = sapper, KnownSpells = new HashSet<SpellId> { Sap.Id, Steady.Id } };
        var four = (Boards.Creature(4, PlayerSlot.Player2) with { DefinitionId = rester, KnownSpells = new HashSet<SpellId> { Rest.Id } }).Bought(TestContent.SlamPack);
        var board = Boards.Board(PlayerSlot.Player1, [one], [four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(Four, PlayerSlot.Player2), Slot(One, PlayerSlot.Player1)],
        };

        new LookaheadAgent(ScoringWeights.Default, resources, Rules).DecideIntent(board, new IntentOption(One, [Sap.Id, Steady.Id])).ShouldBe(Steady.Id);
    }

    /// <summary>
    /// Four chose Quick, and a Quick cast never crits, so Gamble is two damage to it and Steady three: the
    /// greedy agent playing Four casts Steady. Guessed at Standard, Gamble reads four and the lookahead
    /// would be playing the round out against a spell Four is not going to cast.
    /// </summary>
    [Fact]
    public void An_enemy_that_chose_quick_is_guessed_to_cast_what_it_can_roll()
    {
        var rester = CreatureDefinitionId.Parse("creature:rester:v1");
        var gambler = CreatureDefinitionId.Parse("creature:gambler:v1");
        var resources = GameResources.Create(
            "test",
            [.. TestContent.Resources.Creatures, Definition(rester, Rest.Id), Definition(gambler, Steady.Id, Gamble.Id)],
            [.. TestContent.Resources.Spells, Rest, Steady, Gamble],
            [.. TestContent.Resources.TalentTrees],
            [.. TestContent.Resources.Tiers]);
        var one = Boards.Creature(1, PlayerSlot.Player1) with { DefinitionId = rester, KnownSpells = new HashSet<SpellId> { Rest.Id } };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { DefinitionId = gambler, KnownSpells = new HashSet<SpellId> { Steady.Id, Gamble.Id } };
        var board = Boards.Board(PlayerSlot.Player1, [one], [four]) with
        {
            RoundNumber = 1,
            Timeline = [new ActivationSlot(PlayerSlot.Player2, Four, Speed.Quick, Initiative.Of(5)), Slot(One, PlayerSlot.Player1)],
        };

        new LookaheadAgent(ScoringWeights.Default, resources, Rules).Replies(board, One, Rest.Id)[Four].ShouldBe(Steady.Id);
    }

    [Fact]
    public void An_uncastable_spell_binds_no_target()
    {
        Agent.DecideTargets(FourAboutToKillTwo(), new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, []))).ShouldBeEmpty();
    }

    [Fact]
    public void Without_dice_of_its_own_evolution_and_speed_are_the_heuristic_agents()
    {
        var heuristic = new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules);
        var board = FourAboutToKillTwo();
        var evolution = new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.GuardPack]), new EvolutionOption(Two, [TestContent.GuardPack])]);

        Agent.DecideEvolution(board, evolution).Choice.ShouldBe(heuristic.DecideEvolution(board, evolution).Choice);
        Agent.DecideSpeed(board, One).ShouldBe(heuristic.DecideSpeed(board, One));
        Agent.DecideSpeed(board, One).ShouldBe(Speed.Quick);
        Agent.Weights.ShouldBe(ScoringWeights.Default);
    }

    /// <summary>
    /// ADR 0094: a purchase is read over the rounds after it, rolled on the agent's own dice, so the same dice
    /// buy the same package again: a seeded match still replays.
    /// </summary>
    [Fact]
    public void With_dice_the_same_seed_buys_the_same_package()
    {
        var (board, options) = FirstEvolution();

        var first = new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, random: new TestRandom(5)).DecideEvolution(board, options);
        var again = new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, random: new TestRandom(5)).DecideEvolution(board, options);

        var choice = first.Choice.ShouldNotBeNull();
        again.Choice.ShouldBe(choice);
        options.Creatures.Single(option => option.Creature == choice.Creature).AvailableTiers.ShouldContain(choice.Tier);
    }

    /// <summary>
    /// What ADR 0094 is for: a package worth what it opens. Seed's own spell is a sliver of defense, so the
    /// one-step reading buys the harder hit; over the rounds after, Seed is what lets the creature buy Bloom
    /// at the next evolution, and the rollouts see Smite land.
    /// </summary>
    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    public void A_package_worth_what_it_opens_is_bought_for_it(int dice)
    {
        var (resources, board, options) = SeedOrPoke();

        new HeuristicAgent(ScoringWeights.Default, resources, Rules).DecideEvolution(board, options).Choice.ShouldNotBeNull().Tier.ShouldBe(PokePack, "Seed's own spell is worth less than Poke's on the spot");
        new LookaheadAgent(ScoringWeights.Default, resources, Rules, random: new TestRandom((uint)dice)).DecideEvolution(board, options).Choice.ShouldNotBeNull().Tier.ShouldBe(SeedPack);
    }

    /// <summary>
    /// The two creatures of a side are alike at round 1, so the first stands for both: each package is read
    /// once, not once per creature, and the pick goes to the first creature offered. Once one of them is
    /// scratched they differ, and both are read, which costs the rollouts of a second creature.
    /// </summary>
    [Fact]
    public void Creatures_alike_are_read_as_one()
    {
        var (board, options) = FirstEvolution();
        var scratched = board with { Allies = [board.Allies[0], board.Allies[1] with { Health = Health.Of(19) }] };
        var alike = new Counting(new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules));
        var unlike = new Counting(new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules));
        var reading = new PurchaseReading(1, 1);

        var decision = new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: alike, random: new TestRandom(5), purchases: reading).DecideEvolution(board, options);
        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: unlike, random: new TestRandom(5), purchases: reading).DecideEvolution(scratched, options);

        decision.Choice.ShouldNotBeNull().Creature.ShouldBe(One);
        unlike.Speeds.ShouldBeGreaterThan(alike.Speeds);
    }

    /// <summary>
    /// The rollouts' decisions are the agent it is built on, in both seats: the enemy's face-down picks and
    /// the side's own remaining ones are what that agent would buy, and every round after is that agent's play.
    /// </summary>
    [Fact]
    public void With_dice_the_agent_it_is_built_on_plays_the_rounds_after_a_purchase()
    {
        var heuristic = new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules);
        var inner = Substitute.For<IPlayerAgent>();
        inner.DecideEvolution(Arg.Any<PlayerBoardState>(), Arg.Any<EvolutionOptions>()).Returns(call => heuristic.DecideEvolution(call.Arg<PlayerBoardState>(), call.Arg<EvolutionOptions>()));
        inner.DecideSpeed(Arg.Any<PlayerBoardState>(), Arg.Any<CreatureId>()).Returns(Speed.Standard);
        inner.DecideTieOrder(Arg.Any<PlayerBoardState>(), Arg.Any<TieOrderOptions>()).Returns(call => call.Arg<TieOrderOptions>().AsRolled);
        inner.DecideIntent(Arg.Any<PlayerBoardState>(), Arg.Any<IntentOption>()).Returns(TestContent.Strike);
        inner.DecideTargets(Arg.Any<PlayerBoardState>(), Arg.Any<TargetOptions>()).Returns(call => [call.Arg<TargetOptions>().LegalTargets.Candidates[0]]);
        var (board, options) = FirstEvolution();

        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: inner, random: new TestRandom(5), purchases: new PurchaseReading(1, 1)).DecideEvolution(board, options);

        inner.Received().DecideEvolution(Arg.Is<PlayerBoardState>(seen => seen.Slot == PlayerSlot.Player2), Arg.Any<EvolutionOptions>());
        inner.Received().DecideSpeed(Arg.Is<PlayerBoardState>(seen => seen.Slot == PlayerSlot.Player2), Arg.Any<CreatureId>());
        inner.Received().DecideTieOrder(Arg.Any<PlayerBoardState>(), Arg.Any<TieOrderOptions>());
        inner.Received().DecideIntent(Arg.Is<PlayerBoardState>(seen => seen.Slot == PlayerSlot.Player1), Arg.Any<IntentOption>());
        inner.Received().DecideTargets(Arg.Is<PlayerBoardState>(seen => seen.Slot == PlayerSlot.Player2), Arg.Any<TargetOptions>());
    }

    [Fact]
    public async Task Lookahead_plays_a_match_to_its_end_and_replays_identically()
    {
        var first = await DigestAsync();
        var second = await DigestAsync();

        first.Entries.Count.ShouldBe(4);
        first.DifferencesFrom(second).ShouldBeEmpty();
        first.AgentA.ShouldBe("Lookahead");
    }

    [Fact]
    public void Invalid_inputs_are_rejected()
    {
        var board = FourAboutToKillTwo();

        Should.Throw<ArgumentNullException>(() => Agent.DecideIntent(null!, new IntentOption(One, [TestContent.Strike])));
        Should.Throw<ArgumentNullException>(() => Agent.DecideIntent(board, null!));
        Should.Throw<ArgumentNullException>(() => Agent.DecideTargets(null!, new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, []))));
        Should.Throw<ArgumentNullException>(() => Agent.DecideTargets(board, null!));
        Should.Throw<InvalidOperationException>(() => Agent.DecideIntent(board, new IntentOption(One, [])));
    }

    /// <summary>
    /// One and Two (three health) for Player1; Three (three health, stunned, no slot this round) and Four
    /// (three health) for Player2. The timeline is One, Four, Two: Four strikes after One and before Two.
    /// </summary>
    /// <summary>
    /// ADR 0055: the agent a searching spec is built on plays every seat the search has to guess -- an ally
    /// that has not declared as the round is played out, and the evolution and the speed, which are not
    /// combat moves. That seam is what lets the loop search over its own last output instead of over a
    /// hand-written scorer, so it is worth pinning that the inner agent is actually asked.
    /// </summary>
    [Fact]
    public void The_agent_it_is_built_on_plays_the_seats_the_search_has_to_guess()
    {
        var inner = Substitute.For<IPlayerAgent>();
        inner.DecideIntent(Arg.Any<PlayerBoardState>(), Arg.Any<IntentOption>()).Returns(TestContent.Strike);
        var agent = new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, adversarial: false, inner);
        var board = FourAboutToKillTwo();

        agent.DecideIntent(board, new IntentOption(One, [TestContent.Slam, TestContent.Strike]));

        // Two is the ally further down the timeline that has declared nothing, so the round cannot be played
        // out without asking somebody what it casts.
        inner.Received().DecideIntent(Arg.Any<PlayerBoardState>(), Arg.Is<IntentOption>(option => option.Creature == Two));
    }

    [Fact]
    public void The_agent_it_is_built_on_decides_the_evolution_and_the_speed()
    {
        var inner = Substitute.For<IPlayerAgent>();
        var agent = new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, adversarial: false, inner);
        var board = FourAboutToKillTwo();
        var options = new EvolutionOptions(1, [new EvolutionOption(One, [TestContent.GuardPack])]);

        agent.DecideEvolution(board, options);
        agent.DecideSpeed(board, One);

        inner.Received().DecideEvolution(board, options);
        inner.Received().DecideSpeed(board, One);
    }

    /// <summary>
    /// The evaluation stays the scorer's whatever the search is built on (ADR 0055): a clone's scores are
    /// logits and a value policy's are returns under its own baseline, and neither can be summed over a
    /// round. So a spec that names an agent reads the built-in weights, and one that names a file reads it.
    /// </summary>
    [Fact]
    public void A_searching_spec_reads_an_agent_after_its_kind_and_a_bare_path_as_weights()
    {
        var weights = Substitute.For<IScoringWeightsSource>();
        weights.Load(Arg.Any<string>()).Returns(ScoringWeights.Default);
        var factory = new AgentFactory(TestContent.Resources, weights, Substitute.For<IPolicySource>());

        factory.Create(AgentSpec.Parse("lookahead:heuristic:learning/weights/stun-first.json"), Rules, new TestRandom(1))
            .ShouldBeOfType<LookaheadAgent>().Weights.ShouldBe(ScoringWeights.Default);
        weights.Received().Load("learning/weights/stun-first.json");

        weights.ClearReceivedCalls();
        factory.Create(AgentSpec.Parse("lookahead:learning/weights/search-4.json"), Rules, new TestRandom(1))
            .ShouldBeOfType<LookaheadAgent>().IsAdversarial.ShouldBeFalse();
        weights.Received().Load("learning/weights/search-4.json");

        factory.Create(AgentSpec.Parse("minimax:greedy"), Rules, new TestRandom(1))
            .ShouldBeOfType<LookaheadAgent>().IsAdversarial.ShouldBeTrue();
    }

    /// <summary>
    /// ADR 0113. A heuristic that breaks a purchase tie on dice holds state, so rollouts played on it run one
    /// after another: side by side they would take its draws in whatever order the threads ran.
    /// </summary>
    [Fact]
    public void Rollouts_run_side_by_side_only_on_an_inner_agent_that_draws_no_dice()
    {
        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: new GreedyAgent(TestContent.Resources, Rules)).RollsOutSideBySide.ShouldBeTrue();
        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: new GreedyAgent(TestContent.Resources, Rules, new TestRandom(1))).RollsOutSideBySide.ShouldBeFalse();
        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules, new TestRandom(1))).RollsOutSideBySide.ShouldBeFalse();
    }

    /// <summary>ADR 0113. A searching spec built on Greedy or a heuristic guesses with it dice-free, as the bare lookahead does, so its rollouts stay side by side.</summary>
    [Fact]
    public void A_searching_spec_built_on_a_heuristic_guesses_without_dice()
    {
        var weights = Substitute.For<IScoringWeightsSource>();
        weights.Load(Arg.Any<string>()).Returns(ScoringWeights.Default);
        var factory = new AgentFactory(TestContent.Resources, weights, Substitute.For<IPolicySource>());

        factory.Create(AgentSpec.Parse("lookahead:greedy"), Rules, new TestRandom(1)).ShouldBeOfType<LookaheadAgent>().RollsOutSideBySide.ShouldBeTrue();
        factory.Create(AgentSpec.Parse("minimax:heuristic:learning/weights/search-40.json"), Rules, new TestRandom(1)).ShouldBeOfType<LookaheadAgent>().RollsOutSideBySide.ShouldBeTrue();
        factory.Create(AgentSpec.Parse("greedy"), Rules, new TestRandom(1)).ShouldBeOfType<GreedyAgent>().RollsDice.ShouldBeTrue("a seat plays with its dice");
    }

    /// <summary>What a searching agent reads is its inner agent's file, so that is what its stamp carries.</summary>
    [Fact]
    public void A_searching_spec_stamps_as_the_agent_it_is_built_on()
    {
        var weights = Substitute.For<IScoringWeightsSource>();
        weights.Load(Arg.Any<string>()).Returns(ScoringWeights.Default);
        var factory = new AgentFactory(TestContent.Resources, weights, Substitute.For<IPolicySource>());

        factory.Resolve(AgentSpec.Parse("lookahead:heuristic:learning/weights/stun-first.json")).Version
            .ShouldBe(ScoringWeights.Default.Fingerprint);
        factory.Resolve(AgentSpec.Parse("lookahead:greedy")).Version
            .ShouldBeNull("greedy reads no file, so it fingerprints nothing");
        factory.Resolve(AgentSpec.Parse("lookahead")).Version
            .ShouldBeNull("the built-in weights are the whole identity");
    }

    /// <summary>
    /// A spec whose path opens with rounds x rollouts reads the rounds after a move the way a purchase is read
    /// (ADR 0094): the two numbers say how far and on how many dice, and what follows names the weights or
    /// the agent exactly as before. Both numbers are at least one, and a spec without the opening reads the
    /// round alone, as every spec written before it does.
    /// </summary>
    [Fact]
    public void A_searching_spec_may_read_the_rounds_after_a_move()
    {
        var weights = Substitute.For<IScoringWeightsSource>();
        weights.Load(Arg.Any<string>()).Returns(ScoringWeights.Default with { Kill = 7 });
        var factory = new AgentFactory(TestContent.Resources, weights, Substitute.For<IPolicySource>());

        var bare = factory.Create(AgentSpec.Parse("lookahead:2x3"), Rules, new TestRandom(1)).ShouldBeOfType<LookaheadAgent>();
        bare.Combat.ShouldBe(new CombatReading(2, 3));
        bare.Weights.ShouldBe(ScoringWeights.Default);

        var onWeights = factory.Create(AgentSpec.Parse("lookahead:2x3:learning/weights/search-4.json"), Rules, new TestRandom(1)).ShouldBeOfType<LookaheadAgent>();
        onWeights.Combat.ShouldBe(new CombatReading(2, 3));
        onWeights.Weights.Kill.ShouldBe(7);
        weights.Received().Load("learning/weights/search-4.json");

        var onAgent = factory.Create(AgentSpec.Parse("minimax:1x2:greedy"), Rules, new TestRandom(1)).ShouldBeOfType<LookaheadAgent>();
        onAgent.Combat.ShouldBe(new CombatReading(1, 2));
        onAgent.IsAdversarial.ShouldBeTrue();

        factory.Create(AgentSpec.Parse("lookahead"), Rules, new TestRandom(1)).ShouldBeOfType<LookaheadAgent>().Combat.ShouldBe(CombatReading.None);
        Should.Throw<ArgumentException>(() => factory.Create(AgentSpec.Parse("lookahead:0x2"), Rules, new TestRandom(1)));
        Should.Throw<ArgumentException>(() => factory.Create(AgentSpec.Parse("lookahead:2x0"), Rules, new TestRandom(1)));
    }

    /// <summary>
    /// ADR 0110: the round of <see cref="Targets_go_to_the_enemy_whose_death_changes_the_rest_of_the_round" />,
    /// with the spell chosen at the slot. The search reads every spell and target set from this slot on, and
    /// Four, still ahead, chooses at its own slot: killing it is still what keeps Two alive.
    /// </summary>
    [Fact]
    public void At_the_slot_the_action_goes_to_the_enemy_whose_death_changes_the_rest_of_the_round()
    {
        var board = FourAboutToKillTwo();
        var options = ActionOptions.Of(board.Allies[0], [.. board.Allies, .. board.Enemies], TestContent.Resources);

        AtActivation().DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Strike, [Four]));
    }

    /// <summary>
    /// ADR 0110: the round of <see cref="The_intent_is_the_spell_whose_round_ends_best_not_the_one_that_scores_best_on_its_own" />
    /// at the slot. Declared before combat, the stun wins there because the strike's target is left to the one-step
    /// reading, which cannot tell the two kills apart and leaves Four to kill Two. Chosen at the slot, the spell
    /// and its target are read together: the strike on Four keeps Two alive, and Two then finishes Three, which
    /// ends the match inside the round and outranks the stun.
    /// </summary>
    [Fact]
    public void At_the_slot_a_spell_and_its_target_are_read_together()
    {
        var weights = ScoringWeights.Default with { Stun = 0 };
        var board = FourAboutToKillTwo() with
        {
            Allies = [(FourAboutToKillTwo().Allies[0] with { Energy = Energy.Of(2) }).Bought(TestContent.SlamPack), FourAboutToKillTwo().Allies[1]],
            Timeline = [Slot(One, PlayerSlot.Player1), Slot(Four, PlayerSlot.Player2), Slot(Two, PlayerSlot.Player1)],
        };
        var options = ActionOptions.Of(board.Allies[0], [.. board.Allies, .. board.Enemies], TestContent.Resources);
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        new LookaheadAgent(weights, TestContent.Resources, rules).DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Strike, [Four]));
        new LookaheadAgent(weights, TestContent.Resources, Rules).DecideIntent(board, new IntentOption(One, [TestContent.Slam, TestContent.Strike])).ShouldBe(TestContent.Slam, "declared before combat");
    }

    /// <summary>
    /// A slot choice log is handed what the slot read: every spell the actor could cast, each at the best of its
    /// target sets, beside the one chosen. That is the counterfactual a spell is measured on decision by decision.
    /// </summary>
    [Fact]
    public void At_the_slot_the_log_is_handed_every_castable_spell_beside_the_one_chosen()
    {
        var board = FourAboutToKillTwo();
        var options = ActionOptions.Of(board.Allies[0], [.. board.Allies, .. board.Enemies], TestContent.Resources);
        var log = Substitute.For<ISlotChoiceLog>();
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, rules, log: log).DecideAction(board, options);

        log.Received(1).Record(Arg.Is<SlotChoice>(choice =>
            choice.Actor == One
            && choice.Chosen == TestContent.Strike
            && choice.Spells.Select(spell => spell.Spell).Order().SequenceEqual(options.Spells.Select(offered => offered.Spell).Order())));
    }

    /// <summary>
    /// The log ranks the spells the way the choice did: outcome, then the outcome against the enemy's worst reply,
    /// then score. Read on outcome and score alone, a spell was logged at a winning cast the agent had passed over
    /// because the enemy's reply undoes it, and the chosen spell read as behind it.
    /// </summary>
    [Fact]
    public void At_the_slot_the_spell_chosen_is_logged_at_the_top_of_the_order_it_was_chosen_on()
    {
        var board = FourAboutToKillTwo();
        var options = ActionOptions.Of(board.Allies[0], [.. board.Allies, .. board.Enemies], TestContent.Resources);
        var log = Substitute.For<ISlotChoiceLog>();
        SlotChoice? logged = null;
        log.Record(Arg.Do<SlotChoice>(choice => logged = choice));
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, rules, log: log).DecideAction(board, options);

        logged.ShouldNotBeNull().Spells.MaxBy(spell => (spell.Outcome, spell.Robust, spell.Score))!.Spell.ShouldBe(logged.Chosen);
    }

    /// <summary>
    /// Nobody declares under this rule, so the lookahead takes no creature still ahead to have chosen anything:
    /// each chooses at its slot (ADR 0110).
    /// </summary>
    [Fact]
    public void At_the_slot_no_creature_ahead_is_taken_to_have_chosen_a_spell()
    {
        AtActivation().Replies(FourAboutToKillTwo(), One, TestContent.Strike).Values.ShouldAllBe(spell => spell == null);
    }

    /// <summary>
    /// An ally still ahead is asked by the agent the search is built on, on the board it would be shown at its
    /// slot: the round as the playout left it, the cursor at that slot, and every action since the real cursor
    /// revealed, the actor's own first (ADR 0110). Here One kills Four, so Two is asked at the third slot with
    /// One's strike the one action revealed.
    /// </summary>
    [Fact]
    public void At_the_slot_an_ally_ahead_is_asked_on_the_board_its_slot_would_show()
    {
        var board = FourAboutToKillTwo();
        var options = new ActionOptions(One, [new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Four]))]);
        var inner = Substitute.For<IPlayerAgent>();
        inner.DecideAction(Arg.Any<PlayerBoardState>(), Arg.Any<ActionOptions>()).Returns(new ChosenAction(TestContent.Strike, [Three]));
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, rules, inner: inner).DecideAction(board, options);

        inner.Received().DecideAction(
            Arg.Is<PlayerBoardState>(view =>
                view.ActivationCursor == 2
                && view.SubPhase == RoundSubPhase.Activation
                && view.RevealedActions.Count == 1
                && view.RevealedActions[0].Actor == One
                && view.Enemies.Single(enemy => enemy.Id == Four).IsDead),
            Arg.Is<ActionOptions>(offered => offered.Actor == Two));
    }

    /// <summary>The minimax decides an action at the slot among the pairs on offer, its floor read from this slot on.</summary>
    [Fact]
    public void At_the_slot_the_minimax_chooses_among_the_pairs_on_offer()
    {
        var board = FourAboutToKillTwo();
        var options = ActionOptions.Of(board.Allies[0], [.. board.Allies, .. board.Enemies], TestContent.Resources);
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        var chosen = new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, rules, adversarial: true).DecideAction(board, options);

        chosen.ShouldBe(new ChosenAction(TestContent.Strike, [Four]), "killing Four is the move no reply can answer");
    }

    /// <summary>
    /// Four starts the round with no energy and knows Strike, Bolt and Hex, the last two at two energy. Three,
    /// ahead of it, can only Gift two energy, and gives it to Four for the Bolt it unlocks, so at Four's slot both
    /// are affordable. Priced at next to nothing by these weights, Hex's stun is not what Four would choose, but it is the
    /// reply that costs One's side most: it takes the kill Two would make on Four on the last slot. The minimax has to try
    /// a spell the enemy can only pay for at its slot (ADR 0110), not only the ones it could when the round began.
    /// </summary>
    [Fact]
    public void At_the_slot_the_minimax_tries_a_reply_the_enemy_can_only_afford_when_its_slot_comes()
    {
        var gifter = CreatureDefinitionId.Parse("creature:gifter:v1");
        var hexer = CreatureDefinitionId.Parse("creature:hexer:v1");
        var resources = GameResources.Create(
            "test",
            [.. TestContent.Resources.Creatures, Definition(gifter, Gift.Id), Definition(hexer, TestContent.Strike, Bolt.Id, Hex.Id)],
            [.. TestContent.Resources.Spells, Gift, Bolt, Hex],
            [.. TestContent.Resources.TalentTrees],
            [.. TestContent.Resources.Tiers]);
        // One is immune to a stun, so Two, who still has to act, is the one a Hex can take anything from.
        var one = Boards.Creature(1, PlayerSlot.Player1) with { StunImmunityRounds = 1 };
        var two = Boards.Creature(2, PlayerSlot.Player1);
        var three = Boards.Creature(3, PlayerSlot.Player2) with { DefinitionId = gifter, KnownSpells = new HashSet<SpellId> { Gift.Id } };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { DefinitionId = hexer, Health = Health.Of(5), Energy = Energy.Of(0), KnownSpells = new HashSet<SpellId> { TestContent.Strike, Bolt.Id, Hex.Id } };
        var board = Boards.Board(PlayerSlot.Player1, [one, two], [three, four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(One, PlayerSlot.Player1), Slot(Three, PlayerSlot.Player2), Slot(Four, PlayerSlot.Player2), Slot(Two, PlayerSlot.Player1)],
        };
        var weights = ScoringWeights.Default with { Stun = 0.5 };
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        var replies = new LookaheadAgent(weights, resources, rules, adversarial: true).Replies(board, One, TestContent.Strike);

        replies[Four].ShouldBe(Hex.Id);
    }

    /// <summary>ADR 0110: the factory builds every searching agent for a rule set that declares no intent.</summary>
    [Theory]
    [InlineData("lookahead")]
    [InlineData("minimax")]
    [InlineData("lookahead:2x3")]
    [InlineData("minimax:greedy")]
    [InlineData("explore:0.2:lookahead")]
    [InlineData("opening:jab:minimax")]
    public void The_factory_builds_a_searching_agent_for_a_rule_set_that_declares_no_intent(string spec)
    {
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        Handlers.Agents().Create(AgentSpec.Parse(spec), rules, new TestRandom(1)).ShouldNotBeNull();
    }

    [Fact]
    public async Task Lookahead_plays_a_match_at_the_slot_to_its_end_and_replays_identically()
    {
        var first = await DigestAsync(declaration: CombatDeclaration.AtActivation);
        var second = await DigestAsync(declaration: CombatDeclaration.AtActivation);

        first.Entries.Count.ShouldBe(4);
        first.DifferencesFrom(second).ShouldBeEmpty();
    }

    [Fact]
    public async Task Minimax_reading_ahead_plays_a_match_at_the_slot_to_its_end()
    {
        var digest = await DigestAsync("minimax:1x1", CombatDeclaration.AtActivation);

        digest.Entries.Count.ShouldBe(4);
    }

    [Theory]
    [InlineData("lookahead")]
    [InlineData("minimax")]
    [InlineData("lookahead:2x3")]
    [InlineData("minimax:greedy")]
    [InlineData("explore:0.2:lookahead")]
    [InlineData("opening:jab:minimax")]
    public void The_factory_still_builds_a_searching_agent_for_the_hidden_intent_rule(string spec)
    {
        var agent = Handlers.Agents().Create(AgentSpec.Parse(spec), Rules, new TestRandom(1));

        agent.ShouldNotBeNull();
        Rules.CombatDeclaration.ShouldBe(CombatDeclaration.HiddenIntent);
    }

    /// <summary>The agents that read the board as it stands are built for either rule (ADR 0110).</summary>
    [Theory]
    [InlineData("random")]
    [InlineData("greedy")]
    [InlineData("explore:0.2")]
    [InlineData("opening:jab")]
    public void The_factory_builds_an_agent_that_reads_the_board_as_it_stands_for_a_rule_set_that_declares_no_intent(string spec)
    {
        var rules = Rules.WithCombatDeclaration(CombatDeclaration.AtActivation);

        Handlers.Agents().Create(AgentSpec.Parse(spec), rules, new TestRandom(1)).ShouldNotBeNull();
    }

    /// <summary>The depth is part of the stamp, and what the agent reads is still the weights file after it.</summary>
    [Fact]
    public void A_spec_that_reads_the_rounds_after_a_move_stamps_as_the_weights_it_reads()
    {
        var weights = Substitute.For<IScoringWeightsSource>();
        weights.Load(Arg.Any<string>()).Returns(ScoringWeights.Default);
        var factory = new AgentFactory(TestContent.Resources, weights, Substitute.For<IPolicySource>());

        var resolved = factory.Resolve(AgentSpec.Parse("lookahead:2x3:learning/weights/stun-first.json"));

        resolved.Version.ShouldBe(ScoringWeights.Default.Fingerprint);
        resolved.Path.ShouldBe("2x3:learning/weights/stun-first.json", "the depth stays in the stamp");
        factory.Resolve(AgentSpec.Parse("lookahead:2x3:heuristic:learning/weights/stun-first.json")).Version.ShouldBe(ScoringWeights.Default.Fingerprint);
        factory.Resolve(AgentSpec.Parse("lookahead:2x3")).Version.ShouldBeNull("the built-in weights are the whole identity");
    }

    /// <summary>
    /// Two enemies at three health that have both acted, and One, alone and at three health, strikes last and
    /// kills whichever it hits. The round reads the same either way, so the one-round reading keeps the first
    /// target by order. But the enemy left standing races One next round: each kills the other outright, so
    /// both go Quick (ADR 0084) and the initiative decides it. Four is the fast enemy and wins that race, Three
    /// the slow one and loses it, which ends the match inside the round read either way, one way a loss and
    /// the other a win. A reading of the round after the move hits Four, so that the enemy left standing is
    /// the one whose death it can see.
    /// </summary>
    [Fact]
    public void Reading_the_rounds_after_a_move_hits_the_enemy_whose_survival_costs_next_round()
    {
        var one = Boards.Creature(1, PlayerSlot.Player1) with { Health = Health.Of(3) };
        var three = Boards.Creature(3, PlayerSlot.Player2) with { Health = Health.Of(3), BaseInitiative = Initiative.Of(1), CurrentInitiative = Initiative.Of(1) };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(3), BaseInitiative = Initiative.Of(9), CurrentInitiative = Initiative.Of(9) };
        var board = Boards.Board(PlayerSlot.Player1, [one], [three, four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(Three, PlayerSlot.Player2), Slot(Four, PlayerSlot.Player2), Slot(One, PlayerSlot.Player1)],
            ActivationCursor = 2,
        };
        var options = new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]));

        Agent.DecideTargets(board, options).ShouldBe([Three], "the round reads alike either way, so the first target by order is kept");
        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, random: new TestRandom(3), combat: new CombatReading(1, 2))
            .DecideTargets(board, options).ShouldBe([Four]);
    }

    /// <summary>Without dice the rounds after a move cannot be rolled, so the reading is the round alone.</summary>
    [Fact]
    public void Without_dice_the_rounds_after_a_move_are_not_read()
    {
        var board = FourAboutToKillTwo();
        var options = new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]));

        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, combat: new CombatReading(4, 4))
            .DecideTargets(board, options).ShouldBe(Agent.DecideTargets(board, options));
    }

    [Fact]
    public async Task Reading_the_rounds_after_a_move_replays_identically()
    {
        var first = await DigestAsync("lookahead:1x2");
        var second = await DigestAsync("lookahead:1x2");

        first.Entries.Count.ShouldBe(4);
        first.DifferencesFrom(second).ShouldBeEmpty();
        first.AgentA.ShouldBe("Lookahead:1x2");
    }

    private static LookaheadAgent AtActivation() =>
        new(ScoringWeights.Default, TestContent.Resources, Rules.WithCombatDeclaration(CombatDeclaration.AtActivation));

    private static PlayerBoardState FourAboutToKillTwo()
    {
        var one = Boards.Creature(1, PlayerSlot.Player1);
        var two = Boards.Creature(2, PlayerSlot.Player1) with { Health = Health.Of(3) };
        var three = Boards.Creature(3, PlayerSlot.Player2) with { Health = Health.Of(3), IsStunned = true, Conditions = [new ConditionSnapshot(Stun.For(1), 1)] };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(3) };
        return Boards.Board(PlayerSlot.Player1, [one, two], [three, four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(One, PlayerSlot.Player1), Slot(Four, PlayerSlot.Player2), Slot(Two, PlayerSlot.Player1)],
        };
    }

    private static CreatureDefinition Definition(CreatureDefinitionId id, params SpellId[] starting) =>
        CreatureDefinition.Create(id, id.Value, CreatureClass.Creature, new CreatureStats(Health.Of(20), Energy.Of(0), Defense.Of(0), Initiative.Of(5), CriticalChance.Of(0.05)), TestContent.Tree, [.. starting]);

    /// <summary>A free drain an enemy can guess-cast on the actor before its slot.</summary>
    private static Spell Sap { get; } = Spell.Create(
        SpellId.Parse("spell:sap:v1"), "Sap", SpellType.Offensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Enemy), [EnergyDrain.Of(2)]);

    /// <summary>Three damage, no critical: what a creature that cannot crit takes.</summary>
    private static Spell Steady { get; } = Spell.Create(
        SpellId.Parse("spell:steady:v1"), "Steady", SpellType.Offensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Enemy), [Damage.Of(3)]);

    /// <summary>Two damage that always crits for four, on a Standard cast; two on a Quick one, which never crits.</summary>
    private static Spell Gamble { get; } = Spell.Create(
        SpellId.Parse("spell:gamble:v1"), "Gamble", SpellType.Offensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.Of(1)),
        TargetingSpec.SingleTarget(TargetOrigin.Enemy), [Damage.Of(2)]);

    /// <summary>Two energy to an ally, for free: how an enemy comes to afford at its slot what it could not before.</summary>
    private static Spell Gift { get; } = Spell.Create(
        SpellId.Parse("spell:gift:v1"), "Gift", SpellType.Defensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Ally), [EnergyGain.Of(2)]);

    /// <summary>Five damage on an enemy, for two energy: what makes a Gift worth giving.</summary>
    private static Spell Bolt { get; } = Spell.Create(
        SpellId.Parse("spell:bolt:v1"), "Bolt", SpellType.Offensive, CreatureClass.Creature, new SpellStats(Energy.Of(2), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Enemy), [Damage.Of(5)]);

    /// <summary>A one-round stun on an enemy, for two energy.</summary>
    private static Spell Hex { get; } = Spell.Create(
        SpellId.Parse("spell:hex:v1"), "Hex", SpellType.Offensive, CreatureClass.Creature, new SpellStats(Energy.Of(2), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Enemy), [Stun.For(1)]);

    /// <summary>A free spell that gives its caster energy: what still resolves when every paid spell would fizzle.</summary>
    private static Spell Rest { get; } = Spell.Create(
        SpellId.Parse("spell:rest:v1"), "Rest", SpellType.Defensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.None),
        TargetingSpec.SingleTarget(TargetOrigin.Self), [EnergyGain.Of(2)]);

    private static PlayerBoardState OneAboutToDie()
    {
        var one = Boards.Creature(1, PlayerSlot.Player1) with { Health = Health.Of(3) };
        var two = Boards.Creature(2, PlayerSlot.Player1);
        var four = Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(6) };
        return Boards.Board(PlayerSlot.Player1, [one, two], [four]) with
        {
            RoundNumber = 1,
            Timeline = [Slot(Two, PlayerSlot.Player1), Slot(Four, PlayerSlot.Player2), Slot(One, PlayerSlot.Player1)],
        };
    }

    /// <summary>
    /// An agent the lookahead is built on may draw dice of its own (`lookahead:random`, `lookahead:explore:...`),
    /// and rollouts played side by side would take those draws in whatever order the threads ran, so the same
    /// seed would no longer buy the same package. Only the heuristic's rollouts run side by side; any other
    /// agent is asked one rollout at a time.
    /// </summary>
    [Fact]
    public void An_agent_it_is_built_on_other_than_the_heuristic_is_never_asked_from_two_rollouts_at_once()
    {
        var inner = new Exclusive(new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules));
        var (board, options) = FirstEvolution();

        new LookaheadAgent(ScoringWeights.Default, TestContent.Resources, Rules, inner: inner, random: new TestRandom(5), purchases: new PurchaseReading(1, 4)).DecideEvolution(board, options);

        inner.MostAtOnce.ShouldBe(1);
    }

    /// <summary>The agent it wraps, recording the most calls it was ever inside at once.</summary>
    private sealed class Exclusive(IPlayerAgent inner) : IPlayerAgent
    {
        private int _inside;
        private int _most;

        public int MostAtOnce => _most;

        public EvolutionDecision DecideEvolution(PlayerBoardState board, EvolutionOptions options) => Inside(() => inner.DecideEvolution(board, options));

        public Speed DecideSpeed(PlayerBoardState board, CreatureId creature) => Inside(() => inner.DecideSpeed(board, creature));

        public IReadOnlyList<CreatureId> DecideTieOrder(PlayerBoardState board, TieOrderOptions options) => Inside(() => inner.DecideTieOrder(board, options));

        public SpellId DecideIntent(PlayerBoardState board, IntentOption intentOption) => Inside(() => inner.DecideIntent(board, intentOption));

        public IReadOnlyList<CreatureId> DecideTargets(PlayerBoardState board, TargetOptions options) => Inside(() => inner.DecideTargets(board, options));

        private T Inside<T>(Func<T> decide)
        {
            var now = Interlocked.Increment(ref _inside);
            InterlockedMax(ref _most, now);
            try
            {
                // Long enough that two rollouts asking at once overlap here rather than slip past each other.
                Thread.Sleep(1);
                return decide();
            }
            finally
            {
                Interlocked.Decrement(ref _inside);
            }
        }

        private static void InterlockedMax(ref int target, int value)
        {
            var seen = Volatile.Read(ref target);
            while (value > seen)
            {
                var previous = Interlocked.CompareExchange(ref target, value, seen);
                if (previous == seen)
                {
                    return;
                }

                seen = previous;
            }
        }
    }

    /// <summary>The agent it wraps, counting the speeds it is asked for: one per creature per round played.</summary>
    private sealed class Counting(IPlayerAgent inner) : IPlayerAgent
    {
        public int Speeds { get; private set; }

        public EvolutionDecision DecideEvolution(PlayerBoardState board, EvolutionOptions options) => inner.DecideEvolution(board, options);

        public Speed DecideSpeed(PlayerBoardState board, CreatureId creature)
        {
            Speeds++;
            return inner.DecideSpeed(board, creature);
        }

        public IReadOnlyList<CreatureId> DecideTieOrder(PlayerBoardState board, TieOrderOptions options) => inner.DecideTieOrder(board, options);

        public SpellId DecideIntent(PlayerBoardState board, IntentOption intentOption) => inner.DecideIntent(board, intentOption);

        public IReadOnlyList<CreatureId> DecideTargets(PlayerBoardState board, TargetOptions options) => inner.DecideTargets(board, options);
    }

    private static readonly TierId SeedPack = TierId.Parse("tier:seed:v1");

    private static readonly TierId BloomPack = TierId.Parse("tier:bloom:v1");

    private static readonly TierId PokePack = TierId.Parse("tier:poke:v1");

    /// <summary>
    /// Three packages and nothing else: Seed teaches Husk, one point of defense on the caster; Bloom, behind
    /// Seed, teaches Smite, twenty damage, a full health; Poke teaches four damage, one more than the Strike
    /// every creature starts with. A started match's first Evolution, as Player1 is shown it. Played out by
    /// Greedy on a hundred seeds with the first pick forced, opening Seed won 69 and opening Poke 38: the
    /// one-step reading's pick is the worse one, on the match and not only on the rollouts. At fifteen damage
    /// it is the other way round, 29 to 49, which is why Smite one-shoots here.
    /// </summary>
    private static (IGameResources Resources, PlayerBoardState Board, EvolutionOptions Options) SeedOrPoke()
    {
        var husk = Free("spell:husk:v1", "Husk", TargetOrigin.Self, DefenseBuff.Of(1, Duration.OfRounds(1)));
        var smite = Free("spell:smite:v1", "Smite", TargetOrigin.Enemy, Damage.Of(20));
        var poke = Free("spell:poke:v1", "Poke", TargetOrigin.Enemy, Damage.Of(4));
        var resources = GameResources.Create(
            "test",
            [.. TestContent.Resources.Creatures],
            [.. TestContent.Resources.Spells, husk, smite, poke],
            [.. TestContent.Resources.TalentTrees],
            [
                Tier.Create(SeedPack, "Seed", 1, [], [husk.Id], Initiative.Of(1)),
                Tier.Create(BloomPack, "Bloom", 2, [SeedPack], [smite.Id], Initiative.Of(1)),
                Tier.Create(PokePack, "Poke", 1, [], [poke.Id], Initiative.Of(1)),
            ]);
        var match = Match.Create(MatchId.New(), resources, Rules, new TestRandom(1));
        match.Join(MatchStore.Alice, MatchStore.Roster(Rules)).IsSuccess.ShouldBeTrue();
        match.Join(MatchStore.Bob, MatchStore.Roster(Rules)).IsSuccess.ShouldBeTrue();
        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);
        var offers = board.Allies.Select(creature => new EvolutionOption(creature.Id, TierEligibility.AvailableTiers(creature, resources))).ToList();
        return (resources, board, new EvolutionOptions(Rules.EvolutionPicksIn(1), offers));
    }

    private static Spell Free(string id, string name, TargetOrigin origin, Effect effect) =>
        Spell.Create(SpellId.Parse(id), name, SpellType.Offensive, CreatureClass.Creature, new SpellStats(Energy.Of(0), CriticalChance.None), TargetingSpec.SingleTarget(origin), [effect]);

    /// <summary>A started match's first Evolution as Player1 is shown it, with the packages each of its creatures can buy.</summary>
    private static (PlayerBoardState Board, EvolutionOptions Options) FirstEvolution()
    {
        var match = new MatchStore().Started(Rules, new TestRandom(1));
        var board = PlayerBoardStateProjection.Build(match, PlayerSlot.Player1);
        var offers = board.Allies.Select(creature => new EvolutionOption(creature.Id, TierEligibility.AvailableTiers(creature, TestContent.Resources))).ToList();
        return (board, new EvolutionOptions(Rules.EvolutionPicksIn(1), offers));
    }

    private static ActivationSlot Slot(CreatureId creature, PlayerSlot owner) =>
        new(owner, creature, Speed.Standard, Initiative.Of(5));

    private static async Task<BenchmarkDigest> DigestAsync(string agentA = "lookahead", CombatDeclaration declaration = CombatDeclaration.HiddenIntent)
    {
        var store = new MatchStore();
        var runner = new EvaluationRunner(Handlers.Runner(store.Workflow, new TestRandomFactory()), TestContent.Resources);
        var rules = MatchStore.TwoOnTwo(roundCap: 8).WithCombatDeclaration(declaration);
        var spec = AgentSpec.Parse(agentA);
        var stamp = RunStamp.Create(new EngineVersion("abc123def456", false), TestContent.Resources, rules, FeatureSchema.Build(TestContent.Resources, rules), spec.ToString(), "Greedy", 1);
        var scenario = new EvaluationScenario { RuleSet = rules, Roster = MatchStore.Roster(rules), AgentA = spec, AgentB = AgentSpec.Greedy, Seeds = [3, 4] };
        return BenchmarkDigest.Of(await runner.RunAsync(scenario, stamp, TestContext.Current.CancellationToken));
    }
}
