using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Cli.Hosting;

namespace DownfallArena.Cli.Table;

/// <summary>
/// The guests no browser can reach any more (ADR 0207), removed by the hourly job with what was kept for them: the
/// account, its identity's binding and its name, its game settings and tutorials, its activity. A guest's session
/// lives <see cref="AccountSessions.Lifetime" /> from its last renewal, which follows its last use within the hour the
/// last-seen time lags by (<see cref="AccountActivityLog.SeenEvery" />); a guest unused for <see cref="KeptFor" /> holds no
/// session a browser still keeps, so no request of the API process can be writing it while this one removes it.
/// A guest holds no seat, friend, device, notice or feedback: the routes that make them refuse it.
/// </summary>
internal sealed class IdleGuests(IAccountStore accounts, IAccountActivityStore activity, IPreferenceStore? preferences, TimeProvider clock)
{
    /// <summary>How long after its last use a guest is removed: its session's lifetime, and a day.</summary>
    public static readonly TimeSpan KeptFor = AccountSessions.Lifetime + TimeSpan.FromDays(1);

    /// <summary>The devices kept per account, swept for the accounts that are gone (#1286); none on a host that keeps none.</summary>
    public AccountDevices? Devices { get; init; }

    /// <summary>The bells kept per account (ADR 0201), swept for the accounts that are gone (#1286).</summary>
    public AccountNoticeLog? Notices { get; init; }

    /// <summary>The friendships (ADR 0129), swept for the accounts that are gone with the links others hold to them (#1286).</summary>
    public Application.Accounts.Friends.Friends? Friends { get; init; }

    /// <summary>Where a guest that could not be removed is said: the console unless a test reads it.</summary>
    public Action<string> Said { get; init; } = Console.WriteLine;

    /// <summary>
    /// Removes every guest last used <see cref="KeptFor" /> or more before <paramref name="now" />, and says how many went;
    /// then forgets the settings, Tutorials and activity left by an account that is gone, and its devices, bell and
    /// friends, which a player's own deletion that stopped partway leaves (#1286).
    /// An account whose document does not read is named, and neither removed nor taken for gone (#1285).
    /// </summary>
    public async Task<int> RemoveAsync(DateTimeOffset now)
    {
        HashSet<SharedKernel.Identifiers.AccountId> listed;
        Dictionary<SharedKernel.Identifiers.AccountId, AccountActivity> used;
        try
        {
            listed = [.. await accounts.ListIdsAsync()];
            used = (await activity.ListAsync()).ToDictionary(one => one.Account);
        }
        catch (Exception failure) when (Unreadable(failure))
        {
            // The pass goes on without this stage: the next one removes them.
            Said($"  Guests: the accounts could not be listed, so none was removed: {HttpHost.OneLine(failure)}");
            return 0;
        }

        // Read one at a time: a document that does not read is named and stays listed, so nothing kept for it is
        // forgotten, and every other guest still goes (#1285).
        if (await AccountsOneByOne.ReadAsync(accounts, listed, Said, "  Guests: the accounts could not be read, so none was removed") is not { } read)
        {
            return 0;
        }

        var guests = read.Where(account => account.IsGuest).ToList();
        var removed = 0;
        foreach (var id in guests.Where(guest => Idle(guest, used.GetValueOrDefault(guest.Id), now)).Select(guest => guest.Id))
        {
            if (await RemoveOneAsync(id, now))
            {
                removed++;
            }
        }

        await ForgetLeftAsync(listed, used.Keys);
        await ForgetLeftBehindAsync(listed);
        return removed;
    }

    // One idle guest removed, and what was kept for it forgotten after; whether its account went.
    private async Task<bool> RemoveOneAsync(SharedKernel.Identifiers.AccountId id, DateTimeOffset now)
    {
        try
        {
            // Read again just before it goes: a guest used since is kept.
            var kept = await activity.FindAsync(id);
            if (await accounts.FindAsync(id) is not { IsGuest: true } guest || !Idle(guest, kept, now))
            {
                return false;
            }

            // The account goes first, and only while it is still a guest: the API may upgrade it meanwhile, under no
            // lock this process holds, and an upgraded guest keeps its tutorials and activity (#1253). What is kept for
            // it goes after; a pass that stops between them leaves it to the next pass, which finds it in ForgetLeftAsync.
            if (!await new AccountRegistry(accounts, clock).DeleteAsync(guest.Id, account => account.IsGuest))
            {
                return false;
            }
        }
        catch (Exception failure) when (Unreadable(failure))
        {
            Said($"  Account {id}: a guest unused for {KeptFor.TotalDays:0} days could not be removed: {HttpHost.OneLine(failure)}");
            return false;
        }

        try
        {
            await ForgetAsync(id);
        }
        catch (Exception failure) when (Unreadable(failure))
        {
            Said($"  Account {id}: a removed guest's settings or activity could not be forgotten, the next pass will: {HttpHost.OneLine(failure)}");
        }

        return true;
    }

