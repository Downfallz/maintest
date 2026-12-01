using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Friends;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Application.Tests.Support;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Application.Tests.Accounts;

/// <summary>
/// Friendships are mutual (ADR 0129): a request on both lists until the other answers, a friendship on both once
/// they do, nothing on either once somebody declines, withdraws or removes. Asking back accepts; nobody is asked
/// twice; a deleted account is on nobody's list.
/// </summary>
public sealed class FriendsTests
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private readonly MemoryAccountStore _accounts = new();
    private readonly InMemoryFriends _store = new();
    private readonly FixedTimeProvider _clock = new(FixedTimeProvider.Default);
    private readonly Friends _friends;
    private readonly AccountId _mark;
    private readonly AccountId _bastien;

    public FriendsTests()
    {
        _friends = new Friends(_store, _accounts, _clock);
        _mark = Register("MarkF");
        _bastien = Register("bastien");
    }

    private AccountId Register(string name)
    {
        var id = AccountId.New();
        var username = Username.Create(name).Value;
        _accounts.Accounts[id] = new Account(id, AccountIdentities.Of(new ExternalIdentity(ExternalIdentity.Development, username.Key)), username, _clock.GetUtcNow(), 1);
        _accounts.Names[username.Key] = new UsernameReservation(username, id, _clock.GetUtcNow());
        return id;
    }

    [Fact]
    public async Task Asking_by_name_puts_a_request_on_both_lists_and_not_a_friendship()
    {
        var asked = await _friends.AskAsync(_mark, "Bastien", Cancel);

        asked.IsSuccess.ShouldBeTrue();
        asked.Value.ShouldBe(new FriendAsked(_bastien, Accepted: false));
        var mine = await _friends.ListAsync(_mark, Cancel);
        var theirs = await _friends.ListAsync(_bastien, Cancel);
        mine.Outgoing.ShouldBe([new FriendLink(_bastien, FixedTimeProvider.Default)]);
        mine.Friends.ShouldBeEmpty();
        theirs.Incoming.ShouldBe([new FriendLink(_mark, FixedTimeProvider.Default)]);
        (await _friends.AreFriendsAsync(_mark, _bastien, Cancel)).ShouldBeFalse();
    }

    [Fact]
    public async Task Accepting_makes_friends_of_both_and_leaves_no_request()
    {
        await _friends.AskAsync(_mark, "bastien", Cancel);

        (await _friends.AcceptAsync(_bastien, _mark, Cancel)).IsSuccess.ShouldBeTrue();

        (await _friends.AreFriendsAsync(_mark, _bastien, Cancel)).ShouldBeTrue();
        (await _friends.AreFriendsAsync(_bastien, _mark, Cancel)).ShouldBeTrue();
        (await _friends.ListAsync(_mark, Cancel)).Outgoing.ShouldBeEmpty();
        (await _friends.ListAsync(_bastien, Cancel)).Incoming.ShouldBeEmpty();
    }

    [Fact]
    public async Task Asking_back_is_accepting()
    {
        await _friends.AskAsync(_mark, "bastien", Cancel);

        var asked = await _friends.AskAsync(_bastien, "markf", Cancel);

        asked.Value.Accepted.ShouldBeTrue();
        (await _friends.AreFriendsAsync(_mark, _bastien, Cancel)).ShouldBeTrue();
    }

    [Fact]
    public async Task Nobody_is_asked_twice_a_friend_is_not_asked_and_you_cannot_ask_yourself_or_nobody()
    {
        await _friends.AskAsync(_mark, "bastien", Cancel);
        (await _friends.AskAsync(_mark, "bastien", Cancel)).Error.ShouldBe(FriendErrors.AlreadyAsked);

        await _friends.AcceptAsync(_bastien, _mark, Cancel);
        (await _friends.AskAsync(_mark, "bastien", Cancel)).Error.ShouldBe(FriendErrors.AlreadyFriends);
        (await _friends.AskAsync(_mark, "MarkF", Cancel)).Error.ShouldBe(FriendErrors.Self);
        (await _friends.AskAsync(_mark, "nobody-here", Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer);
        (await _friends.AskAsync(_mark, "greedy", Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer, "a bot's name is nobody's");
        (await _friends.AskAsync(_mark, "", Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer);
    }

    [Fact]
    public async Task Accepting_a_request_that_was_never_made_is_refused()
    {
        (await _friends.AcceptAsync(_bastien, _mark, Cancel)).Error.ShouldBe(FriendErrors.NoSuchRequest);
    }

    [Fact]
    public async Task Declining_withdrawing_and_removing_leave_neither_side_with_a_link()
    {
        await _friends.AskAsync(_mark, "bastien", Cancel);
        (await _friends.UnlinkAsync(_bastien, _mark, Cancel)).ShouldBeTrue("declined");
        (await _friends.ListAsync(_mark, Cancel)).ShouldBe(FriendList.Empty);
        (await _friends.ListAsync(_bastien, Cancel)).ShouldBe(FriendList.Empty);

        await _friends.AskAsync(_mark, "bastien", Cancel);
        (await _friends.UnlinkAsync(_mark, _bastien, Cancel)).ShouldBeTrue("withdrawn");
        (await _friends.ListAsync(_bastien, Cancel)).Incoming.ShouldBeEmpty();

        await _friends.AskAsync(_mark, "bastien", Cancel);
        await _friends.AcceptAsync(_bastien, _mark, Cancel);
        (await _friends.UnlinkAsync(_mark, _bastien, Cancel)).ShouldBeTrue("removed");
        (await _friends.AreFriendsAsync(_bastien, _mark, Cancel)).ShouldBeFalse();
        (await _friends.UnlinkAsync(_mark, _bastien, Cancel)).ShouldBeFalse("nothing left to remove");
    }

    [Fact]
    public async Task A_declined_player_may_ask_again()
    {
        await _friends.AskAsync(_mark, "bastien", Cancel);
        await _friends.UnlinkAsync(_bastien, _mark, Cancel);

        (await _friends.AskAsync(_mark, "bastien", Cancel)).IsSuccess.ShouldBeTrue();
    }

    [Fact]
    public async Task A_hundred_and_first_link_is_refused_on_either_side()
    {
        for (var index = 0; index < Friends.MostLinks; index++)
        {
            Register($"player-{index}");
            (await _friends.AskAsync(_mark, $"player-{index}", Cancel)).IsSuccess.ShouldBeTrue();
        }

        (await _friends.AskAsync(_mark, "bastien", Cancel)).Error.ShouldBe(FriendErrors.TooMany, "the asker is full");
        (await _friends.AskAsync(_bastien, "player-7", Cancel)).IsSuccess.ShouldBeTrue("the asked has room: one incoming");
    }

    [Fact]
    public async Task An_account_with_a_hundred_friends_can_still_ask_but_a_hundred_and_first_friendship_is_refused_on_either_side()
    {
        for (var index = 0; index < Friends.MostLinks; index++)
        {
            var friend = Register($"friend-{index}");
            (await _friends.AskAsync(_mark, $"friend-{index}", Cancel)).IsSuccess.ShouldBeTrue();
            (await _friends.AcceptAsync(friend, _mark, Cancel)).IsSuccess.ShouldBeTrue();
        }

        (await _friends.AskAsync(_mark, "bastien", Cancel)).IsSuccess.ShouldBeTrue("a request is not a friendship: the pending limit is its own");
        (await _friends.AcceptAsync(_bastien, _mark, Cancel)).Error.ShouldBe(FriendErrors.TooMany, "Mark has no room for a friend, so Bastien cannot accept");
        (await _friends.AskAsync(_bastien, "markf", Cancel)).Error.ShouldBe(FriendErrors.TooMany, "nor accept by asking back");
        (await _friends.AreFriendsAsync(_mark, _bastien, Cancel)).ShouldBeFalse();
        (await _friends.ListAsync(_bastien, Cancel)).Incoming.ShouldHaveSingleItem("the request stays, for when Mark has room");
    }

    [Fact]
    public async Task Asking_for_or_accepting_an_account_that_is_gone_is_refused()
    {
        await _friends.AskAsync(_bastien, "markf", Cancel);
        _accounts.Accounts.Remove(_bastien);

        (await _friends.AcceptAsync(_mark, _bastien, Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer);
        (await _friends.AskAsync(_mark, "bastien", Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer, "the name is still held, the account is not");
        (await _friends.AreFriendsAsync(_mark, _bastien, Cancel)).ShouldBeFalse();
    }

    [Fact]
    public async Task A_request_from_an_account_that_is_gone_writes_nothing_back()
    {
        await _friends.AskAsync(_bastien, "markf", Cancel);
        _accounts.Accounts.Remove(_mark);

        (await _friends.AskAsync(_mark, "bastien", Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer, "asking back is accepting, and Mark is gone");
        (await _friends.AcceptAsync(_mark, _bastien, Cancel)).Error.ShouldBe(FriendErrors.NoSuchPlayer);

        (await _friends.ListAsync(_bastien, Cancel)).Friends.ShouldBeEmpty();
        await _friends.ForgetAsync(_mark, Cancel);
        (await _friends.ListAsync(_mark, Cancel)).ShouldBe(FriendList.Empty, "nothing was written for the deleted account");
        (await _friends.ListAsync(_bastien, Cancel)).ShouldBe(FriendList.Empty);
    }

    [Fact]
    public async Task A_list_written_on_one_side_only_is_put_right_by_the_next_change_between_the_two()
    {
        await _friends.AskAsync(_mark, "bastien", Cancel);
        await _friends.AcceptAsync(_bastien, _mark, Cancel);
        await _store.SaveAsync(_bastien, FriendList.Empty, Cancel);

        (await _friends.AskAsync(_bastien, "markf", Cancel)).Error.ShouldBe(FriendErrors.AlreadyFriends);

        (await _friends.AreFriendsAsync(_bastien, _mark, Cancel)).ShouldBeTrue();
    }

    [Fact]
    public async Task A_forgotten_account_is_on_nobody_s_list_and_has_none()
    {
        var third = Register("third");
        await _friends.AskAsync(_mark, "bastien", Cancel);
        await _friends.AcceptAsync(_bastien, _mark, Cancel);
        await _friends.AskAsync(_mark, "third", Cancel);
        await _friends.AskAsync(_bastien, "third", Cancel);

        await _friends.ForgetAsync(_mark, Cancel);

        (await _friends.ListAsync(_mark, Cancel)).ShouldBe(FriendList.Empty);
        (await _friends.ListAsync(_bastien, Cancel)).Friends.ShouldBeEmpty();
        (await _friends.ListAsync(third, Cancel)).Incoming.Select(link => link.Other).ShouldBe([_bastien]);
    }

    /// <summary>
    /// Taking a gone account off a friend's list is written over the version read (#1286): the API accepting a request
    /// for that friend between the read and the write is not lost, and the gone account's link still goes.
    /// </summary>
    [Fact]
    public async Task A_gone_accounts_link_is_taken_off_a_list_the_api_writes_meanwhile_without_losing_that_write()
    {
        var third = AccountId.New();
        _store.BeforeConditionalSave = async () =>
        {
            _store.BeforeConditionalSave = null;
            var theirs = await _store.ListAsync(_bastien, Cancel);
            await _store.SaveAsync(_bastien, theirs with { Friends = [.. theirs.Friends, new FriendLink(third, FixedTimeProvider.Default)] }, Cancel);
        };
        await _friends.AskAsync(_mark, "bastien", Cancel);
        await _friends.AcceptAsync(_bastien, _mark, Cancel);

        await _friends.ForgetAsync(_mark, Cancel);

        (await _friends.ListAsync(_bastien, Cancel)).Friends.Select(link => link.Other).ShouldBe([third]);
        (await _friends.ListAsync(_mark, Cancel)).ShouldBe(FriendList.Empty);
    }

    /// <summary>
    /// The hourly pass takes a gone account off a list between the API's read of that list and its write (#1344): the
    /// API's write is over the version read, so it decides again on the list as it now is and does not bring the
    /// gone account's link back.
    /// </summary>
    [Fact]
    public async Task A_friend_write_from_a_list_read_before_the_sweep_does_not_bring_a_gone_accounts_link_back()
    {
        var gone = Register("gone");
        await _friends.AskAsync(gone, "bastien", Cancel);
        await _friends.AcceptAsync(_bastien, gone, Cancel);
        _accounts.Accounts.Remove(gone);
        _store.BeforeWritingTo = (_bastien, () => SweepAsync(_bastien, gone));

        var asked = await _friends.AskAsync(_mark, "bastien", Cancel);

        asked.IsSuccess.ShouldBeTrue();
        var theirs = await _friends.ListAsync(_bastien, Cancel);
        theirs.Links(gone).ShouldBeFalse();
        theirs.Incoming.Select(link => link.Other).ShouldBe([_mark]);
    }

    /// <summary>The asker's own list is as open to the hourly pass as the other's (#1344): its write is over the version read too.</summary>
    [Fact]
    public async Task The_askers_write_from_a_list_read_before_the_sweep_does_not_bring_a_gone_accounts_link_back()
    {
        var gone = Register("gone");
        await _friends.AskAsync(gone, "MarkF", Cancel);
        await _friends.AcceptAsync(_mark, gone, Cancel);
        _accounts.Accounts.Remove(gone);
        _store.BeforeWritingTo = (_mark, () => SweepAsync(_mark, gone));

        await _friends.AskAsync(_mark, "bastien", Cancel);

        var mine = await _friends.ListAsync(_mark, Cancel);
        mine.Links(gone).ShouldBeFalse();
        mine.Outgoing.Select(link => link.Other).ShouldBe([_bastien]);
    }

    /// <summary>
    /// The asker's list written, then the other account deleted and its list forgotten before the other write lands
    /// (#1344): the refusal that follows takes the link off the asker's list, since no sweep lists a list that is gone.
    /// </summary>
    [Fact]
    public async Task An_ask_refused_after_its_first_write_because_the_other_went_leaves_no_link_to_it()
    {
        await _store.SaveAsync(_bastien, new FriendList([], [], [new FriendLink(AccountId.New(), FixedTimeProvider.Default)]), Cancel);
        _store.BeforeWritingTo = (_bastien, () => DeleteAsync(_bastien));

        var asked = await _friends.AskAsync(_mark, "bastien", Cancel);

        asked.Error.ShouldBe(FriendErrors.NoSuchPlayer);
        (await _friends.ListAsync(_mark, Cancel)).Links(_bastien).ShouldBeFalse();
    }

    /// <summary>Asking back whose second write lost to another writer is still a friendship made, not one already there.</summary>
    [Fact]
    public async Task Asking_back_whose_second_write_loses_once_still_answers_accepted()
    {
        await _friends.AskAsync(_bastien, "MarkF", Cancel);
        _store.BeforeWritingTo = (_bastien, () => TouchAsync(_bastien));

        var asked = await _friends.AskAsync(_mark, "bastien", Cancel);

        asked.IsSuccess.ShouldBeTrue();
        asked.Value.ShouldBe(new FriendAsked(_bastien, Accepted: true));
        (await _friends.AreFriendsAsync(_bastien, _mark, Cancel)).ShouldBeTrue();
    }

    /// <summary>The friend an accept wrote on its first try is not counted against the limit on the next one.</summary>
    [Fact]
    public async Task Accepting_a_last_friend_whose_second_write_loses_once_still_makes_friends_of_both()
    {
        await _store.SaveAsync(_mark, new FriendList([.. Enumerable.Range(0, Friends.MostLinks - 1).Select(_ => new FriendLink(AccountId.New(), FixedTimeProvider.Default))], [], []), Cancel);
        await _friends.AskAsync(_bastien, "MarkF", Cancel);
        _store.BeforeWritingTo = (_bastien, () => TouchAsync(_bastien));

        var accepted = await _friends.AcceptAsync(_mark, _bastien, Cancel);

        accepted.IsSuccess.ShouldBeTrue();
        (await _friends.AreFriendsAsync(_bastien, _mark, Cancel)).ShouldBeTrue();
    }

    /// <summary>
    /// The other account deleted while the ask writes, and its list forgotten by the hourly pass after both writes
    /// landed (#1344): the ask reads the accounts again after its writes and takes the link off the asker's list.
    /// </summary>
    [Fact]
    public async Task An_ask_whose_other_account_goes_during_its_writes_leaves_no_link_to_it()
    {
        _store.BeforeWritingTo = (_mark, () => RemoveAccountAsync(_bastien));

        var asked = await _friends.AskAsync(_mark, "bastien", Cancel);
        await _store.ForgetAsync(_bastien, Cancel);

        asked.Error.ShouldBe(FriendErrors.NoSuchPlayer);
        (await _friends.ListAsync(_mark, Cancel)).Links(_bastien).ShouldBeFalse();
    }

    /// <summary>The same for an accept: the asker deleted while it writes leaves no friend on the accepter's list.</summary>
    [Fact]
    public async Task An_accept_whose_other_account_goes_during_its_writes_leaves_no_link_to_it()
    {
        await _friends.AskAsync(_bastien, "MarkF", Cancel);
        _store.BeforeWritingTo = (_mark, () => RemoveAccountAsync(_bastien));

        var accepted = await _friends.AcceptAsync(_mark, _bastien, Cancel);
        await _store.ForgetAsync(_bastien, Cancel);

        accepted.Error.ShouldBe(FriendErrors.NoSuchPlayer);
        (await _friends.ListAsync(_mark, Cancel)).Links(_bastien).ShouldBeFalse();
    }

    /// <summary>The request an ask wrote on its first try is not counted against the pending limit on the next one.</summary>
    [Fact]
    public async Task Asking_with_one_pending_request_short_of_the_limit_whose_second_write_loses_once_still_asks()
    {
        await _store.SaveAsync(_mark, new FriendList([], [], [.. Enumerable.Range(0, Friends.MostLinks - 1).Select(_ => new FriendLink(AccountId.New(), FixedTimeProvider.Default))]), Cancel);
        _store.BeforeWritingTo = (_bastien, () => TouchAsync(_bastien));

        var asked = await _friends.AskAsync(_mark, "bastien", Cancel);

        asked.IsSuccess.ShouldBeTrue();
        asked.Value.ShouldBe(new FriendAsked(_bastien, Accepted: false));
        (await _friends.ListAsync(_bastien, Cancel)).Incoming.Select(link => link.Other).ShouldBe([_mark]);
    }

    /// <summary>A decline written from a list read before the hourly pass does not bring a gone account's link back (#1344).</summary>
    [Fact]
    public async Task A_decline_from_a_list_read_before_the_sweep_does_not_bring_a_gone_accounts_link_back()
    {
        var gone = Register("gone");
        await _friends.AskAsync(gone, "bastien", Cancel);
        await _friends.AskAsync(_mark, "bastien", Cancel);
        _accounts.Accounts.Remove(gone);
        _store.BeforeWritingTo = (_bastien, () => SweepAsync(_bastien, gone));

        var declined = await _friends.UnlinkAsync(_bastien, _mark, Cancel);

        declined.ShouldBeTrue();
        (await _friends.ListAsync(_bastien, Cancel)).ShouldBe(FriendList.Empty);
    }

    private Task RemoveAccountAsync(AccountId account)
    {
        _accounts.Accounts.Remove(account);
        return Task.CompletedTask;
    }

    // The hourly pass, from its own process: the gone account taken off that list, and its own list forgotten.
    private async Task SweepAsync(AccountId list, AccountId gone)
    {
        var held = await _store.ListAsync(list, Cancel);
        await _store.SaveAsync(list, held.Without(gone), Cancel);
        await _store.ForgetAsync(gone, Cancel);
    }

    // The account deleted from another tab and its list forgotten by the hourly pass.
    private async Task DeleteAsync(AccountId account)
    {
        _accounts.Accounts.Remove(account);
        await _store.ForgetAsync(account, Cancel);
    }

    // Another writer's write to that list, which changes its version and nothing else.
    private async Task TouchAsync(AccountId account) => await _store.SaveAsync(account, await _store.ListAsync(account, Cancel), Cancel);

    private sealed class InMemoryFriends : IFriendStore
    {
        private readonly Dictionary<AccountId, FriendList> _held = [];
        private readonly Dictionary<AccountId, int> _versions = [];

        /// <summary>What another writer does between a read and the conditional write after it, once.</summary>
        public Func<Task>? BeforeConditionalSave { get; set; }

        public Task<FriendList> ListAsync(AccountId account, CancellationToken cancellationToken = default) =>
            Task.FromResult(_held.GetValueOrDefault(account, FriendList.Empty));

        /// <summary>What another process writes just before the next write to that account's list, once.</summary>
        public (AccountId Account, Func<Task> Then)? BeforeWritingTo { get; set; }

        public async Task SaveAsync(AccountId account, FriendList list, CancellationToken cancellationToken = default)
        {
            await MeanwhileAsync(account);
            Write(account, list);
        }

        private async Task MeanwhileAsync(AccountId account)
        {
            if (BeforeWritingTo is { } meanwhile && meanwhile.Account == account)
            {
                BeforeWritingTo = null;
                await meanwhile.Then();
            }
        }

        private void Write(AccountId account, FriendList list)
        {
            _held[account] = list;
            _versions[account] = _versions.GetValueOrDefault(account) + 1;
        }

        public Task<FriendListRead> ReadAsync(AccountId account, CancellationToken cancellationToken = default) =>
            Task.FromResult(new FriendListRead(_held.GetValueOrDefault(account, FriendList.Empty), _held.ContainsKey(account) ? $"{_versions[account]}" : null));

        public async Task<bool> SaveIfUnchangedAsync(AccountId account, FriendList list, string? version, CancellationToken cancellationToken = default)
        {
            if (BeforeConditionalSave is { } other)
            {
                await other();
            }

            await MeanwhileAsync(account);
            if ((_held.ContainsKey(account) ? $"{_versions[account]}" : null) != version)
            {
                return false;
            }

            Write(account, list);
            return true;
        }

        public Task<IReadOnlyList<AccountId>> ListAccountsAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<AccountId>>([.. _held.Keys]);

        public Task ForgetAsync(AccountId account, CancellationToken cancellationToken = default)
        {
            _held.Remove(account);
            return Task.CompletedTask;
        }
    }
}
