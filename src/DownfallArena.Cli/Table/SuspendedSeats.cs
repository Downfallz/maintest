using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Cli.Hosting;

namespace DownfallArena.Cli.Table;

/// <summary>
/// The seats of the accounts the operator suspended (ADR 0178): kept a day for the player, in case the account is
/// restored, then offered to other players as a deleted account's are. The pass writes no account: it runs in a
/// process of its own (ADR 0162), and the operator's restores, renames and deletions are the API's to write. Offering
/// is idempotent instead, since a seat offered is no longer the account's, so a later pass finds nothing to offer.
/// The accounts are read one at a time (#1333): a document that does not read is named and passed, and a store out
/// of service costs this stage alone, said once.
/// </summary>
internal sealed class SuspendedSeats(IAccountStore accounts, LobbyApi lobby)
{
    /// <summary>Where an account that could not be read is said: the console unless a test reads it.</summary>
    public Action<string> Said { get; init; } = Console.WriteLine;

    /// <summary>The accounts whose seats this pass offered: those suspended a day or more that still held a seat.</summary>
    public async Task<IReadOnlyList<string>> ReleaseAsync(DateTimeOffset now)
    {
        IReadOnlyList<Application.Accounts.Account>? read;
        try
        {
            read = await AccountsOneByOne.ReadAsync(accounts, await accounts.ListIdsAsync(), Said, "  Suspended accounts: the accounts could not be read, so no seat was offered");
        }
        catch (Exception failure) when (AccountsOneByOne.Unreadable(failure))
        {
            Said($"  Suspended accounts: the accounts could not be listed, so no seat was offered: {HttpHost.OneLine(failure)}");
            return [];
        }

        var released = new List<string>();
        foreach (var listed in (read ?? []).Where(account => account.Suspension?.SeatsDue(now) == true))
        {
            try
            {
                // Read again just before the seats are offered: an account the operator restored since the listing keeps
                // them, and one suspended again since is kept its own day.
                if (await accounts.FindAsync(listed.Id) is not { Suspension: { } current } || current.At != listed.Suspension!.At || !current.SeatsDue(now))
                {
                    continue;
                }

                if (await lobby.ReleaseAsync(listed.Id) > 0)
                {
                    released.Add(listed.Id.Value);
                }
            }
            catch (Exception failure) when (AccountsOneByOne.Unreadable(failure))
            {
                Said($"  Account {listed.Id}: suspended a day ago, its seats could not be offered, the next pass will: {HttpHost.OneLine(failure)}");
            }
        }

        return released;
    }
}
