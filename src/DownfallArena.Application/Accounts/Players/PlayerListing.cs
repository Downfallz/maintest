using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Accounts.Players;

/// <summary>
/// The operator's list of players as read (ADR 0174): every account that reads, and the ids of those whose document
/// does not, so the operator is told which to look at and the list still answers (#1333).
/// </summary>
public sealed record PlayerListing(IReadOnlyList<PlayerSummary> Players, IReadOnlyList<AccountId> Unread);
