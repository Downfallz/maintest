using DownfallArena.Application.Matches.Projections;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Agents;

/// <summary>
/// Plays its inner agent, except that every creature takes the one tempo it is held to: <c>tempo:instinct</c>
/// is Greedy whose creatures always act first and never crit, <c>tempo:precision</c> Greedy whose creatures
/// always wait for their critical, and a third segment names another inner agent, as <c>opening:</c> does. It
/// is a measuring agent, not a player: set against its own inner agent on the same seeds, it reads what the
/// free choice of a tempo is worth (docs/tabletop/first-playtest-plan.md, F6).
/// </summary>
public sealed class HeldTempoAgent(Speed tempo, IPlayerAgent inner) : IPlayerAgent
{
    private readonly IPlayerAgent _inner = inner ?? throw new ArgumentNullException(nameof(inner));

    /// <summary>The tempo every creature of this side takes, every round.</summary>
    public Speed Tempo { get; } = Enum.IsDefined(tempo) ? tempo : throw new ArgumentOutOfRangeException(nameof(tempo), tempo, "Not a tempo.");

    public EvolutionDecision DecideEvolution(PlayerBoardState board, EvolutionOptions options) => _inner.DecideEvolution(board, options);

    public Speed DecideSpeed(PlayerBoardState board, CreatureId creature) => Tempo;

    public IReadOnlyList<CreatureId> DecideTieOrder(PlayerBoardState board, TieOrderOptions options) => _inner.DecideTieOrder(board, options);

    public SpellId DecideIntent(PlayerBoardState board, IntentOption intentOption) => _inner.DecideIntent(board, intentOption);

    public IReadOnlyList<CreatureId> DecideTargets(PlayerBoardState board, TargetOptions options) => _inner.DecideTargets(board, options);

    public ChosenAction DecideAction(PlayerBoardState board, ActionOptions options) => _inner.DecideAction(board, options);
}
