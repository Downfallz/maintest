using System.Collections.Concurrent;
using DownfallArena.Application.Agents;
using DownfallArena.Application.Learning.Recording;
using DownfallArena.Application.Matches.Projections;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Matches.Rules.Combat;
using DownfallArena.Domain.Resources;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Evaluation;

/// <summary>
/// A match recorder that only counts the intents each player slot declares, per spell: over the whole batch,
/// and per match, which is what a spell can be correlated with the outcome of that match through. It also
/// counts the tempos each slot takes, round by round, and, given the content, the casts that could have crit
/// and were made at Instinct (<see cref="TempoReading"/>).
/// </summary>
internal sealed class IntentCounter(IGameResources? resources = null) : IMatchRecorder
{
    /// <summary>
    /// One tally per side of one match. The outer map is concurrent because matches may play at the same
    /// time; each inner one is touched by a single match, which plays its own rounds in order, so it needs
    /// nothing.
    /// </summary>
    private readonly ConcurrentDictionary<(MatchId Match, PlayerSlot Slot), Dictionary<string, int>> _perMatch = new();

    /// <summary>
    /// What one slot declared over the whole batch, summed from the matches rather than kept alongside them.
    /// <para>
    /// It used to be its own running total, which is the one thing here two matches would have contended
    /// over: every side of every match increments the same row. Summing on read costs a walk of a few
    /// hundred tallies once, removes the contention instead of locking it, and leaves one source of truth
    /// where there were two that had to agree.
    /// </para>
    /// </summary>
    public IReadOnlyDictionary<string, int> UsageOf(PlayerSlot slot)
    {
        var usage = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var (key, tally) in _perMatch)
        {
            if (key.Slot != slot)
            {
                continue;
            }

            foreach (var (spell, count) in tally)
            {
                usage[spell] = usage.GetValueOrDefault(spell) + count;
            }
        }

