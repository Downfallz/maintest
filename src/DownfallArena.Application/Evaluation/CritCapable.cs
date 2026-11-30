using DownfallArena.Application.Matches.Projections;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Matches.Rules.Combat;
using DownfallArena.Domain.Resources;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Evaluation;

/// <summary>
/// Whether a cast could have crit: its spell, on that caster as the board shows it, has a critical chance at
/// Precision (ADR 0100). What the tempo reading counts its casts by (<see cref="TempoReading"/>).
/// </summary>
public static class CritCapable
{
    public static bool Cast(PlayerBoardState board, CreatureId actor, SpellId spell, IGameResources resources)
    {
        ArgumentNullException.ThrowIfNull(board);
        ArgumentNullException.ThrowIfNull(resources);
        return resources.TryGetSpell(spell, out var known)
            && board.Allies.FirstOrDefault(creature => creature.Id == actor) is { } caster
            && ResolutionRules.CriticalChanceOf(caster, known, Speed.Standard) > 0;
    }
}
