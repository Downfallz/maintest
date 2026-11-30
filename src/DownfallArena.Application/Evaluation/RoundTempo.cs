namespace DownfallArena.Application.Evaluation;

/// <summary>How many of one side's creatures took each tempo in one round.</summary>
public sealed record RoundTempo(int Round, int Instinct, int Precision);
