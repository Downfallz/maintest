using System.Collections.Concurrent;
using System.Globalization;
using DownfallArena.Application.Agents.Ports;
using DownfallArena.Application.Learning;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Domain.Resources;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Randomness;

namespace DownfallArena.Application.Agents;

/// <summary>
/// The registry of the agents the engine ships: one case per <see cref="AgentKind"/>.
/// </summary>
public sealed class AgentFactory(IGameResources resources, IScoringWeightsSource weights, IPolicySource policies, ISlotChoiceLog? log = null) : IAgentFactory
{
    private readonly ConcurrentDictionary<RuleSet, FeatureSchema> _schemas = new();

    public AgentSpec Resolve(AgentSpec spec)
    {
        ArgumentNullException.ThrowIfNull(spec);
        return spec.Kind switch
        {
            AgentKind.Heuristic => spec with { Version = Weights(spec).Fingerprint },
            // A searching agent built on another agent stamps as that agent, the same way an exploring one
            // does: what it reads is the inner agent's file, not a weights file of its own (ADR 0055).
            AgentKind.Lookahead or AgentKind.Minimax when Depth(spec).Spec is { Path: not null } rest =>
                spec with { Version = Searched(rest) is { } searched ? Resolve(searched).Version : Weights(rest).Fingerprint },
            AgentKind.Policy => spec with { Version = Policy(spec).Fingerprint },
            // An exploring agent that names an inner agent is as much that agent as a heuristic or policy
            // agent is, so the stamp fingerprints what the inner one reads: two runs on different weights,
            // or on different policies, at one path have to stamp apart.
            AgentKind.Explore or AgentKind.Opening or AgentKind.Tempo when Inner(spec) is { } inner => spec with { Version = Resolve(inner).Version },
            _ => spec,
        };
    }

    public IPlayerAgent Create(AgentSpec spec, RuleSet rules, IRandomSource random)
    {
        ArgumentNullException.ThrowIfNull(spec);
        ArgumentNullException.ThrowIfNull(rules);
        ArgumentNullException.ThrowIfNull(random);

        return spec.Kind switch
        {
            AgentKind.Random => new RandomAgent(random),
            AgentKind.Greedy => new GreedyAgent(resources, rules, random),
            AgentKind.Heuristic => new HeuristicAgent(Weights(spec), resources, rules, random),
            AgentKind.Policy => Trained(spec, rules),
            AgentKind.Explore => new ExploringAgent(Rate(spec), Explored(spec, rules, random), random),
            AgentKind.Opening => new OpeningAgent(Packages(spec), Explored(spec, rules, random)),
            AgentKind.Tempo => new HeldTempoAgent(Held(spec), Explored(spec, rules, random)),
            AgentKind.Lookahead => Searching(spec, rules, random, adversarial: false),
            AgentKind.Minimax => Searching(spec, rules, random, adversarial: true),
            _ => throw new InvalidOperationException($"Agent kind '{spec.Kind}' has no implementation."),
        };
    }

    /// <summary>
    /// A searching agent (ADR 0047), on the weights its path names or on the built-in ones, and playing the
    /// seats it has to guess as the agent its path names instead when it names one (ADR 0055), rolling its
    /// purchase rollouts on the match's agent dice so a seeded match replays (ADR 0094):
    /// <c>lookahead:policy:models/clone/ci-138/policy.json</c> is the loop's own last output with a round
    /// played out on top of it, which is the operator a loop needs to climb past what it imitates. A bare
    /// path stays a weights file, so every spec written before this reads the same.
    /// </summary>
    private LookaheadAgent Searching(AgentSpec spec, RuleSet rules, IRandomSource random, bool adversarial)
    {
        var (combat, rest) = Depth(spec);
        if (Searched(rest) is { } searched)
        {
            return new LookaheadAgent(ScoringWeights.Default, resources, rules, adversarial, Guessing(searched, rules, random), random, combat: combat, log: log);
        }

        return new LookaheadAgent(rest.Path is null ? ScoringWeights.Default : Weights(rest), resources, rules, adversarial, random: random, combat: combat, log: log);
    }

    /// <summary>
    /// The agent a searching one plays the seats it guesses as. Greedy and a heuristic are built without dice, as
    /// the lookahead's own default is: a guess is a prediction, not a seat at the table, and a heuristic that
    /// rolls for a purchase tie (ADR 0113) would make the rollouts run one after another, and share its dice
    /// with the search's own.
    /// </summary>
    private IPlayerAgent Guessing(AgentSpec spec, RuleSet rules, IRandomSource random) =>
        spec.Kind switch
        {
            AgentKind.Greedy => new GreedyAgent(resources, rules),
            AgentKind.Heuristic => new HeuristicAgent(Weights(spec), resources, rules),
            _ => Create(spec, rules, random),
        };

