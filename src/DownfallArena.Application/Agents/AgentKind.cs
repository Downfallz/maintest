namespace DownfallArena.Application.Agents;

/// <summary>
/// The kinds of player agent the engine can seat. New agents get a value here and a case in <see cref="AgentFactory"/>.
/// </summary>
public enum AgentKind
{
    /// <summary>Picks uniformly among the options.</summary>
    Random,

    /// <summary>One-step lookahead with the built-in weights; the deterministic baseline.</summary>
    Greedy,

    /// <summary>One-step lookahead with weights read from the file the spec names.</summary>
    Heuristic,

    /// <summary>A trained policy read from the <c>policy.json</c> the spec names (docs/learning/training.md).</summary>
    Policy,

    /// <summary>Another agent, but a share of decisions the spec names are taken at random, to record exploration (ADR 0014).</summary>
    Explore,

    /// <summary>Plays the round out on a hypothetical board before choosing a combat move (ADR 0047); the built-in weights, or the file the spec names, or another agent it plays the guessed seats as (ADR 0055).</summary>
    Lookahead,

    /// <summary>The lookahead agent with every enemy slot played as the reply that costs the actor most; the built-in weights, or the file the spec names, or another agent (ADR 0055).</summary>
    Minimax,

    /// <summary>Another agent whose round-1 picks buy the packages the spec names: <c>opening:brute+occultist</c>, Greedy unless a third segment names another (ADR 0109).</summary>
    Opening,

    /// <summary>Another agent whose creatures all take the tempo the spec names, every round: <c>tempo:instinct</c>, Greedy unless a third segment names another (F6 of docs/tabletop/first-playtest-plan.md).</summary>
    Tempo,
}
