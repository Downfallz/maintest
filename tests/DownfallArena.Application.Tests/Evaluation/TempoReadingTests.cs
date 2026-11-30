using DownfallArena.Application.Evaluation;
using DownfallArena.Application.Tests.Support;
using DownfallArena.Domain.Matches;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Stats;

namespace DownfallArena.Application.Tests.Evaluation;

public sealed class TempoReadingTests
{
    /// <summary>Two sides' readings sum round by round: a round both played is one round, with both counts added.</summary>
    [Fact]
    public void Two_readings_sum_round_by_round()
    {
        var first = new TempoReading { Rounds = [new RoundTempo(1, 2, 1), new RoundTempo(2, 0, 3)], CritCapableCasts = 4, CritCapableAtInstinct = 1 };
        var second = new TempoReading { Rounds = [new RoundTempo(1, 1, 2), new RoundTempo(3, 3, 0)], CritCapableCasts = 2, CritCapableAtInstinct = 2 };

        var sum = first.Plus(second);

        sum.Rounds.ShouldBe([new RoundTempo(1, 3, 3), new RoundTempo(2, 0, 3), new RoundTempo(3, 3, 0)]);
        sum.CritCapableCasts.ShouldBe(6);
        sum.CritCapableAtInstinct.ShouldBe(3);
        sum.InstinctShare.ShouldBe(0.5);
    }

    /// <summary>A cast could crit when its spell, on that caster, has a chance at Precision; the caster's own chance counts (ADR 0100).</summary>
    [Fact]
    public void A_cast_could_crit_only_where_the_caster_and_its_spell_give_a_chance()
    {
        var withChance = Boards.Creature(1, PlayerSlot.Player1);
        var without = Boards.Creature(2, PlayerSlot.Player1) with { CriticalChance = CriticalChance.None };
        var board = Boards.Board(PlayerSlot.Player1, [withChance, without], [Boards.Creature(3, PlayerSlot.Player2)]);

        CritCapable.Cast(board, withChance.Id, TestContent.Strike, TestContent.Resources).ShouldBeTrue();
        CritCapable.Cast(board, without.Id, TestContent.Strike, TestContent.Resources).ShouldBeFalse();
        CritCapable.Cast(board, CreatureId.From(3), TestContent.Strike, TestContent.Resources).ShouldBeFalse("an enemy is not this side's caster");
        CritCapable.Cast(board, withChance.Id, SpellId.Parse("spell:nowhere:v1"), TestContent.Resources).ShouldBeFalse();
    }
}
