using DownfallArena.Application.Accounts.Ports;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Primitives;

namespace DownfallArena.Application.Accounts.Friends;

/// <summary>
/// Friendships (ADR 0129): one player asks another by their exact name, the other accepts or declines, and until
/// then it is a request on both lists. Asking somebody who already asked you accepts. Declining, withdrawing and
/// removing are silent and leave neither side with a link. Every change writes two documents, the asker's then the
/// other's, under the one lock all account writes take, and each over the version read: the hourly job writes these
/// lists from a process of its own (#1286, #1344). A change that stopped between its two writes is put right by the
/// next change between the two.
/// </summary>
public sealed class Friends
{
    /// <summary>
    /// How many friends one account keeps at most, and, separately, how many pending requests (incoming and
    /// outgoing together): a bound on a document, and on a lobby panel. Checked for both accounts: a friendship
    /// counts on both lists, so neither may be full.
    /// </summary>
    public const int MostLinks = 100;

    private static readonly SemaphoreSlim Writes = new(1, 1);

    private readonly IFriendStore _store;
    private readonly IAccountStore _accounts;
    private readonly TimeProvider _clock;

    public Friends(IFriendStore store, IAccountStore accounts, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(store);
        ArgumentNullException.ThrowIfNull(accounts);
        ArgumentNullException.ThrowIfNull(clock);
        _store = store;
        _accounts = accounts;
        _clock = clock;
    }

    public Task<FriendList> ListAsync(AccountId account, CancellationToken cancellationToken = default) => _store.ListAsync(account, cancellationToken);

    /// <summary>Whether the two are friends, read from the first one's list.</summary>
    public async Task<bool> AreFriendsAsync(AccountId one, AccountId other, CancellationToken cancellationToken = default) =>
        (await _store.ListAsync(one, cancellationToken)).Has(other);

    /// <summary>
    /// Asks the player with that name to be a friend: a request they will see, or a friendship at once when they
    /// had already asked. Refused for a name nobody holds, for your own, for a friend already, for a player already
    /// asked, and past <see cref="MostLinks" /> on either side.
    /// </summary>
    public async Task<Result<FriendAsked>> AskAsync(AccountId me, string? name, CancellationToken cancellationToken = default)
    {
        if (await ResolveAsync(name, cancellationToken) is not { } other)
        {
            return Result.Failure<FriendAsked>(FriendErrors.NoSuchPlayer);
        }

        if (other == me)
        {
            return Result.Failure<FriendAsked>(FriendErrors.Self);
        }

        await Writes.WaitAsync(cancellationToken);
        try
        {
            var linking = false;
            return await DecidedAsync(() => AskOnceAsync(me, other, () => linking = true, linking, cancellationToken), me, other);
        }
        finally
        {
            Writes.Release();
        }
    }

    /// <summary>Accepts the request that account made: friends from now on, on both lists.</summary>
    public async Task<Result> AcceptAsync(AccountId me, AccountId other, CancellationToken cancellationToken = default)
    {
        await Writes.WaitAsync(cancellationToken);
        try
        {
            return await DecidedAsync(() => AcceptOnceAsync(me, other, cancellationToken), me, other);
        }
        finally
        {
            Writes.Release();
        }
    }

    /// <summary>
    /// Declines that account's request, withdraws yours to it, or removes it as a friend: whichever link there is,
    /// neither side keeps it. True when there was something to remove.
    /// </summary>
    public async Task<bool> UnlinkAsync(AccountId me, AccountId other, CancellationToken cancellationToken = default)
    {
        await Writes.WaitAsync(cancellationToken);
        try
        {
            return await DecidedAsync(() => UnlinkOnceAsync(me, other, cancellationToken), me, other);
        }
        finally
        {
            Writes.Release();
        }
    }

    /// <summary>The accounts that have a list kept: what the hourly job sweeps for the accounts that are gone (#1286).</summary>
    public Task<IReadOnlyList<AccountId>> AccountsAsync(CancellationToken cancellationToken = default) => _store.ListAccountsAsync(cancellationToken);

    /// <summary>The account is going (ADR 0122): no list of its own, and no link to it on anybody else's.</summary>
    public async Task ForgetAsync(AccountId me, CancellationToken cancellationToken = default)
    {
        await Writes.WaitAsync(cancellationToken);
        try
        {
            var mine = await _store.ListAsync(me, cancellationToken);
            foreach (var other in mine.Friends.Concat(mine.Incoming).Concat(mine.Outgoing).Select(link => link.Other).Distinct())
            {
                await UnlinkGoneAsync(other, me, cancellationToken);
            }

            await _store.ForgetAsync(me, cancellationToken);
        }
        finally
        {
            Writes.Release();
        }
    }

    /// <summary>How many writes in a row taking a gone account off a list may lose to others before it gives up.</summary>
    public const int Tries = 8;

