using DownfallArena.Application.Accounts.Friends;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Infrastructure.Tests.Accounts;

/// <summary>What every friend store promises, played against each adapter.</summary>
public abstract class FriendStoreContract
{
    protected static CancellationToken Cancel => TestContext.Current.CancellationToken;

    protected abstract Task<IFriendStore> StoreAsync();

    private static FriendLink Link(int day) => new(AccountId.New(), new DateTimeOffset(2026, 11, day, 20, 0, 0, TimeSpan.Zero));

    [Fact]
    public async Task A_list_reads_back_as_it_was_saved_and_a_save_replaces_the_one_before()
    {
        var store = await StoreAsync();
        var account = AccountId.New();
        var list = new FriendList([Link(1), Link(2)], [Link(3)], [Link(4)]);

        await store.SaveAsync(account, list, Cancel);
        (await store.ListAsync(account, Cancel)).ShouldBe(list);

        var smaller = list with { Incoming = [] };
        await store.SaveAsync(account, smaller, Cancel);
        (await store.ListAsync(account, Cancel)).ShouldBe(smaller);
    }

    [Fact]
    public async Task An_account_with_no_list_reads_as_empty_and_an_empty_save_leaves_none()
    {
        var store = await StoreAsync();
        var account = AccountId.New();

        (await store.ListAsync(account, Cancel)).ShouldBe(FriendList.Empty);

        await store.SaveAsync(account, new FriendList([Link(1)], [], []), Cancel);
        await store.SaveAsync(account, FriendList.Empty, Cancel);
        (await store.ListAsync(account, Cancel)).ShouldBe(FriendList.Empty);
    }

    [Fact]
    public async Task Forgetting_an_account_removes_its_list_and_forgetting_twice_is_fine()
    {
        var store = await StoreAsync();
        var account = AccountId.New();
        await store.SaveAsync(account, new FriendList([Link(1)], [], []), Cancel);

        await store.ForgetAsync(account, Cancel);
        await store.ForgetAsync(account, Cancel);

        (await store.ListAsync(account, Cancel)).ShouldBe(FriendList.Empty);
    }

    /// <summary>What the hourly job sweeps for the accounts that are gone (#1286): each account with a list, once.</summary>
    [Fact]
    public async Task The_accounts_with_a_list_are_listed_and_a_forgotten_one_is_not()
    {
        var store = await StoreAsync();
        var kept = AccountId.New();
        var gone = AccountId.New();
        await store.SaveAsync(kept, new FriendList([Link(1), Link(2)], [], []), Cancel);
        await store.SaveAsync(gone, new FriendList([Link(1)], [], []), Cancel);
        await store.ForgetAsync(gone, Cancel);

        var listed = await store.ListAccountsAsync(Cancel);

        listed.Count(account => account == kept).ShouldBe(1);
        listed.ShouldNotContain(gone);
    }

    /// <summary>A save over the version read is refused once another write came first (#1286), and writes nothing.</summary>
    [Fact]
    public async Task A_save_over_a_version_another_write_moved_is_refused()
    {
        var store = await StoreAsync();
        var account = AccountId.New();
        await store.SaveAsync(account, new FriendList([Link(1)], [], []), Cancel);
        var read = await store.ReadAsync(account, Cancel);
        await store.SaveAsync(account, new FriendList([Link(1), Link(2)], [], []), Cancel);

        var saved = await store.SaveIfUnchangedAsync(account, FriendList.Empty, read.Version, Cancel);

        saved.ShouldBeFalse();
        (await store.ListAsync(account, Cancel)).Friends.Count.ShouldBe(2);
    }

    /// <summary>A save over the version read goes through, an empty list leaving none; none read means only if none is there.</summary>
    [Fact]
    public async Task A_save_over_the_version_read_is_written_and_an_empty_one_leaves_none()
    {
        var store = await StoreAsync();
        var account = AccountId.New();
        (await store.ReadAsync(account, Cancel)).ShouldBe(new FriendListRead(FriendList.Empty, null));
        (await store.SaveIfUnchangedAsync(account, new FriendList([Link(1)], [], []), null, Cancel)).ShouldBeTrue();
        (await store.SaveIfUnchangedAsync(account, new FriendList([Link(2)], [], []), null, Cancel)).ShouldBeFalse();
        var read = await store.ReadAsync(account, Cancel);

        var emptied = await store.SaveIfUnchangedAsync(account, FriendList.Empty, read.Version, Cancel);

        emptied.ShouldBeTrue();
        (await store.ReadAsync(account, Cancel)).ShouldBe(new FriendListRead(FriendList.Empty, null));
        (await store.ListAccountsAsync(Cancel)).ShouldNotContain(account);
    }
}
