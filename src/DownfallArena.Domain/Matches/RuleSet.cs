namespace DownfallArena.Domain.Matches;

/// <summary>
/// The tunable parameters of a match. Values come from configuration, never from constants in the rules.
/// </summary>
public sealed record RuleSet
{
    private RuleSet(
        int teamSize,
        int energyPerRound,
        int evolutionPicksPerOpportunity,
        int roundCap,
        double criticalMultiplier,
        int firstEvolutionRound,
        int evolutionInterval,
        CombatDeclaration combatDeclaration)
    {
        TeamSize = teamSize;
        EnergyPerRound = energyPerRound;
        EvolutionPicksPerOpportunity = evolutionPicksPerOpportunity;
        RoundCap = roundCap;
        CriticalMultiplier = criticalMultiplier;
        FirstEvolutionRound = firstEvolutionRound;
        EvolutionInterval = evolutionInterval;
        CombatDeclaration = combatDeclaration;
    }

    /// <summary>
    /// The prototype's values: three creatures, two energy per round, two evolution picks in an opportunity that
    /// comes at round 1 and every second round after it, double damage on a crit (ADR 0056), and the table's
    /// twenty rounds where the prototype had thirty (ADR 0105), and each spell chosen with its targets at its
    /// creature's slot (ADR 0112), where the prototype declared a hidden Intent before combat.
    /// </summary>
    public static RuleSet Default { get; } = new(3, 2, 2, 20, 2.0, 1, 2, CombatDeclaration.AtActivation);

    public int TeamSize { get; }

    /// <summary>
    /// The format this rule set plays, as players name it: <c>3v3</c>, <c>2v2</c>, <c>1v1</c>. Asked here so
    /// that no client spells the label out of the team size itself (<see cref="MatchFormat" />).
    /// </summary>
    public MatchFormat Format => MatchFormat.OfTeamSize(TeamSize);

    public int EnergyPerRound { get; }

    /// <summary>How many packages a player may buy in a round that offers an opportunity.</summary>
    public int EvolutionPicksPerOpportunity { get; }

    /// <summary>
    /// The picks a player can actually use in an opportunity: the allowance, or the team size when that is
    /// smaller. A Creature buys at most one package an opportunity (ADR 0066), so a side of one has one pick
    /// however many the allowance names -- which is why 1v1 needs no rule of its own.
    /// </summary>
    /// <remarks>
    /// This is the number to print and to size a component by. The Evolution gate does not read it: it counts
    /// the Creatures a pick can still go to, which is this bound and then some (a dead Creature, or one with
    /// nothing left to buy, narrows it further), and the two must not both claim to be the cap.
    /// </remarks>
    public int EvolutionPicksUsableInAnOpportunity => Math.Min(EvolutionPicksPerOpportunity, TeamSize);

    /// <summary>
    /// The round after which the match ends by the health tiebreak (ADR 0011).
    /// </summary>
    public int RoundCap { get; }

    public double CriticalMultiplier { get; }

    /// <summary>The first round that offers an evolution opportunity.</summary>
    public int FirstEvolutionRound { get; }

    /// <summary>How many rounds apart the opportunities are: 1 is every round, 2 is every other round.</summary>
    public int EvolutionInterval { get; }

    /// <summary>
    /// When a Creature chooses its Spell: as a hidden Intent before combat, or with its targets at its slot
    /// (ADR 0110).
    /// </summary>
    public CombatDeclaration CombatDeclaration { get; }

    public static RuleSet Create(
        int teamSize,
        int energyPerRound,
        int evolutionPicksPerOpportunity,
        int roundCap,
        double criticalMultiplier,
        int firstEvolutionRound = 1,
        int evolutionInterval = 2,
        // The declaration the callers of this factory were written against, and not Default's since ADR 0112:
        // the hidden intent's own tests and recipes name no declaration, and removing mode A removes this.
        CombatDeclaration combatDeclaration = CombatDeclaration.HiddenIntent)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(teamSize, 1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(teamSize, MatchFormat.MaxTeamSize);
        ArgumentOutOfRangeException.ThrowIfNegative(energyPerRound);
        // A rule set without a pick would still name its mutation rounds, and each would offer nothing (#1325).
        ArgumentOutOfRangeException.ThrowIfLessThan(evolutionPicksPerOpportunity, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(roundCap, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(firstEvolutionRound, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(evolutionInterval, 1);
        if (!double.IsFinite(criticalMultiplier) || criticalMultiplier < 1.0)
        {
            throw new ArgumentOutOfRangeException(nameof(criticalMultiplier), criticalMultiplier, "The critical multiplier must be a finite number of at least 1.");
        }

        if (!Enum.IsDefined(combatDeclaration))
        {
            throw new ArgumentOutOfRangeException(nameof(combatDeclaration), combatDeclaration, "Unknown combat declaration.");
        }

        return new RuleSet(teamSize, energyPerRound, evolutionPicksPerOpportunity, roundCap, criticalMultiplier, firstEvolutionRound, evolutionInterval, combatDeclaration);
    }

    /// <summary>
    /// The same rule set played in another format: every value kept, the team size the format's. What a
    /// command line, an admin panel or a workflow input asks for when it names 2v2 -- never a second rule set
    /// authored beside this one, which would drift from it on the next tuning pass.
    /// </summary>
    public RuleSet InFormat(MatchFormat format) =>
        format.TeamSize == TeamSize
            ? this
            : Create(format.TeamSize, EnergyPerRound, EvolutionPicksPerOpportunity, RoundCap, CriticalMultiplier, FirstEvolutionRound, EvolutionInterval, CombatDeclaration);

    /// <summary>
    /// The same rule set with another combat declaration (ADR 0110): every value kept, so that the two rules are
    /// compared on one rule set and never on two that drift apart.
    /// </summary>
    public RuleSet WithCombatDeclaration(CombatDeclaration declaration) =>
        declaration == CombatDeclaration
            ? this
            : Create(TeamSize, EnergyPerRound, EvolutionPicksPerOpportunity, RoundCap, CriticalMultiplier, FirstEvolutionRound, EvolutionInterval, declaration);

    /// <summary>
    /// Whether this round offers an evolution opportunity. This is the schedule, and it is asked here by the
    /// validation, the phase gate, the projections and the labels alike: a client that worked out the odd
    /// rounds for itself would be a second schedule to keep in agreement (ADR 0056).
    /// </summary>
    public bool IsEvolutionRound(int round) =>
        round >= FirstEvolutionRound && (round - FirstEvolutionRound) % EvolutionInterval == 0;

    /// <summary>The picks a player is given in this round: the whole allowance, or none at all.</summary>
    public int EvolutionPicksIn(int round) => IsEvolutionRound(round) ? EvolutionPicksPerOpportunity : 0;

    /// <summary>
    /// The next round that offers an opportunity, counting <paramref name="round"/> itself. What a player is
    /// told while waiting through a round that offers none.
    /// </summary>
    public int NextEvolutionRound(int round)
    {
        if (round <= FirstEvolutionRound)
        {
            return FirstEvolutionRound;
        }

        var since = (round - FirstEvolutionRound) % EvolutionInterval;
        return since == 0 ? round : round + (EvolutionInterval - since);
    }
}