    // Over the version read: the hourly job runs this in a process of its own, beside the API's writes to the same
    // list, and the lock above holds one process only (#1286). A write that loses reads the list again.
    private async Task UnlinkGoneAsync(AccountId other, AccountId gone, CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < Tries; attempt++)
        {
            var read = await _store.ReadAsync(other, cancellationToken);
            if (!read.List.Links(gone) || await _store.SaveIfUnchangedAsync(other, read.List.Without(gone), read.Version, cancellationToken))
            {
                return;
            }
        }

        throw new IOException($"The friends of account {other} lost {Tries} writes in a row to others.");
    }

    private static int Pending(FriendList list) => list.Incoming.Count + list.Outgoing.Count;

    /// <summary>Whether one more friendship would take either account past <see cref="MostLinks" /> friends.</summary>
    private static bool FriendsFull(FriendList mine, FriendList theirs) => mine.Friends.Count >= MostLinks || theirs.Friends.Count >= MostLinks;

    // One decision on both lists as they are, written over the versions read: the hourly job takes a gone account off
    // these lists from a process of its own, which the lock above does not hold (#1344). A write that loses is the
    // whole decision read and made again; a first write that went through is a change stopped halfway, which the next
    // decision between the two puts right.
    private static async Task<T> DecidedAsync<T>(Func<Task<(bool Lost, T Answer)>> once, AccountId me, AccountId other)
    {
        for (var attempt = 0; attempt < Tries; attempt++)
        {
            var (lost, answer) = await once();
            if (!lost)
            {
                return answer;
            }
        }

        throw new IOException($"The friends of accounts {me} and {other} lost {Tries} writes in a row to others.");
    }

    // linked: an earlier try of this ask decided on a friendship, and may have written one side of it.
    private async Task<(bool Lost, Result<FriendAsked> Answer)> AskOnceAsync(AccountId me, AccountId other, Action linking, bool linked, CancellationToken cancellationToken)
    {
        // Checked again under the lock, on both sides: an account deleted since the name was resolved is nobody
        // to ask, and a request that signed in before its own account went must not write that account back.
        if (await GoneAsync(me, other, cancellationToken))
        {
            return (false, Result.Failure<FriendAsked>(FriendErrors.NoSuchPlayer));
        }

        var mineRead = await _store.ReadAsync(me, cancellationToken);
        var theirsRead = await _store.ReadAsync(other, cancellationToken);
        var (mine, theirs) = (mineRead.List, theirsRead.List);
        if (mine.Has(other) || theirs.Has(me))
        {
            // One side only is a change that stopped halfway: both sides are made to agree. Halfway through this very
            // ask, the friendship is the one it made, not one already there.
            var lost = !await LinkAsync(me, mineRead, other, theirsRead, cancellationToken);
            return await StillThereAsync(me, other, lost, linked ? Result.Success(new FriendAsked(other, Accepted: true)) : Result.Failure<FriendAsked>(FriendErrors.AlreadyFriends), NoSuchPlayer, cancellationToken);
        }

        if (mine.AskedBy(other) || theirs.Asked(me))
        {
            // A friendship this ask wrote halfway is found above, by Has, before this count.
            if (FriendsFull(mine, theirs))
            {
                return (false, Result.Failure<FriendAsked>(FriendErrors.TooMany));
            }

            linking();
            var linkLost = !await LinkAsync(me, mineRead, other, theirsRead, cancellationToken);
            return await StillThereAsync(me, other, linkLost, Result.Success(new FriendAsked(other, Accepted: true)), NoSuchPlayer, cancellationToken);
        }

        if (mine.Asked(other) && theirs.AskedBy(me))
        {
            return (false, Result.Failure<FriendAsked>(FriendErrors.AlreadyAsked));
        }

        // Without the request between the two: one on one side only is this request stopped halfway, not one more.
        if (Pending(mine.Without(other)) >= MostLinks || Pending(theirs.Without(me)) >= MostLinks)
        {
            return (false, Result.Failure<FriendAsked>(FriendErrors.TooMany));
        }

        var now = _clock.GetUtcNow();
        var asked = await SaveBothAsync(
            me, mineRead, mine.Without(other) with { Outgoing = [.. mine.Outgoing.Where(link => link.Other != other), new FriendLink(other, now)] },
            other, theirsRead, theirs.Without(me) with { Incoming = [.. theirs.Incoming.Where(link => link.Other != me), new FriendLink(me, now)] },
            cancellationToken);
        return await StillThereAsync(me, other, !asked, Result.Success(new FriendAsked(other, Accepted: false)), NoSuchPlayer, cancellationToken);
    }

    private async Task<(bool Lost, Result Answer)> AcceptOnceAsync(AccountId me, AccountId other, CancellationToken cancellationToken)
    {
        if (await GoneAsync(me, other, cancellationToken))
        {
            return (false, Result.Failure(FriendErrors.NoSuchPlayer));
        }

        var mineRead = await _store.ReadAsync(me, cancellationToken);
        var theirsRead = await _store.ReadAsync(other, cancellationToken);
        var (mine, theirs) = (mineRead.List, theirsRead.List);
        if (!mine.AskedBy(other) && !theirs.Asked(me))
        {
            return (false, mine.Has(other) ? Result.Failure(FriendErrors.AlreadyFriends) : Result.Failure(FriendErrors.NoSuchRequest));
        }

        // Without the link between the two: a friend this accept wrote on an earlier try is not one more.
        if (FriendsFull(mine.Without(other), theirs.Without(me)))
        {
            return (false, Result.Failure(FriendErrors.TooMany));
        }

        var lostLink = !await LinkAsync(me, mineRead, other, theirsRead, cancellationToken);
        return await StillThereAsync(me, other, lostLink, Result.Success(), Result.Failure(FriendErrors.NoSuchPlayer), cancellationToken);
    }

    private static Result<FriendAsked> NoSuchPlayer => Result.Failure<FriendAsked>(FriendErrors.NoSuchPlayer);

    // Read again after both writes landed, as the notices' door does (#1344): an account deleted meanwhile may have had
    // its list forgotten by the hourly job before this write, or forgets it after, and either way no sweep finds the
    // link left on the other side. Its link goes, and the answer is the one a deleted account gets.
    private async Task<(bool Lost, T Answer)> StillThereAsync<T>(AccountId me, AccountId other, bool lost, T answer, T gone, CancellationToken cancellationToken) =>
        !lost && await GoneAsync(me, other, cancellationToken) ? (false, gone) : (lost, answer);

    // Whether either account is gone. The one still there loses its link to the gone one first, over the version read:
    // an earlier try may have written it before the other's list was forgotten, and no sweep lists a list that is gone.
    private async Task<bool> GoneAsync(AccountId me, AccountId other, CancellationToken cancellationToken)
    {
        var (meThere, otherThere) = (await _accounts.FindAsync(me, cancellationToken) is not null, await _accounts.FindAsync(other, cancellationToken) is not null);
        if (meThere && !otherThere)
        {
            await UnlinkGoneAsync(me, other, cancellationToken);
        }
        else if (otherThere && !meThere)
        {
            await UnlinkGoneAsync(other, me, cancellationToken);
        }

        return !(meThere && otherThere);
    }

    private async Task<(bool Lost, bool Answer)> UnlinkOnceAsync(AccountId me, AccountId other, CancellationToken cancellationToken)
    {
        var mineRead = await _store.ReadAsync(me, cancellationToken);
        var theirsRead = await _store.ReadAsync(other, cancellationToken);
        if (!mineRead.List.Links(other) && !theirsRead.List.Links(me))
        {
            return (false, false);
        }

        return (!await SaveBothAsync(me, mineRead, mineRead.List.Without(other), other, theirsRead, theirsRead.List.Without(me), cancellationToken), true);
    }

    private async Task<bool> LinkAsync(AccountId me, FriendListRead mineRead, AccountId other, FriendListRead theirsRead, CancellationToken cancellationToken)
    {
        var (mine, theirs) = (mineRead.List, theirsRead.List);
        var since = mine.Friends.Concat(theirs.Friends).FirstOrDefault(link => link.Other == other || link.Other == me)?.Since ?? _clock.GetUtcNow();
        return await SaveBothAsync(
            me, mineRead, mine.Without(other) with { Friends = [.. mine.Friends.Where(link => link.Other != other), new FriendLink(other, since)] },
            other, theirsRead, theirs.Without(me) with { Friends = [.. theirs.Friends.Where(link => link.Other != me), new FriendLink(me, since)] },
            cancellationToken);
    }

    /// <summary>The asker's list, then the other's, each over the version read; false as soon as one loses to another write.</summary>
    private async Task<bool> SaveBothAsync(
        AccountId me, FriendListRead mineRead, FriendList mine, AccountId other, FriendListRead theirsRead, FriendList theirs, CancellationToken cancellationToken) =>
        await _store.SaveIfUnchangedAsync(me, mine, mineRead.Version, cancellationToken)
        && await _store.SaveIfUnchangedAsync(other, theirs, theirsRead.Version, cancellationToken);

    /// <summary>The account with that name, or none: a name nobody holds, a name whose account is gone, or not a name at all.</summary>
    private async Task<AccountId?> ResolveAsync(string? name, CancellationToken cancellationToken)
    {
        var username = Username.Create(name);
        if (username.IsFailure)
        {
            return null;
        }

        if (await _accounts.FindUsernameAsync(username.Value, cancellationToken) is not { } held)
        {
            return null;
        }

        return await _accounts.FindAsync(held.Account, cancellationToken) is null ? null : held.Account;
    }
}
