using DownfallArena.Application.Accounts.Players;

namespace DownfallArena.Application.Admin;

/// <summary>
/// The players at a glance (headquarters A5): how many accounts, how many were seen and how many were made in the last
/// seven days, how many the operator suspended (ADR 0178), and how many accounts' documents do not read, which the
/// other counts leave out (#1346).
/// </summary>
public sealed record PlayerCounts(int Total, int SeenThisWeek, int NewThisWeek, int Suspended, int Unread = 0)
{
    public static PlayerCounts Of(PlayerListing listing, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(listing);
        return Of(listing.Players, now) with { Unread = listing.Unread.Count };
    }

    public static PlayerCounts Of(IReadOnlyCollection<PlayerSummary> players, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(players);
        var week = now.AddDays(-7);
        return new PlayerCounts(
            players.Count,
            players.Count(player => player.Activity?.LastSeen >= week),
            players.Count(player => player.Account.CreatedAt >= week),
            players.Count(player => player.Account.Suspension is not null));
    }
}
