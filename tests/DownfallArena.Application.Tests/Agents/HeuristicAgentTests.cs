using DownfallArena.Application.Agents;
using DownfallArena.Application.Evaluation;
using DownfallArena.Application.Learning;
using DownfallArena.Application.Matches.Projections;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Matches.Rules.Combat;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Randomness;
using DownfallArena.SharedKernel.Stats;
using NSubstitute;

namespace DownfallArena.Application.Tests.Agents;

public sealed class HeuristicAgentTests
{
    private static readonly RuleSet Rules = MatchStore.TwoOnTwo();
    private static readonly HeuristicAgent Agent = new(ScoringWeights.Default, TestContent.Resources, Rules);
    private static readonly CreatureId One = CreatureId.From(1);
    private static readonly CreatureId Two = CreatureId.From(2);
    private static readonly CreatureId Three = CreatureId.From(3);
    private static readonly CreatureId Four = CreatureId.From(4);

    [Fact]
    public void A_tie_order_keeps_the_order_the_roll_off_left()
    {
        var options = new TieOrderOptions([[Two, One]]);

        Agent.DecideTieOrder(Board(enemyHealth: 20), options).ShouldBe([Two, One]);
    }

    [Fact]
    public void The_intent_is_the_spell_with_the_best_expected_outcome()
    {
        var board = Board(enemyHealth: 20);
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        Agent.DecideIntent(board, option).ShouldBe(TestContent.Rend, "a bleed of 19 is worth more than 3 damage");
        new HeuristicAgent(ScoringWeights.Default with { Bleed = 0 }, TestContent.Resources, Rules).DecideIntent(board, option).ShouldBe(TestContent.Strike);
        Agent.DecideIntent(Board(enemyHealth: 3), option).ShouldBe(TestContent.Strike, "a kill beats a bleed");
    }

    /// <summary>
    /// ADR 0039. Creature Two acts first on the timeline and has already declared Strike, which kills Three.
    /// Hitting a corpse scores nothing at all (ADR 0040), and Four's armour takes all of Strike, so Guard wins
    /// and One spends its round on itself instead. Both readings this needs are public and were already on the
    /// board state: the timeline says who acts first, and the player's own intents say what it has declared.
    /// </summary>
    [Fact]
    public void A_creature_does_not_aim_at_an_enemy_its_own_team_already_kills_first()
    {
        var board = OneEnemyToKill();
        var option = new IntentOption(One, [TestContent.Guard, TestContent.Strike]);

        Agent.DecideIntent(board, option).ShouldBe(TestContent.Strike, "nothing says the enemy is spoken for");
        Agent.DecideIntent(WithAllyStriking(board), option).ShouldBe(TestContent.Guard, "Two kills it first, so Strike is a wasted round");
    }

    /// <summary>
    /// ADR 0099. The same declarations with Three the last enemy standing: Two's kill ends the match, so the round
    /// One would spend on itself never comes, and if Two's kill does not land -- Two stunned, Three healed before
    /// it -- One's Strike is the win. A kill that ends the match is never a wasted round.
    /// </summary>
    [Fact]
    public void The_kill_that_ends_the_match_is_taken_even_when_an_ally_is_already_on_it()
    {
        var option = new IntentOption(One, [TestContent.Guard, TestContent.Strike]);

        Agent.DecideIntent(WithAllyStriking(OneEnemyLeft()), option).ShouldBe(TestContent.Strike);
    }

    /// <summary>
    /// ADR 0099. With kills priced at nothing and bleeds at ten, Rend outscores Strike on any target. Strike still
    /// takes the last enemy, because that cast wins the match and no score is worth more than a win. With a second
    /// enemy standing the same kill wins nothing, and the score decides again.
    /// </summary>
    [Fact]
    public void A_cast_that_wins_the_match_outranks_any_score_whatever_the_weights()
    {
        var agent = new HeuristicAgent(ScoringWeights.Default with { Kill = 0, Bleed = 10 }, TestContent.Resources, Rules);
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);