    /// <summary>
    /// How far a searching spec reads a combat move past its round, and the spec with that part taken off. A
    /// path that opens with <c>&lt;rounds&gt;x&lt;rollouts&gt;</c> -- <c>lookahead:4x4</c>,
    /// <c>lookahead:4x4:learning/weights/lookahead/lookahead-34.json</c>, <c>minimax:2x2:greedy</c> -- plays that
    /// many rounds after the move on that many rollouts, the way a purchase is read (ADR 0094), and what
    /// follows names the weights or the agent exactly as it did without the opening. No such opening is the
    /// one-round reading of ADR 0047, so every spec written before this reads the same. Both numbers are at
    /// least one: a reading of no rounds is the bare spec, and a weights file is never named that way.
    /// </summary>
    private static (CombatReading Combat, AgentSpec Spec) Depth(AgentSpec spec)
    {
        if (spec.Path is not { } path)
        {
            return (CombatReading.None, spec);
        }

        var separator = path.IndexOf(':', StringComparison.Ordinal);
        var head = separator < 0 ? path : path[..separator];
        var parts = head.Split('x', 'X');
        if (parts.Length != 2
            || !int.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var rounds)
            || !int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var rollouts))
        {
            return (CombatReading.None, spec);
        }

        if (rounds < 1 || rollouts < 1)
        {
            throw new ArgumentException($"A searching agent reads at least one round on at least one rollout past a move: '<rounds>x<rollouts>' with both above zero, not '{head}' in '{spec}'.", nameof(spec));
        }

        var rest = separator < 0 ? null : path[(separator + 1)..];
        return (new CombatReading(rounds, rollouts), spec with { Path = string.IsNullOrWhiteSpace(rest) ? null : rest });
    }

    /// <summary>
    /// The agent a searching spec is built on, or <c>null</c> when its path is a weights file or absent. Told
    /// apart by whether the text names a kind, exactly as an exploring spec's inner agent is, so a weights
    /// file called exactly <c>greedy</c> would have to be written <c>heuristic:greedy</c>.
    /// </summary>
    private static AgentSpec? Searched(AgentSpec spec) =>
        spec.Path is { } path && NamesAKind(path) ? AgentSpec.Parse(path) : null;

    private ScoringWeights Weights(AgentSpec spec) =>
        weights.Load(spec.Path ?? throw new ArgumentException("A heuristic agent needs a weights file: 'heuristic:<path>'.", nameof(spec)));

    /// <summary>The exploration rate the spec carries after the colon: <c>explore:0.1</c>.</summary>
    private static double Rate(AgentSpec spec) =>
        double.TryParse(RateText(spec), NumberStyles.Float, CultureInfo.InvariantCulture, out var rate)
        && double.IsFinite(rate) && rate > 0 && rate <= 1
            ? rate
            : throw new ArgumentException($"An exploring agent needs a rate above 0 and at most 1: 'explore:<rate>', not '{spec}'.", nameof(spec));

    private static string RateText(AgentSpec spec) => Split(spec).Rate;

    /// <summary>
    /// The packages an opening spec names before its inner agent, joined by <c>+</c>, each by its name alone --
    /// <c>opening:brute+occultist</c> -- and read as the latest version the content carries. Not by its id:
    /// the colons of <c>tier:brute:v1</c> are where a spec's inner agent starts.
    /// </summary>
    private List<TierId> Packages(AgentSpec spec)
    {
        var names = Split(spec).Rate.Split('+', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (names.Length == 0)
        {
            throw new ArgumentException($"An opening names its packages: 'opening:<package>+<package>', not '{spec}'.", nameof(spec));
        }

        return [.. names.Select(name => Package(name, spec))];
    }

    /// <summary>
    /// The tempo a held spec names, in the player's word (docs/domain/player-terminology.md): <c>instinct</c>
    /// or <c>precision</c>, whatever the case. Not the engine's <c>quick</c> and <c>standard</c>: a reading
    /// names what a player chooses.
    /// </summary>
    private static Speed Held(AgentSpec spec) =>
        Split(spec).Rate.ToUpperInvariant() switch
        {
            "INSTINCT" => Speed.Quick,
            "PRECISION" => Speed.Standard,
            _ => throw new ArgumentException($"A held tempo is 'tempo:instinct' or 'tempo:precision', not '{spec}'.", nameof(spec)),
        };

    private TierId Package(string name, AgentSpec spec)
    {
        return resources.Tiers
            .Where(tier => string.Equals(tier.Id.Name, name, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(tier => tier.Id.Version)
            .Select(tier => tier.Id)
            .FirstOrDefault()
            ?? throw new ArgumentException($"The content sells no package called '{name}' for '{spec}' to open with.", nameof(spec));
    }

    /// <summary>
    /// The agent an exploring agent deviates from: <c>Greedy</c>, or whatever a second colon names. An
    /// exploring run is recorded so that a value policy can see what a move other than the chosen one was
    /// worth (ADR 0014), so the agent it deviates from is the one whose play is being learned. Leaving it at
    /// Greedy while the pure dataset is recorded against someone else would train the two policies of one
    /// loop on two different players.
    /// </summary>
    private IPlayerAgent Explored(AgentSpec spec, RuleSet rules, IRandomSource random) =>
        Inner(spec) is { } inner ? Create(inner, rules, random) : new GreedyAgent(resources, rules, random);

    /// <summary>
    /// The inner agent an exploring spec names, or <c>null</c> for the bare <c>explore:0.2</c> that wraps
    /// Greedy. A full spec is the general form — <c>explore:0.2:policy:models/clone/ci-69/policy.json</c>,
    /// which is what lets the improved policy of one turn record the dataset of the next — and a bare path
    /// stays the shorthand for a weights file that ADR 0014 and every journal entry before this one use.
    /// The two are told apart by whether the text names a kind, so a weights file called exactly
    /// <c>greedy</c>, with no directory and no extension, would have to be written <c>heuristic:greedy</c>.
    /// </summary>
    private static AgentSpec? Inner(AgentSpec spec) =>
        Split(spec).Inner switch
        {
            null => null,
            { } inner when NamesAKind(inner) => AgentSpec.Parse(inner),
            { } path => new AgentSpec(AgentKind.Heuristic, path),
        };

    private static bool NamesAKind(string inner)
    {
        var separator = inner.IndexOf(':', StringComparison.Ordinal);
        var kindText = separator < 0 ? inner : inner[..separator];
        return kindText.All(char.IsLetter) && Enum.TryParse<AgentKind>(kindText, ignoreCase: true, out var kind) && Enum.IsDefined(kind);
    }

    /// <summary>The rate and the optional inner agent an exploring spec carries, split on the colon.</summary>
    private static (string Rate, string? Inner) Split(AgentSpec spec)
    {
        var path = spec.Path ?? string.Empty;
        var separator = path.IndexOf(':', StringComparison.Ordinal);
        return separator < 0 ? (path, null) : (path[..separator], path[(separator + 1)..]);
    }

    private PolicyFile Policy(AgentSpec spec) =>
        policies.Load(spec.Path ?? throw new ArgumentException("A policy agent needs a policy file: 'policy:<path>'.", nameof(spec)));

    /// <summary>
    /// A policy only plays under the exact feature schema it was trained under: the same content and rule set
    /// give the same id, anything else would feed its rows another layout.
    /// </summary>
    private PolicyAgent Trained(AgentSpec spec, RuleSet rules)
    {
        var policy = Policy(spec);
        var schema = _schemas.GetOrAdd(rules, ruleSet => FeatureSchema.Build(resources, ruleSet));
        if (policy.SchemaId != schema.Id)
        {
            throw new InvalidDataException($"Policy '{spec.Path}' was trained under feature schema '{policy.SchemaId}'; this content and rule set give '{schema.Id}'. Retrain it, or evaluate it on the content it knows.");
        }

        // The id is a fingerprint of the names, but an edited file can carry the id with other names: the rows
        // are only meaningful on the exact feature order they were trained on.
        if (!policy.FeatureNames.SequenceEqual(schema.FeatureNames, StringComparer.Ordinal))
        {
            throw new InvalidDataException($"Policy '{spec.Path}' names its features in another order than feature schema '{schema.Id}'.");
        }

        // The schema does not carry the declaration mode (the observation encodes no intent), so a policy that
        // only ever chose at the slot would score every intent at its fallback and play the first spell listed.
        // The other way round is safe: a policy that never chose at the slot declares, then targets (ADR 0110).
        if (rules.CombatDeclaration == CombatDeclaration.HiddenIntent && policy.Learned(ActionEncoder.ActKeyPrefix) && !policy.Learned(ActionEncoder.IntentKeyPrefix))
        {
            throw new InvalidDataException($"Policy '{spec.Path}' learned to choose spells at the slot and never to declare an intent; play it with '--declaration at-activation'.");
        }

        return new PolicyAgent(policy, new ObservationBuilder(schema), new ActionEncoder(schema), new CandidateTerms(resources, rules));
    }
}
