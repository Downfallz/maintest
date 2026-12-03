using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Cli.Hosting;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Cli.Table;

/// <summary>
/// The accounts an hourly stage reads, one at a time from their ids (#1285, #1333): a document that does not read is
/// named and passed, so every other account is still read. The store refusing one account is that account's trouble;
/// refusing two in a row, it is out of service, and the stage says so once and reads nothing more.
/// </summary>
internal static class AccountsOneByOne
{
    /// <summary>
    /// The accounts of <paramref name="ids" /> that read, in their order, those gone since the listing left out; null
    /// when the store is out of service, which <paramref name="outOfService" /> says, followed by the failure.
    /// </summary>
    public static async Task<IReadOnlyList<Account>?> ReadAsync(IAccountStore accounts, IEnumerable<AccountId> ids, Action<string> said, string outOfService)
    {
        ArgumentNullException.ThrowIfNull(accounts);
        ArgumentNullException.ThrowIfNull(ids);
        ArgumentNullException.ThrowIfNull(said);
        var read = new List<Account>();
        (AccountId Id, Exception Failure)? refused = null;
        foreach (var id in ids)
        {
            try
            {
                var account = await accounts.FindAsync(id);
                SayRefused(said, refused);
                refused = null;
                if (account is not null)
                {
                    read.Add(account);
                }
            }
            catch (Exception failure) when (TableRegistry.StoreFails(failure))
            {
                if (refused is not null)
                {
                    said($"{outOfService}: {HttpHost.OneLine(failure)}");
                    return null;
                }

                refused = (id, failure);
            }
            catch (Exception failure) when (Unreadable(failure))
            {
                SayRefused(said, refused);
                refused = null;
                said($"  Account {id}: its document could not be read, so it is left as it is: {HttpHost.OneLine(failure)}");
            }
        }

        SayRefused(said, refused);
        return read;
    }

    /// <summary>A store out of service, or a document that does not read: what stops a stage and never the pass.</summary>
    public static bool Unreadable(Exception failure) =>
        TableRegistry.StoreFails(failure) || failure is System.Text.Json.JsonException or InvalidDataException or FormatException or ArgumentException;

    /// <summary>
    /// One store refusal, between reads that went through: the store's trouble with that account, not its document, so
    /// the operator is not sent to inspect a document that is fine (#1347).
    /// </summary>
    private static void SayRefused(Action<string> said, (AccountId Id, Exception Failure)? refused)
    {
        if (refused is { } one)
        {
            said($"  Account {one.Id}: the store refused to read it, so it is left as it is: {HttpHost.OneLine(one.Failure)}");
        }
    }
}