        agent.DecideIntent(Board(enemyHealth: 3, enemy2Health: 0), option).ShouldBe(TestContent.Strike);
        agent.DecideIntent(Board(enemyHealth: 3, enemy2Health: 20), option).ShouldBe(TestContent.Rend);
    }

    /// <summary>
    /// The two tests the reading has to pass to be a reading of the board and not of the clock: an ally that
    /// declared but acts *after* the actor takes nothing away, and neither does one earlier on the timeline
    /// that has not declared yet. Declaration order is not timeline order, so both are real cases.
    /// </summary>
    [Fact]
    public void An_ally_counts_only_when_it_both_acts_first_and_has_already_declared()
    {
        var board = OneEnemyToKill();
        var option = new IntentOption(One, [TestContent.Guard, TestContent.Strike]);
        var declaredButLater = WithAllyStriking(board) with
        {
            Timeline = [Slot(One), Slot(Two)],
        };
        var firstButSilent = WithAllyStriking(board) with { Intents = [] };

        Agent.DecideIntent(declaredButLater, option).ShouldBe(TestContent.Strike, "Two swings after One, so the enemy is still there");
        Agent.DecideIntent(firstButSilent, option).ShouldBe(TestContent.Strike, "Two acts first but has chosen nothing yet");
    }

    /// <summary>
    /// The same board with Four standing too, behind enough armour that Strike takes none of its health: Three is
    /// the one enemy Strike can kill, and killing it does not end the match.
    /// </summary>
    private static PlayerBoardState OneEnemyToKill()
    {
        var board = OneEnemyLeft();
        var four = board.Enemies[1] with { Health = Health.Of(20), TotalDefense = Defense.Of(10) };
        return board with { Enemies = [board.Enemies[0], four] };
    }

    /// <summary>One (Strike, Guard, one energy) and Two beside it, against a single enemy Strike kills.</summary>
    private static PlayerBoardState OneEnemyLeft()
    {
        var one = Boards.Creature(1, PlayerSlot.Player1) with
        {
            Energy = Energy.Of(1),
            KnownSpells = new HashSet<SpellId> { TestContent.Strike, TestContent.Guard },
        };
        var two = Boards.Creature(2, PlayerSlot.Player1) with { KnownSpells = new HashSet<SpellId> { TestContent.Strike } };
        var three = Boards.Creature(3, PlayerSlot.Player2) with { Health = Health.Of(3) };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(0) };
        return Boards.Board(PlayerSlot.Player1, [one, two], [three, four]);
    }

    /// <summary>The same board, with Two ahead of One on the timeline and already committed to Strike.</summary>
    private static PlayerBoardState WithAllyStriking(PlayerBoardState board) => board with
    {
        Timeline = [Slot(Two), Slot(One)],
        Intents = [new CombatIntent(Two, TestContent.Strike)],
    };

    private static ActivationSlot Slot(CreatureId creature) =>
        new(PlayerSlot.Player1, creature, Speed.Standard, Initiative.Of(5));

    /// <summary>ADR 0085: the creatures after a slot on the timeline are the ones still to act this round.</summary>
    [Fact]
    public void The_creatures_still_to_act_are_the_ones_after_the_slot()
    {
        var board = WithAllyStriking(Board(enemyHealth: 20)) with { Timeline = [Slot(Two), Slot(One), Slot(Three)] };

        Foresight.StillToAct(board, Two).ShouldBe([One, Three], ignoreOrder: true);
        Foresight.StillToAct(board, Three).ShouldBeEmpty();
        Foresight.StillToAct(board, Four).ShouldBeNull();
    }

    [Fact]
    public void Targets_go_to_the_creature_the_spell_can_kill()
    {
        var board = Board(enemyHealth: 20, enemy1Health: 3);

        Agent.DecideTargets(board, new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]))).ShouldBe([Three]);
        Agent.DecideTargets(Board(enemyHealth: 20, enemy2Health: 3), new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]))).ShouldBe([Four]);
    }

    [Fact]
    public void A_multi_target_spell_takes_every_target_worth_taking()
    {
        var board = Board(enemyHealth: 20, actorEnergy: 2, actorSpells: [TestContent.Strike, TestContent.Slam]);

        Agent.DecideTargets(board, new TargetOptions(One, TestContent.Slam, new LegalTargets(1, 2, [Three, Four]))).ShouldBe([Three, Four]);
        Agent.DecideIntent(board, new IntentOption(One, [TestContent.Slam, TestContent.Strike])).ShouldBe(TestContent.Slam);
    }

    [Fact]
    public void An_uncastable_spell_binds_no_target()
    {
        Agent.DecideTargets(Board(enemyHealth: 20), new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, []))).ShouldBeEmpty();
    }

    [Fact]
    public void Speed_is_quick_when_a_kill_is_on_the_table()
    {
        Agent.DecideSpeed(Board(enemyHealth: 3), One).ShouldBe(Speed.Quick);
    }

    /// <summary>The creature crits five times in a hundred, and the extra damage is priced: waiting is worth it.</summary>
    [Fact]
    public void Speed_is_standard_when_the_critical_it_keeps_raises_the_score()
    {
        Agent.DecideSpeed(Board(enemyHealth: 20), One).ShouldBe(Speed.Standard);
    }

    /// <summary>ADR 0084: with nothing that can crit, Standard buys nothing, and the creature goes first.</summary>
    [Fact]
    public void Speed_is_quick_when_no_castable_spell_can_crit()
    {
        var board = Board(enemyHealth: 20);
        board = board with { Allies = [board.Allies[0] with { CriticalChance = CriticalChance.Of(0) }, board.Allies[1]] };

        Agent.DecideSpeed(board, One).ShouldBe(Speed.Quick);
    }

    /// <summary>A crit whose extra damage the weights do not price buys nothing either.</summary>
    [Fact]
    public void Speed_is_quick_when_the_weights_price_nothing_the_critical_adds()
    {
        var agent = new HeuristicAgent(ScoringWeights.Default with { Damage = 0, Pressure = 0 }, TestContent.Resources, Rules);

        agent.DecideSpeed(Board(enemyHealth: 20), One).ShouldBe(Speed.Quick);
    }

    [Fact]
    public void Evolution_unlocks_the_most_valuable_spell_and_passes_only_when_nothing_is_unlockable()
    {
        var board = Board(enemyHealth: 20);

        Agent.DecideEvolution(board, new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.GuardPack])])).Choice.ShouldBe(new EvolutionChoice(One, TestContent.GuardPack));
        Agent.DecideEvolution(board, new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.GuardPack, TestContent.SlamPack])])).Choice
            .ShouldBe(new EvolutionChoice(One, TestContent.SlamPack), "a two-target stun adds more to a Strike than a defense buff does");
        Agent.DecideEvolution(board, new EvolutionOptions(2, [])).IsPass.ShouldBeTrue();
    }

    /// <summary>
    /// A package is worth what it adds to the creature that buys it (ADR 0102): Two already kills a
    /// full-health enemy with Rend, so Slam adds less to it than Guard adds to One, which has no defense at all.
    /// </summary>
    [Fact]
    public void Evolution_buys_for_the_creature_a_package_adds_the_most_to()
    {
        var board = Board(enemyHealth: 20);

        Agent.DecideEvolution(board, new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.GuardPack]), new EvolutionOption(Two, [TestContent.SlamPack])])).Choice
            .ShouldBe(new EvolutionChoice(One, TestContent.GuardPack));
    }

    /// <summary>
    /// A package is read against what the team is buying this round (ADR 0108). On its own Guard's package beats
    /// Jab's for Two, its defense buff on top of the initiative both buy. With One buying Guard's package this
    /// round, Guard adds nothing more, both are worth their initiative alone, and the tie keeps the first option.
    /// </summary>
    [Fact]
    public void Evolution_reads_a_package_against_what_the_team_is_buying_this_round()
    {
        var board = Board(enemyHealth: 20);
        var options = new EvolutionOptions(1, [new EvolutionOption(Two, [TestContent.JabPack, TestContent.GuardPack])]);

        Agent.DecideEvolution(board, options).Choice.ShouldBe(new EvolutionChoice(Two, TestContent.GuardPack));
        Agent.DecideEvolution(board with { EvolutionChoices = [new EvolutionChoice(One, TestContent.GuardPack)] }, options).Choice
            .ShouldBe(new EvolutionChoice(Two, TestContent.JabPack));
    }

    /// <summary>
    /// ADR 0113. The tie of the test above, Jab's package and Guard's both worth their initiative alone once One
    /// buys Guard's, read by an agent with dice: the dice pick which of the two it buys, where the first option
    /// took it every time.
    /// </summary>
    [Fact]
    public void A_tie_between_two_purchases_goes_to_the_seats_dice()
    {
        var board = Board(enemyHealth: 20) with { EvolutionChoices = [new EvolutionChoice(One, TestContent.GuardPack)] };
        var options = new EvolutionOptions(1, [new EvolutionOption(Two, [TestContent.JabPack, TestContent.GuardPack])]);

        new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules, new ScriptedRandom(0)).DecideEvolution(board, options).Choice
            .ShouldBe(new EvolutionChoice(Two, TestContent.JabPack));
        new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules, new ScriptedRandom(1)).DecideEvolution(board, options).Choice
            .ShouldBe(new EvolutionChoice(Two, TestContent.GuardPack));
    }

    /// <summary>ADR 0113: a purchase worth more than every other is bought without a roll, so the dice move nothing a tie does not.</summary>
    [Fact]
    public void A_purchase_worth_more_than_the_others_is_bought_without_a_roll()
    {
        var dice = Substitute.For<IRandomSource>();
        var options = new EvolutionOptions(1, [new EvolutionOption(Two, [TestContent.JabPack, TestContent.GuardPack])]);

        new HeuristicAgent(ScoringWeights.Default, TestContent.Resources, Rules, dice).DecideEvolution(Board(enemyHealth: 20), options).Choice
            .ShouldBe(new EvolutionChoice(Two, TestContent.GuardPack));
        dice.DidNotReceiveWithAnyArgs().NextInt32(default, default);
    }

    /// <summary>
    /// The reordering the initiative weight exists for (ADR 0018): in this catalogue Guard is worth 1 in
    /// combat against Strike's 3.15, and wins the pick anyway because unlocking it buys 6 initiative. At a
    /// weight of zero the same board picks Strike, so it is the price and not the ordering that decides.
    /// </summary>
    [Fact]
    public void An_evolution_pick_can_be_taken_for_the_initiative_it_buys_rather_than_the_damage()
    {
        // Enemies at 9 and 10, which Guard's bonus of 6 takes the buyer past and Jab's 1 does not (ADR 0088).
        var plain = Board(enemyHealth: 20, actorSpells: []);
        var board = plain with
        {
            Enemies = [plain.Enemies[0] with { CurrentInitiative = Initiative.Of(9) }, plain.Enemies[1] with { CurrentInitiative = Initiative.Of(10) }],
        };
        var options = new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.JabPack, TestContent.GuardPack])]);

        new HeuristicAgent(ScoringWeights.Default, TestContent.GuardIsFaster, Rules)
            .DecideEvolution(board, options).Choice.ShouldBe(new EvolutionChoice(One, TestContent.GuardPack));

        new HeuristicAgent(ScoringWeights.Default with { Initiative = 0 }, TestContent.GuardIsFaster, Rules)
            .DecideEvolution(board, options).Choice.ShouldBe(new EvolutionChoice(One, TestContent.JabPack));
    }

    [Fact]
    public void The_greedy_agent_is_the_heuristic_agent_with_the_built_in_weights()
    {
        var greedy = new GreedyAgent(TestContent.Resources, Rules);
        var board = Board(enemyHealth: 20, enemy1Health: 3);
        var option = new IntentOption(Two, [TestContent.Rend, TestContent.Strike]);
        var targets = new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, [Three, Four]));
        var evolution = new EvolutionOptions(2, [new EvolutionOption(One, [TestContent.GuardPack])]);

        greedy.DecideIntent(board, option).ShouldBe(Agent.DecideIntent(board, option));
        greedy.DecideTargets(board, targets).ShouldBe(Agent.DecideTargets(board, targets));
        greedy.DecideSpeed(board, One).ShouldBe(Agent.DecideSpeed(board, One));
        greedy.DecideEvolution(board, evolution).Choice.ShouldBe(Agent.DecideEvolution(board, evolution).Choice);
    }

    /// <summary>ADR 0110: the action is the spell and the targets that score best together, as an intent's spell would.</summary>
    [Fact]
    public void An_action_is_the_spell_and_targets_with_the_best_score()
    {
        var board = Board(enemyHealth: 20);
        var options = new ActionOptions(Two, [OnEitherEnemy(Two, TestContent.Rend), OnEitherEnemy(Two, TestContent.Strike)]);

        Agent.DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Rend, [Three]), "a bleed of 19 is worth more than 3 damage");
    }

    [Fact]
    public void An_action_that_kills_goes_to_the_creature_it_kills()
    {
        var board = Board(enemyHealth: 20, enemy2Health: 3);
        var options = new ActionOptions(One, [OnEitherEnemy(One, TestContent.Strike)]);

        Agent.DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Strike, [Four]));
    }

    [Fact]
    public void An_action_takes_a_kill_now_over_a_bleed()
    {
        var board = Board(enemyHealth: 3);
        var options = new ActionOptions(Two, [OnEitherEnemy(Two, TestContent.Rend), OnEitherEnemy(Two, TestContent.Strike)]);

        Agent.DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Strike, [Three]), "a kill beats a bleed");
    }

    /// <summary>ADR 0099, at the slot: with kills priced at nothing and bleeds at ten, the cast that wins the match still comes first.</summary>
    [Fact]
    public void An_action_that_wins_the_match_outranks_any_score_whatever_the_weights()
    {
        var agent = new HeuristicAgent(ScoringWeights.Default with { Kill = 0, Bleed = 10 }, TestContent.Resources, Rules);
        var board = Board(enemyHealth: 3, enemy2Health: 0);
        var options = new ActionOptions(Two, [OnlyAt(Two, TestContent.Rend, Three), OnlyAt(Two, TestContent.Strike, Three)]);

        agent.DecideAction(board, options).ShouldBe(new ChosenAction(TestContent.Strike, [Three]));
    }

    /// <summary>Jab carries Strike's numbers exactly, so the two tie, and the tie goes to the first in ordinal id order whatever order they are listed in.</summary>
    [Fact]
    public void Tied_actions_go_to_the_first_spell_in_ordinal_id_order()
    {
        var board = Board(enemyHealth: 20, actorSpells: [TestContent.Strike, TestContent.Jab]);
        var options = new ActionOptions(One, [OnEitherEnemy(One, TestContent.Strike), OnEitherEnemy(One, TestContent.Jab)]);

        Agent.DecideAction(board, options).Spell.ShouldBe(TestContent.Jab);
    }

    /// <summary>
    /// ADR 0110. At the slot every earlier slot has resolved, so nobody is expected gone: the action reads the
    /// board as it stands. Here an ally's declared Strike would make the declared-intent reading spend One's
    /// round on Guard (see <see cref="A_creature_does_not_aim_at_an_enemy_its_own_team_already_kills_first" />);
    /// the action takes the kill, which is what tells this reading from declaring and then binding.
    /// </summary>
    [Fact]
    public void An_action_reads_the_board_as_it_stands_and_expects_nobody_gone()
    {
        var board = WithAllyStriking(OneEnemyToKill());

        Agent.DecideAction(board, GuardOrStrike()).ShouldBe(new ChosenAction(TestContent.Strike, [Three]));
        Agent.DecideIntent(board, new IntentOption(One, [TestContent.Guard, TestContent.Strike])).ShouldBe(TestContent.Guard, "which is what declaring first would have chosen");
    }

    [Fact]
    public void An_action_with_no_spell_on_offer_is_a_bug()
    {
        Should.Throw<InvalidOperationException>(() => Agent.DecideAction(Board(enemyHealth: 20), new ActionOptions(One, [])));
    }

    /// <summary>
    /// The greedy agent forwards the action to the heuristic agent it is, rather than taking the interface's
    /// default: on this board the default would declare Guard, and the heuristic agent's own reading strikes.
    /// </summary>
    [Fact]
    public void The_greedy_agent_chooses_the_action_the_heuristic_agent_with_the_built_in_weights_does()
    {
        var greedy = new GreedyAgent(TestContent.Resources, Rules);
        var board = WithAllyStriking(OneEnemyToKill());

        greedy.DecideAction(board, GuardOrStrike()).ShouldBe(Agent.DecideAction(board, GuardOrStrike()));
        greedy.DecideAction(board, GuardOrStrike()).Spell.ShouldBe(TestContent.Strike);
    }

    /// <summary>One, on the board of <see cref="OneEnemyToKill" />, able to guard itself or strike either enemy.</summary>
    private static ActionOptions GuardOrStrike() =>
        new(One, [new TargetOptions(One, TestContent.Guard, new LegalTargets(1, 1, [One])), OnEitherEnemy(One, TestContent.Strike)]);

    private static TargetOptions OnEitherEnemy(CreatureId actor, SpellId spell) => new(actor, spell, new LegalTargets(1, 1, [Three, Four]));

    private static TargetOptions OnlyAt(CreatureId actor, SpellId spell, CreatureId target) => new(actor, spell, new LegalTargets(1, 1, [target]));

    [Fact]
    public async Task Greedy_plays_a_match_to_its_end_and_replays_identically()
    {
        var first = await DigestAsync();
        var second = await DigestAsync();

        first.Entries.Count.ShouldBe(4);
        first.DifferencesFrom(second).ShouldBeEmpty();
        first.AgentA.ShouldBe("Greedy");
    }

    [Fact]
    public void Invalid_inputs_are_rejected()
    {
        var board = Board(enemyHealth: 20);

        Should.Throw<ArgumentNullException>(() => Agent.DecideEvolution(null!, new EvolutionOptions(1, [])));
        Should.Throw<ArgumentNullException>(() => Agent.DecideEvolution(board, null!));
        Should.Throw<ArgumentNullException>(() => Agent.DecideSpeed(null!, One));
        Should.Throw<ArgumentNullException>(() => Agent.DecideIntent(board, null!));
        Should.Throw<ArgumentNullException>(() => Agent.DecideTargets(null!, new TargetOptions(One, TestContent.Strike, new LegalTargets(1, 1, []))));
        Should.Throw<InvalidOperationException>(() => Agent.DecideIntent(board, new IntentOption(One, [])));
        Should.Throw<ArgumentNullException>(() => Agent.DecideAction(null!, new ActionOptions(One, [])));
        Should.Throw<ArgumentNullException>(() => Agent.DecideAction(board, null!));
        Agent.Weights.ShouldBe(ScoringWeights.Default);
    }

    private static async Task<BenchmarkDigest> DigestAsync()
    {
        var store = new MatchStore();
        var runner = new EvaluationRunner(Handlers.Runner(store.Workflow, new TestRandomFactory()), TestContent.Resources);
        var rules = MatchStore.TwoOnTwo(roundCap: 8);
        var stamp = RunStamp.Create(new EngineVersion("abc123def456", false), TestContent.Resources, rules, FeatureSchema.Build(TestContent.Resources, rules), "Greedy", "Random", 1);
        var scenario = new EvaluationScenario { RuleSet = rules, Roster = MatchStore.Roster(rules), AgentA = AgentSpec.Greedy, AgentB = AgentSpec.Random, Seeds = [3, 4] };
        return BenchmarkDigest.Of(await runner.RunAsync(scenario, stamp, TestContext.Current.CancellationToken));
    }

    /// <summary>Creatures 1 (Strike) and 2 (Strike, Rend) of player 1 facing creatures 3 and 4 of player 2.</summary>
    private static PlayerBoardState Board(int enemyHealth, int? enemy1Health = null, int? enemy2Health = null, int actorEnergy = 0, IReadOnlyList<SpellId>? actorSpells = null)
    {
        var one = Boards.Creature(1, PlayerSlot.Player1) with { Energy = Energy.Of(actorEnergy), KnownSpells = new HashSet<SpellId>(actorSpells ?? [TestContent.Strike]) };
        var two = Boards.Creature(2, PlayerSlot.Player1) with { KnownSpells = new HashSet<SpellId> { TestContent.Strike, TestContent.Rend } };
        var three = Boards.Creature(3, PlayerSlot.Player2) with { Health = Health.Of(enemy1Health ?? enemyHealth) };
        var four = Boards.Creature(4, PlayerSlot.Player2) with { Health = Health.Of(enemy2Health ?? enemyHealth) };
        return Boards.Board(PlayerSlot.Player1, [one, two], [three, four]);
    }
}
