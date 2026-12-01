using DownfallArena.Application.Accounts.Friends;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Accounts.Ports;

/// <summary>
/// Where each account's side of its friendships is kept (ADR 0129): one document per account, read and written
/// whole. The rules -- mutual, one request per pair, how many -- are <see cref="Friends" />'s; this only keeps the
/// lists. Owned by Application, implemented by Infrastructure beside the account store.
/// </summary>
public interface IFriendStore
{
    /// <summary>The account's list; <see cref="FriendList.Empty" /> for an account that has none.</summary>
    Task<FriendList> ListAsync(AccountId account, CancellationToken cancellationToken = default);

    /// <summary>
    /// Replaces the account's list whatever was there; an empty one leaves nothing behind. For seeding a store only:
    /// <see cref="Friends" /> writes over the version read, as the hourly job writes these lists too (#1344).
    /// </summary>
    Task SaveAsync(AccountId account, FriendList list, CancellationToken cancellationToken = default);

    /// <summary>The account's list and the version it was read at; no version for an account that has no list.</summary>
    Task<FriendListRead> ReadAsync(AccountId account, CancellationToken cancellationToken = default);

    /// <summary>
    /// Replaces the account's list only if it is still at <paramref name="version" /> (none: only if there is no list
    /// yet). False, writing nothing, when another write came first; an empty list leaves nothing behind (#1286).
    /// </summary>
    Task<bool> SaveIfUnchangedAsync(AccountId account, FriendList list, string? version, CancellationToken cancellationToken = default);

    /// <summary>
    /// The accounts that have a list of friends kept, read from where each is kept: what the hourly job sweeps for the accounts
    /// that are gone, when a deletion stopped before it forgot this one (#1286).
    /// </summary>
    Task<IReadOnlyList<AccountId>> ListAccountsAsync(CancellationToken cancellationToken = default);

    /// <summary>Removes the account's own document; the links other accounts hold to it are the caller's to clear.</summary>
    Task ForgetAsync(AccountId account, CancellationToken cancellationToken = default);
}
