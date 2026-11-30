using System.Globalization;
using DownfallArena.Application.Evaluation;

namespace DownfallArena.Cli;

/// <summary>
/// Prints an evaluation as one table: a line per agent, then the shared numbers, the spell usage, and which
/// spells the winning side was holding.
/// </summary>
internal static class EvaluationConsole
{
    /// <summary>How many sides must have declared a spell before its score is worth reading.</summary>
    private const int EnoughSides = 8;

    public static void Print(EvaluationResult evaluation, TextWriter writer)
    {
        ArgumentNullException.ThrowIfNull(evaluation);
        ArgumentNullException.ThrowIfNull(writer);

        writer.WriteLine($"{"Agent",-24} {"Wins",5} {"Win rate",9} {"95% interval",18} {"Score",6} {"Health",7} {"Entropy",8} {"Fizzles",8} {"Crits",6}");
        foreach (var report in new[] { evaluation.AgentA, evaluation.AgentB })
        {
            writer.WriteLine(string.Join(
                ' ',
                report.Agent.PadRight(24),
                report.Wins.ToString(CultureInfo.InvariantCulture).PadLeft(5),
                Percent(report.WinRate.Mean).PadLeft(9),
                $"{Percent(report.WinRate.Low)} to {Percent(report.WinRate.High)}".PadLeft(18),
                report.Score.Mean.ToString("F3", CultureInfo.InvariantCulture).PadLeft(6),
                report.AverageRemainingHealth.ToString("F1", CultureInfo.InvariantCulture).PadLeft(7),
                report.SpellEntropy.ToString("F2", CultureInfo.InvariantCulture).PadLeft(8),
                Percent(report.FizzleRate).PadLeft(8),
                Percent(report.CriticalRate).PadLeft(6)));
        }

        writer.WriteLine($"Matches {evaluation.Matches}, draws {evaluation.Draws} ({Percent(evaluation.DrawRate)}), rounds {evaluation.AverageRounds.ToString("F1", CultureInfo.InvariantCulture)} on average, {Percent(evaluation.RoundCapShare)} ended by the round cap.");
        if (evaluation.SelfPlay)
        {
            writer.WriteLine($"Both agents are {evaluation.AgentA.Agent}: an agent is seeded from the match seed and the slot, so the mirrored pass replays the same matches. Each side above is the total of both players and the even split is arithmetic, not a result. The spell table below is still meaningful — it is about the content — and counts the replay once, so its sides are independent.");
        }

        writer.WriteLine($"Tempo of {evaluation.AgentA.Agent}: {Tempo(evaluation.AgentA.Tempo)}");
        writer.WriteLine($"Tempo of {evaluation.AgentB.Agent}: {Tempo(evaluation.AgentB.Tempo)}");
        writer.WriteLine($"Spells of {evaluation.AgentA.Agent}: {Usage(evaluation.AgentA)}");
        writer.WriteLine($"Spells of {evaluation.AgentB.Agent}: {Usage(evaluation.AgentB)}");
        PrintSpellOutcomes(evaluation, writer);
    }

    /// <summary>
    /// The share of Instinct over the match and round by round, then the casts that could crit made at Instinct
    /// (F6 of docs/tabletop/first-playtest-plan.md).
    /// </summary>
    private static string Tempo(TempoReading tempo)
    {
        if (tempo.Instinct + tempo.Precision == 0)
        {
            return "no tempo taken";
        }

        var rounds = string.Join(' ', tempo.Rounds.Select(round => $"r{round.Round.ToString(CultureInfo.InvariantCulture)} {Percent(round.Instinct + round.Precision == 0 ? 0 : (double)round.Instinct / (round.Instinct + round.Precision))}"));
        return $"Instinct {Percent(tempo.InstinctShare)} ({rounds}); casts that could crit made at Instinct {tempo.CritCapableAtInstinct} of {tempo.CritCapableCasts} ({Percent(tempo.CritCapableAtInstinctShare)})";
    }