    // What a removed account left behind, by a pass that stopped between the account and the rest. Listed after the
    // removals, so a listing that fails costs only this sweep, never them. Read again: an account made since the
    // listing is not gone.
    private async Task ForgetLeftAsync(HashSet<SharedKernel.Identifiers.AccountId> listed, IEnumerable<SharedKernel.Identifiers.AccountId> withActivity)
    {
        IReadOnlyList<SharedKernel.Identifiers.AccountId> chose;
        try
        {
            chose = preferences is null ? [] : await preferences.ListAccountsAsync();
        }
        catch (Exception failure) when (Unreadable(failure))
        {
            Said($"  Guests: the settings could not be listed, so only the activity left by removed accounts is forgotten: {HttpHost.OneLine(failure)}");
            chose = [];
        }

        foreach (var left in chose.Concat(withActivity).Where(id => !listed.Contains(id)).Distinct())
        {
            try
            {
                if (await accounts.FindAsync(left) is null)
                {
                    await ForgetAsync(left);
                }
            }
            catch (Exception failure) when (Unreadable(failure))
            {
                Said($"  Account {left}: what a removed account left behind could not be forgotten: {HttpHost.OneLine(failure)}");
            }
        }
    }

    // Its settings and Tutorials first and its activity last, so a forget that stops partway leaves the activity the
    // next pass finds it by, when the listing of the settings cannot.
    private async Task ForgetAsync(SharedKernel.Identifiers.AccountId account)
    {
        if (preferences is not null)
        {
            await preferences.ForgetAsync(account);
        }

        await activity.ForgetAsync(account);
    }

    // What a player's own deletion left, when it stopped after the account went (#1286): its devices, its bell and its
    // friends, each store listed on its own, so one that cannot be listed costs its own sweep alone. Read again: an
    // account made since the listing is not gone.
    private async Task ForgetLeftBehindAsync(HashSet<SharedKernel.Identifiers.AccountId> listed)
    {
        await SweepAsync("devices", Devices is { } devices ? devices.AccountsAsync : null, id => Devices!.ForgetAsync(id), listed);
        await SweepAsync("notices", Notices is { } notices ? notices.AccountsAsync : null, id => Notices!.ForgetAsync(id), listed);
        await SweepAsync("friends", Friends is { } friends ? friends.AccountsAsync : null, id => Friends!.ForgetAsync(id), listed);
    }

    private async Task SweepAsync(
        string what,
        Func<CancellationToken, Task<IReadOnlyList<SharedKernel.Identifiers.AccountId>>>? list,
        Func<SharedKernel.Identifiers.AccountId, Task> forget,
        HashSet<SharedKernel.Identifiers.AccountId> listed)
    {
        if (list is null)
        {
            return;
        }

        IReadOnlyList<SharedKernel.Identifiers.AccountId> kept;
        try
        {
            kept = await list(CancellationToken.None);
        }
        catch (Exception failure) when (Unreadable(failure))
        {
            Said($"  Guests: the {what} could not be listed, so what removed accounts left there is kept: {HttpHost.OneLine(failure)}");
            return;
        }

        foreach (var left in kept.Where(id => !listed.Contains(id)).Distinct())
        {
            try
            {
                if (await accounts.FindAsync(left) is null)
                {
                    await forget(left);
                }
            }
            catch (Exception failure) when (Unreadable(failure))
            {
                Said($"  Account {left}: the {what} a removed account left behind could not be forgotten: {HttpHost.OneLine(failure)}");
            }
        }
    }

    // A store out of service, or a document that does not read: what stops this stage and never the pass.
    private static bool Unreadable(Exception failure) => AccountsOneByOne.Unreadable(failure);

    // Last used: its last sign-in or request, or its making when neither was kept.
    private static bool Idle(Account guest, AccountActivity? kept, DateTimeOffset now)
    {
        var last = guest.CreatedAt;
        if (kept?.LastSignIn is { } signedIn && signedIn > last)
        {
            last = signedIn;
        }

        if (kept?.LastSeen is { } seen && seen > last)
        {
            last = seen;
        }

        return now - last >= KeptFor;
    }
}