        // By spell id, because this is walked out of a concurrent map whose order is not the insertion
        // order and need not be the same twice. The totals would be right either way; the key order lands
        // in `evaluation.json`, and an artifact whose bytes move while its numbers do not is a bad artifact.
        return usage.OrderBy(entry => entry.Key, StringComparer.Ordinal)
            .ToDictionary(entry => entry.Key, entry => entry.Value, StringComparer.Ordinal);
    }

    private readonly ConcurrentDictionary<(MatchId Match, PlayerSlot Slot), TempoTally> _tempos = new();

    /// <summary>What one slot's tempos were over the whole batch, summed from the matches as the usage is.</summary>
    public TempoReading TemposOf(PlayerSlot slot)
    {
        var reading = TempoReading.None;
        foreach (var (key, tally) in _tempos)
        {
            if (key.Slot == slot)
            {
                reading = reading.Plus(tally.Reading());
            }
        }

        return reading;
    }

    /// <summary>Every side this counter saw declare something, as (match, slot, what it declared).</summary>
    public IEnumerable<(MatchId Match, PlayerSlot Slot, IReadOnlyDictionary<string, int> Usage)> Sides() =>
        _perMatch.Select(entry => (entry.Key.Match, entry.Key.Slot, (IReadOnlyDictionary<string, int>)entry.Value));

    public IPlayerAgent Wrap(MatchId matchId, IPlayerAgent agent) => new CountingAgent(matchId, agent, this);

    public Task MatchPlayedAsync(MatchId matchId, int seed, PlayerBoardState player1Board, CancellationToken cancellationToken = default) => Task.CompletedTask;

    private void Count(MatchId matchId, PlayerSlot slot, SpellId spell)
    {
        var perMatch = _perMatch.GetOrAdd((matchId, slot), _ => new Dictionary<string, int>(StringComparer.Ordinal));
        perMatch[spell.Value] = perMatch.GetValueOrDefault(spell.Value) + 1;
    }

    private TempoTally Tempos(MatchId matchId, PlayerSlot slot) => _tempos.GetOrAdd((matchId, slot), _ => new TempoTally());

    private void Took(MatchId matchId, PlayerBoardState board, Speed speed) =>
        Tempos(matchId, board.Slot).Took(board.RoundNumber ?? 0, speed);

    /// <summary>
    /// A cast chosen for <paramref name="actor"/>: counted when its spell, on that caster, had a critical chance at
    /// Precision, and as made at Instinct when the creature took Instinct this round. Without the content it counts
    /// nothing, since nothing says what could crit.
    /// </summary>
    private void Cast(MatchId matchId, PlayerBoardState board, CreatureId actor, SpellId spell)
    {
        if (resources is null
            || !resources.TryGetSpell(spell, out var known)
            || board.Allies.FirstOrDefault(creature => creature.Id == actor) is not { } caster
            || ResolutionRules.CriticalChanceOf(caster, known, Speed.Standard) <= 0)
        {
            return;
        }

        var speed = board.SpeedChoices.FirstOrDefault(choice => choice.Creature == actor)?.Speed;
        Tempos(matchId, board.Slot).CouldCrit(atInstinct: speed == Speed.Quick);
    }

    /// <summary>One side's tempos in one match; a single match writes it, in round order.</summary>
    private sealed class TempoTally
    {
        private readonly SortedDictionary<int, (int Instinct, int Precision)> _rounds = [];
        private int _critCapable;
        private int _atInstinct;

        public void Took(int round, Speed speed)
        {
            var (instinct, precision) = _rounds.GetValueOrDefault(round);
            _rounds[round] = speed == Speed.Quick ? (instinct + 1, precision) : (instinct, precision + 1);
        }

        public void CouldCrit(bool atInstinct)
        {
            _critCapable++;
            _atInstinct += atInstinct ? 1 : 0;
        }

        public TempoReading Reading() => new()
        {
            Rounds = [.. _rounds.Select(round => new RoundTempo(round.Key, round.Value.Instinct, round.Value.Precision))],
            CritCapableCasts = _critCapable,
            CritCapableAtInstinct = _atInstinct,
        };
    }

    private sealed class CountingAgent(MatchId matchId, IPlayerAgent inner, IntentCounter counter) : IPlayerAgent
    {
        public EvolutionDecision DecideEvolution(PlayerBoardState board, EvolutionOptions options) => inner.DecideEvolution(board, options);

        public Speed DecideSpeed(PlayerBoardState board, CreatureId creature)
        {
            ArgumentNullException.ThrowIfNull(board);
            var speed = inner.DecideSpeed(board, creature);
            counter.Took(matchId, board, speed);
            return speed;
        }

        public IReadOnlyList<CreatureId> DecideTieOrder(PlayerBoardState board, TieOrderOptions options) => inner.DecideTieOrder(board, options);

        public SpellId DecideIntent(PlayerBoardState board, IntentOption intentOption)
        {
            ArgumentNullException.ThrowIfNull(board);
            ArgumentNullException.ThrowIfNull(intentOption);
            var spell = inner.DecideIntent(board, intentOption);
            counter.Count(matchId, board.Slot, spell);
            counter.Cast(matchId, board, intentOption.Creature, spell);
            return spell;
        }

        public IReadOnlyList<CreatureId> DecideTargets(PlayerBoardState board, TargetOptions options) => inner.DecideTargets(board, options);

        /// <summary>A spell chosen at the slot is counted as a declared one is: the spell a side chose to cast (ADR 0110).</summary>
        public ChosenAction DecideAction(PlayerBoardState board, ActionOptions options)
        {
            ArgumentNullException.ThrowIfNull(board);
            ArgumentNullException.ThrowIfNull(options);
            var chosen = inner.DecideAction(board, options);
            counter.Count(matchId, board.Slot, chosen.Spell);
            counter.Cast(matchId, board, options.Actor, chosen.Spell);
            return chosen;
        }
    }
}
