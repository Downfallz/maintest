namespace DownfallArena.Application.Evaluation;

/// <summary>
/// How one side chose its tempos: how many creatures took Instinct and Precision in each round, and of the casts
/// it chose that could have crit at Precision, how many it made at Instinct, where they could not
/// (docs/tabletop/first-playtest-plan.md, F6). A cast is counted when it is chosen, fizzled or not.
/// </summary>
public sealed record TempoReading
{
    public static TempoReading None { get; } = new() { Rounds = [], CritCapableCasts = 0, CritCapableAtInstinct = 0 };

    /// <summary>The tempos taken in each round, by round number.</summary>
    public required IReadOnlyList<RoundTempo> Rounds { get; init; }

    /// <summary>The casts chosen whose spell, on that caster, had a critical chance at Precision.</summary>
    public required int CritCapableCasts { get; init; }

    /// <summary>Those of <see cref="CritCapableCasts"/> made by a creature at Instinct, which cannot crit.</summary>
    public required int CritCapableAtInstinct { get; init; }

    public int Instinct => Rounds.Sum(round => round.Instinct);

    public int Precision => Rounds.Sum(round => round.Precision);

    public double InstinctShare => Instinct + Precision == 0 ? 0 : (double)Instinct / (Instinct + Precision);

    public double CritCapableAtInstinctShare => CritCapableCasts == 0 ? 0 : (double)CritCapableAtInstinct / CritCapableCasts;

    /// <summary>Both readings summed, round by round.</summary>
    public TempoReading Plus(TempoReading other)
    {
        ArgumentNullException.ThrowIfNull(other);
        var rounds = Rounds.Concat(other.Rounds)
            .GroupBy(round => round.Round)
            .Select(group => new RoundTempo(group.Key, group.Sum(round => round.Instinct), group.Sum(round => round.Precision)))
            .OrderBy(round => round.Round)
            .ToList();
        return new TempoReading
        {
            Rounds = rounds,
            CritCapableCasts = CritCapableCasts + other.CritCapableCasts,
            CritCapableAtInstinct = CritCapableAtInstinct + other.CritCapableAtInstinct,
        };
    }
}
