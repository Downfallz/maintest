using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;

namespace DownfallArena.Application.Matches.Projections;

public static class PlayerBoardStateProjection
{
    public static PlayerBoardState Build(Match match, PlayerSlot slot)
    {
        ArgumentNullException.ThrowIfNull(match);

        var snapshots = match.Snapshots();
        var state = new PlayerBoardState
        {
            MatchId = match.Id,
            Slot = slot,
            State = match.State,
            ContentHash = match.ContentHash,
            Allies = [.. snapshots.Where(creature => creature.Owner == slot)],
            Enemies = [.. snapshots.Where(creature => creature.Owner != slot)],
            Outcome = match.Outcome,
        };

        return match.CurrentRound is { } round ? WithRound(state, round, slot, match.RuleSet) : state;
    }

    private static PlayerBoardState WithRound(PlayerBoardState state, Round round, PlayerSlot slot, RuleSet rules)
    {
        var ownCreatures = state.Allies.Select(creature => creature.Id).ToHashSet();
        var (next, following) = MutationRounds(rules, round.Number);
        return state with
        {
            RoundNumber = round.Number,
            Phase = round.Phase,
            SubPhase = round.SubPhase,
            EvolutionChoices = [.. round.EvolutionChoicesOf(slot)],
            HasPassedEvolution = round.HasPassedEvolution(slot),
            NextEvolutionRound = next,
            FollowingEvolutionRound = following,
            SpeedChoices = [.. round.SpeedChoices.Where(choice => ownCreatures.Contains(choice.Creature))],
            Intents = [.. round.IntentsOf(slot)],
            Timeline = round.Timeline.Slots,
            RollOffs = round.Timeline.RollOffs,
            RevealedActions = [.. round.Timeline.Slots.Take(round.ActivationCursor.Index).Select(activation => round.ActionOf(activation.Creature)).OfType<CombatAction>()],
            ActivationCursor = round.ActivationCursor.Index,
        };
    }

    /// <summary>
    /// The mutation round at or after <paramref name="round" /> and the one after it, each only when the match still
    /// plays it. One place says it, for the board a seat is shown and for the board an agent imagines.
    /// </summary>
    public static (int? Next, int? Following) MutationRounds(RuleSet rules, int round)
    {
        ArgumentNullException.ThrowIfNull(rules);
        var next = rules.NextEvolutionRound(round);
        return (Played(rules, next), Played(rules, rules.NextEvolutionRound(next + 1)));
    }

    /// <summary>A scheduled round, when the match still plays it: the schedule runs on past the round cap.</summary>
    private static int? Played(RuleSet rules, int round) => round <= rules.RoundCap ? round : null;
}