    /// <summary>
    /// Which spells the winning side was holding. Sides with too small a sample are counted but not ranked,
    /// because a spell three sides declared can score 1.00 on noise.
    /// </summary>
    private static void PrintSpellOutcomes(EvaluationResult evaluation, TextWriter writer)
    {
        if (evaluation.SpellOutcomes.Count == 0)
        {
            return;
        }

        var ranked = evaluation.SpellOutcomes.Where(outcome => outcome.Sides >= EnoughSides).ToList();
        writer.WriteLine();
        if (ranked.Count == 0)
        {
            // Saying nothing here would read as the table not existing, when the run was simply too short.
            writer.WriteLine($"No spell was declared by {EnoughSides} sides or more, so none of the {evaluation.SpellOutcomes.Count} spell(s) seen is worth ranking. Play more seeds.");
            return;
        }

        writer.WriteLine($"Spells by the outcome of the sides that declared them ({EnoughSides} sides or more; one half is no signal):");
        writer.WriteLine($"{"Spell",-30} {"Share",7} {"Sides",6} {"Cast",6} {"Resolve",8} {"Won-cast",9} {"Damage",7} {"OverTime",9} {"Heal",5} {"Energy",7} {"Drain",6} {"Stun",5} {"Bleed",6} {"Regen",6} {"EnRegen",7} {"Def+",5} {"Def-",5} {"Init+",6} {"Init-",6} {"Dmg+",5}");
        foreach (var outcome in ranked)
        {
            writer.WriteLine(string.Join(
                ' ',
                outcome.Spell.PadRight(30),
                Percent(outcome.Score).PadLeft(7),
                outcome.Sides.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                outcome.Resolved.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                Percent(outcome.ResolveRate).PadLeft(8),
                Percent(outcome.CastShareWhenWon).PadLeft(9),
                outcome.Damage.ToString(CultureInfo.InvariantCulture).PadLeft(7),
                outcome.ConditionDamage.ToString(CultureInfo.InvariantCulture).PadLeft(9),
                outcome.Healing.ToString(CultureInfo.InvariantCulture).PadLeft(5),
                outcome.Energy.ToString(CultureInfo.InvariantCulture).PadLeft(7),
                outcome.EnergyDrained.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                outcome.Stuns.ToString(CultureInfo.InvariantCulture).PadLeft(5),
                outcome.Bleeds.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                outcome.Regens.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                outcome.EnergyRegenerations.ToString(CultureInfo.InvariantCulture).PadLeft(7),
                outcome.DefenseBuffs.ToString(CultureInfo.InvariantCulture).PadLeft(5),
                outcome.DefenseDebuffs.ToString(CultureInfo.InvariantCulture).PadLeft(5),
                outcome.InitiativeBuffs.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                outcome.InitiativeDebuffs.ToString(CultureInfo.InvariantCulture).PadLeft(6),
                outcome.DamageBuffs.ToString(CultureInfo.InvariantCulture).PadLeft(5)));
        }

        var landed = evaluation.SpellOutcomes.Sum(outcome => outcome.Resolved);
        var landedByWinners = evaluation.SpellOutcomes.Sum(outcome => outcome.ResolvedWhenWon);
        writer.WriteLine("Cast is what landed; Resolve the share of declarations that landed rather than fizzling, which is what a cost change moves. Damage is what a cast took on the spot and OverTime what its bleeds went on to take at upkeep, counted against the spell because a condition remembers its cast (ADR 0027) -- a spell whose hits are absorbed and whose bleed is not can read zero Damage and a large OverTime. Energy is what a cast handed back and Drain what it tore out, kept apart so a spell that gives and a spell that takes do not read alike. Bleed, Regen and EnRegen count applications, not what they did. Def+, Def-, Init+, Init- and Dmg+ count the defense, initiative and damage conditions a spell applied *to its targets*: a caster effect is a cost and is never counted here, so a spell whose only debuff is on its own caster reads zero. Each pair sits side by side and is never summed: the two halves move one stat in opposite directions.");
        if (landed > 0)
        {
            // Winners survive longer and so act more: every spell's winner share sits above one half, and the
            // column says nothing until it is read against where the average spell sits.
            writer.WriteLine($"Won-cast reads against {Percent((double)landedByWinners / landed)}, not one half: that is the share of all landed casts made by a side that won.");
        }

        var quiet = evaluation.SpellOutcomes.Count - ranked.Count;
        if (quiet > 0)
        {
            writer.WriteLine($"{quiet} spell(s) declared by fewer than {EnoughSides} sides are not listed: too little to read.");
        }
    }

    private static string Percent(double value) => value.ToString("P1", CultureInfo.InvariantCulture);

    private static string Usage(AgentReport report) =>
        report.SpellUsage.Count == 0
            ? "none"
            : string.Join(", ", report.SpellUsage.OrderByDescending(pair => pair.Value).ThenBy(pair => pair.Key, StringComparer.Ordinal).Select(pair => $"{pair.Key} {pair.Value}"));
}
