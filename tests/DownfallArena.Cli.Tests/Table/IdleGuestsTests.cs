using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Friends;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Cli.Table;
using DownfallArena.Infrastructure.Accounts;
using DownfallArena.SharedKernel.Identifiers;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>The hourly job's removal of the guests no browser can reach any more (ADR 0207).</summary>
public sealed class IdleGuestsTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), $"idle-guests-{Guid.CreateVersion7():N}");
    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 11, 24, 20, 0, 0, TimeSpan.Zero));
    private readonly FileAccountStore _accounts;
    private readonly FileActivityStore _activity;
    private readonly FilePreferenceStore _preferences;

    public IdleGuestsTests()
    {
        _accounts = new FileAccountStore(_root);
        _activity = new FileActivityStore(_root);
        _preferences = new FilePreferenceStore(_root);
    }

    public void Dispose()
    {
        if (Directory.Exists(_root))
        {
            Directory.Delete(_root, recursive: true);
        }
    }

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private IdleGuests Guests() => new(_accounts, _activity, _preferences, _clock);

    /// <summary>The devices, bells and friends kept beside the accounts, which the pass sweeps for an account that is gone.</summary>
    private (AccountDevices Devices, AccountNoticeLog Bell, Friends Friends) Kept() =>
        (new AccountDevices(new FileDeviceStore(_root), _clock), new AccountNoticeLog(new FileNoticeStore(_root), _clock), new Friends(new FileFriendStore(_root), _accounts, _clock));

    private async Task<Account> GuestAsync() => (await new AccountRegistry(_accounts, _clock).MakeGuestAsync(Cancel)).Value;

    [Fact]
    public async Task A_guest_unused_for_its_sessions_lifetime_and_a_day_goes_with_its_name_tutorials_and_activity()
    {
        var guest = await GuestAsync();
        await _preferences.SaveTutorialsAsync(guest.Id, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);
        await new AccountActivityLog(_activity, _clock).SignedInAsync(guest.Id, Cancel);
        _clock.Advance(IdleGuests.KeptFor);

        var removed = await Guests().RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(1);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldBeNull();
        (await _accounts.FindBySubjectAsync(guest.Identities.All[0], Cancel)).ShouldBeNull();
        (await _accounts.FindUsernameAsync(guest.Username, Cancel)).ShouldBeNull();
        (await _activity.FindAsync(guest.Id, Cancel)).ShouldBeNull();
        (await _preferences.GetTutorialsAsync(guest.Id, Cancel)).ShouldBe(TutorialProgress.None);
    }

    [Fact]
    public async Task A_pass_that_could_not_forget_a_removed_guests_settings_leaves_them_for_the_next_pass_to_forget()
    {
        var guest = await GuestAsync();
        await _preferences.SaveTutorialsAsync(guest.Id, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);
        _clock.Advance(IdleGuests.KeptFor);
        var failing = Substitute.For<IPreferenceStore>();
        failing.ForgetAsync(guest.Id, Arg.Any<CancellationToken>()).Returns<Task>(_ => throw new IOException("out of service (a test)"));
        failing.ListAccountsAsync(Arg.Any<CancellationToken>()).Returns(Task.FromResult<IReadOnlyList<AccountId>>([]));
        var said = new List<string>();

        var first = await new IdleGuests(_accounts, _activity, failing, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());
        var left = await _preferences.GetTutorialsAsync(guest.Id, Cancel);
        var second = await new IdleGuests(_accounts, _activity, _preferences, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());

        (first, second).ShouldBe((1, 0), string.Join(" | ", said));
        left.Done.ShouldNotBeEmpty();
        said.ShouldHaveSingleItem().ShouldContain($"Account {guest.Id}: a removed guest's settings");
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldBeNull();
        (await _preferences.GetTutorialsAsync(guest.Id, Cancel)).Done.ShouldBeEmpty();
    }

    [Fact]
    public async Task Accounts_that_cannot_be_listed_remove_no_guest_and_say_so_rather_than_stop_the_pass()
    {
        var failing = Substitute.For<Application.Accounts.Ports.IAccountStore>();
        failing.ListIdsAsync(Arg.Any<CancellationToken>()).Returns<Task<IReadOnlyList<AccountId>>>(_ => throw new IOException("out of service (a test)"));
        var said = new List<string>();

        var removed = await new IdleGuests(failing, _activity, _preferences, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(0);
        said.ShouldHaveSingleItem().ShouldStartWith("  Guests: the accounts could not be listed");
    }

    [Fact]
    public async Task A_guest_used_since_is_kept_its_lifetime_from_that_use()
    {
        var guest = await GuestAsync();
        _clock.Advance(TimeSpan.FromDays(20));
        await new AccountActivityLog(_activity, _clock).SeenAsync(guest.Id, Cancel);
        _clock.Advance(TimeSpan.FromDays(20));

        var removed = await Guests().RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(0);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task A_player_unused_as_long_is_not_a_guest_and_is_kept()
    {
        var mark = (await new AccountRegistry(_accounts, _clock).RegisterAsync(new ExternalIdentity(ExternalIdentity.Google, "1098"), "MarkF", Cancel)).Value;
        _clock.Advance(IdleGuests.KeptFor * 3);

        (await Guests().RemoveAsync(_clock.GetUtcNow())).ShouldBe(0);
        (await _accounts.FindAsync(mark.Id, Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task A_guest_upgraded_by_the_api_while_the_pass_removes_it_keeps_its_account()
    {
        var guest = await GuestAsync();
        _clock.Advance(IdleGuests.KeptFor);
        var google = new ExternalIdentity(ExternalIdentity.Google, "109876543210987654321");
        var upgrading = new UpgradingStore(_accounts, async () =>
        {
            await _accounts.TryBindSubjectAsync(google, guest.Id, Cancel);
            await _accounts.SaveAsync(guest with { Identities = AccountIdentities.Of(google), Username = Username.Create("MarkF").Value }, Cancel);
        });

        var removed = await new IdleGuests(upgrading, _activity, _preferences, _clock).RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(0);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldNotBeNull().IsGuest.ShouldBeFalse();
        (await _accounts.FindBySubjectAsync(google, Cancel)).ShouldBe(guest.Id);
    }

    [Fact]
    public async Task A_guest_upgraded_between_the_passs_last_read_and_its_removal_keeps_its_tutorials_and_activity()
    {
        var guest = await GuestAsync();
        await _preferences.SaveTutorialsAsync(guest.Id, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);
        await new AccountActivityLog(_activity, _clock).SignedInAsync(guest.Id, Cancel);
        _clock.Advance(IdleGuests.KeptFor);
        var google = new ExternalIdentity(ExternalIdentity.Google, "109876543210987654321");
        var upgrading = new UpgradingStore(_accounts, async () =>
        {
            await _accounts.TryBindSubjectAsync(google, guest.Id, Cancel);
            await _accounts.SaveAsync(guest with { Identities = AccountIdentities.Of(google), Username = Username.Create("MarkF").Value }, Cancel);
        }, afterReRead: true);

        var removed = await new IdleGuests(upgrading, _activity, _preferences, _clock).RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(0);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldNotBeNull().IsGuest.ShouldBeFalse();
        (await _preferences.GetTutorialsAsync(guest.Id, Cancel)).Done.ShouldBe(["sc-repo-tutorial-your-first-combat"]);
        (await _activity.FindAsync(guest.Id, Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task What_a_removed_guest_left_behind_is_forgotten_by_the_next_pass_and_a_players_is_kept()
    {
        var gone = AccountId.New();
        await _preferences.SaveTutorialsAsync(gone, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);
        await _activity.SaveAsync(new AccountActivity(gone, _clock.GetUtcNow(), null), Cancel);
        var mark = (await new AccountRegistry(_accounts, _clock).RegisterAsync(new ExternalIdentity(ExternalIdentity.Google, "1098"), "MarkF", Cancel)).Value;
        await _preferences.SaveTutorialsAsync(mark.Id, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);

        await Guests().RemoveAsync(_clock.GetUtcNow());

        (await _preferences.GetTutorialsAsync(gone, Cancel)).Done.ShouldBeEmpty();
        (await _activity.FindAsync(gone, Cancel)).ShouldBeNull();
        (await _preferences.GetTutorialsAsync(mark.Id, Cancel)).Done.ShouldBe(["sc-repo-tutorial-your-first-combat"]);
    }

    [Fact]
    public async Task An_account_made_after_the_pass_listed_the_accounts_keeps_its_tutorials_and_activity()
    {
        var made = await GuestAsync();
        await _preferences.SaveTutorialsAsync(made.Id, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);
        await new AccountActivityLog(_activity, _clock).SignedInAsync(made.Id, Cancel);
        var listedBefore = new ListedBeforeStore(_accounts, made.Id);

        await new IdleGuests(listedBefore, _activity, _preferences, _clock).RemoveAsync(_clock.GetUtcNow());

        (await _preferences.GetTutorialsAsync(made.Id, Cancel)).Done.ShouldBe(["sc-repo-tutorial-your-first-combat"]);
        (await _activity.FindAsync(made.Id, Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task An_account_document_that_cannot_be_read_is_named_and_the_idle_guests_still_go()
    {
        var guest = await GuestAsync();
        var broken = AccountId.New();
        var document = Path.Combine(_root, "accounts", $"{broken.Value}.json");
        await File.WriteAllTextAsync(document, "{ not an account", Cancel);
        await _preferences.SaveTutorialsAsync(broken, TutorialProgress.None.WithDone("sc-repo-tutorial-your-first-combat"), Cancel);
        await _activity.SaveAsync(new AccountActivity(broken, _clock.GetUtcNow(), null), Cancel);
        var gone = AccountId.New();
        await _activity.SaveAsync(new AccountActivity(gone, _clock.GetUtcNow(), null), Cancel);
        _clock.Advance(IdleGuests.KeptFor);
        var said = new List<string>();

        var removed = await new IdleGuests(_accounts, _activity, _preferences, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(1);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldBeNull();
        said.ShouldHaveSingleItem().ShouldStartWith($"  Account {broken}: its document could not be read");
        // The account is not gone, only unreadable: what is kept for it stays, and what a removed one left still goes.
        File.Exists(document).ShouldBeTrue();
        (await _preferences.GetTutorialsAsync(broken, Cancel)).Done.ShouldBe(["sc-repo-tutorial-your-first-combat"]);
        (await _activity.FindAsync(broken, Cancel)).ShouldNotBeNull();
        (await _activity.FindAsync(gone, Cancel)).ShouldBeNull();
    }

    /// <summary>
    /// A player's own deletion that stopped after the account went leaves its devices, its bell and its friends: the
    /// pass forgets them, and the link a friend holds to it. An account still there, or unreadable, keeps its own (#1286).
    /// </summary>
    [Fact]
    public async Task The_devices_bell_and_friends_a_deleted_account_left_behind_are_forgotten_and_the_others_kept()
    {
        var registry = new AccountRegistry(_accounts, _clock);
        var gone = (await registry.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, "mark"), "MarkF", Cancel)).Value;
        var friend = (await registry.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, "julie"), "Julie", Cancel)).Value;
        var broken = AccountId.New();
        await File.WriteAllTextAsync(Path.Combine(_root, "accounts", $"{broken.Value}.json"), "{ not an account", Cancel);
        var (devices, bell, friends) = Kept();
        foreach (var id in new[] { gone.Id, friend.Id, broken })
        {
            await devices.AddAsync(id, new PushDevice($"https://fcm.googleapis.com/fcm/send/{id.Value}", "key", "auth", _clock.GetUtcNow()), Cancel);
            await bell.AddAsync(id, new Notice(NoticeKind.MatchOver, "Victory", "You won.", "/lobby", $"match:{id.Value}"), Cancel);
        }

        (await friends.AskAsync(gone.Id, friend.Username.Value, Cancel)).IsSuccess.ShouldBeTrue();
        await _accounts.DeleteAsync(gone.Id, Cancel);
        var said = new List<string>();
        var pass = new IdleGuests(_accounts, _activity, _preferences, _clock) { Said = said.Add, Devices = devices, Notices = bell, Friends = friends };

        await pass.RemoveAsync(_clock.GetUtcNow());

        (await devices.ListAsync(gone.Id, Cancel)).ShouldBeEmpty();
        (await bell.ListAsync(gone.Id, Cancel)).ShouldBeEmpty();
        (await friends.ListAsync(gone.Id, Cancel)).ShouldBe(FriendList.Empty);
        (await friends.ListAsync(friend.Id, Cancel)).Incoming.ShouldBeEmpty();
        foreach (var kept in new[] { friend.Id, broken })
        {
            (await devices.ListAsync(kept, Cancel)).ShouldNotBeEmpty();
            (await bell.ListAsync(kept, Cancel)).ShouldNotBeEmpty();
        }
    }

    /// <summary>
    /// An account made after the pass listed the accounts is read again before anything of its is forgotten: its first
    /// device, notice and friend request stay (#1286, as #1253 for the settings).
    /// </summary>
    [Fact]
    public async Task An_account_made_after_the_listing_keeps_its_devices_bell_and_friends()
    {
        var registry = new AccountRegistry(_accounts, _clock);
        var made = (await registry.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, "mark"), "MarkF", Cancel)).Value;
        var friend = (await registry.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, "julie"), "Julie", Cancel)).Value;
        var (devices, bell, friends) = Kept();
        await devices.AddAsync(made.Id, new PushDevice("https://fcm.googleapis.com/fcm/send/new-phone", "key", "auth", _clock.GetUtcNow()), Cancel);
        await bell.AddAsync(made.Id, new Notice(NoticeKind.MatchOver, "Victory", "You won.", "/lobby", "match:new"), Cancel);
        (await friends.AskAsync(made.Id, friend.Username.Value, Cancel)).IsSuccess.ShouldBeTrue();
        var pass = new IdleGuests(new ListedBeforeStore(_accounts, made.Id), _activity, _preferences, _clock) { Devices = devices, Notices = bell, Friends = friends };

        await pass.RemoveAsync(_clock.GetUtcNow());

        (await devices.ListAsync(made.Id, Cancel)).ShouldNotBeEmpty();
        (await bell.ListAsync(made.Id, Cancel)).ShouldNotBeEmpty();
        (await friends.ListAsync(made.Id, Cancel)).Outgoing.ShouldNotBeEmpty();
        (await friends.ListAsync(friend.Id, Cancel)).Incoming.ShouldNotBeEmpty();
    }

    /// <summary>One store that cannot be listed costs its own sweep alone, said once; the other two still go (#1286).</summary>
    [Fact]
    public async Task Devices_that_cannot_be_listed_still_let_the_bell_and_friends_of_a_deleted_account_go_and_say_so()
    {
        var registry = new AccountRegistry(_accounts, _clock);
        var gone = (await registry.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, "mark"), "MarkF", Cancel)).Value;
        var friend = (await registry.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, "julie"), "Julie", Cancel)).Value;
        var (_, bell, friends) = Kept();
        var failing = Substitute.For<IDeviceStore>();
        failing.ListAccountsAsync(Arg.Any<CancellationToken>()).Returns<Task<IReadOnlyList<AccountId>>>(_ => throw new IOException("out of service (a test)"));
        await bell.AddAsync(gone.Id, new Notice(NoticeKind.MatchOver, "Victory", "You won.", "/lobby", "match:gone"), Cancel);
        (await friends.AskAsync(gone.Id, friend.Username.Value, Cancel)).IsSuccess.ShouldBeTrue();
        await _accounts.DeleteAsync(gone.Id, Cancel);
        var said = new List<string>();
        var pass = new IdleGuests(_accounts, _activity, _preferences, _clock) { Said = said.Add, Devices = new AccountDevices(failing, _clock), Notices = bell, Friends = friends };

        await pass.RemoveAsync(_clock.GetUtcNow());

        said.ShouldHaveSingleItem().ShouldStartWith("  Guests: the devices could not be listed");
        (await bell.ListAsync(gone.Id, Cancel)).ShouldBeEmpty();
        (await friends.ListAsync(friend.Id, Cancel)).Incoming.ShouldBeEmpty();
    }

    [Fact]
    public async Task A_store_that_stops_answering_after_the_listing_is_said_once_and_nothing_is_removed_or_forgotten()
    {
        var first = await GuestAsync();
        var second = await GuestAsync();
        var gone = AccountId.New();
        await _activity.SaveAsync(new AccountActivity(gone, _clock.GetUtcNow(), null), Cancel);
        _clock.Advance(IdleGuests.KeptFor);
        var failing = Substitute.For<Application.Accounts.Ports.IAccountStore>();
        failing.ListIdsAsync(Arg.Any<CancellationToken>()).Returns([first.Id, second.Id]);
        failing.FindAsync(Arg.Any<AccountId>(), Arg.Any<CancellationToken>()).Returns<Task<Account?>>(_ => throw new IOException("out of service (a test)"));
        var said = new List<string>();

        var removed = await new IdleGuests(failing, _activity, _preferences, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(0);
        said.ShouldHaveSingleItem().ShouldStartWith("  Guests: the accounts could not be read, so none was removed");
        (await _accounts.FindAsync(first.Id, Cancel)).ShouldNotBeNull();
        (await _activity.FindAsync(gone, Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task One_account_the_store_refuses_to_read_is_named_and_the_idle_guests_still_go()
    {
        var guest = await GuestAsync();
        var kept = await GuestAsync();
        _clock.Advance(IdleGuests.KeptFor);
        var refusing = new ListedBeforeStore(_accounts, AccountId.New(), refused: kept.Id);
        var said = new List<string>();

        var removed = await new IdleGuests(refusing, _activity, _preferences, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(1);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldBeNull();
        (await _accounts.FindAsync(kept.Id, Cancel)).ShouldNotBeNull();
        said.ShouldHaveSingleItem().ShouldStartWith($"  Account {kept.Id}: the store refused to read it, so it is left as it is: ");
    }

    [Fact]
    public async Task Settings_that_cannot_be_listed_still_let_the_idle_guests_go_and_say_so()
    {
        var guest = await GuestAsync();
        _clock.Advance(IdleGuests.KeptFor);
        var failing = Substitute.For<IPreferenceStore>();
        failing.ListAccountsAsync(Arg.Any<CancellationToken>()).Returns<Task<IReadOnlyList<AccountId>>>(_ => throw new IOException("out of service (a test)"));
        var said = new List<string>();

        var removed = await new IdleGuests(_accounts, _activity, failing, _clock) { Said = said.Add }.RemoveAsync(_clock.GetUtcNow());

        removed.ShouldBe(1);
        (await _accounts.FindAsync(guest.Id, Cancel)).ShouldBeNull();
        said.ShouldHaveSingleItem().ShouldStartWith("  Guests: the settings could not be listed");
    }

    /// <summary>
    /// The accounts on disk, upgraded by the API the first time the registry reads one to delete it, or, with
    /// <paramref name="afterReRead" />, just after the pass reads the guest again and finds it idle (#1253).
    /// </summary>
    private sealed class UpgradingStore(IAccountStore inner, Func<Task> upgrade, bool afterReRead = false) : IAccountStore
    {
        private Func<Task>? _upgrade = upgrade;

        public async Task<AccountRead?> ReadAsync(AccountId id, CancellationToken cancellationToken = default)
        {
            if (!afterReRead && Interlocked.Exchange(ref _upgrade, null) is { } now)
            {
                await now();
            }

            return await inner.ReadAsync(id, cancellationToken);
        }

        public async Task<Account?> FindAsync(AccountId id, CancellationToken cancellationToken = default)
        {
            var found = await inner.FindAsync(id, cancellationToken);
            if (afterReRead && Interlocked.Exchange(ref _upgrade, null) is { } now)
            {
                await now();
            }

            return found;
        }

        public Task<IReadOnlyList<Account>> ListAsync(CancellationToken cancellationToken = default) => inner.ListAsync(cancellationToken);

        public Task<IReadOnlyList<AccountId>> ListIdsAsync(CancellationToken cancellationToken = default) => inner.ListIdsAsync(cancellationToken);

        public Task SaveAsync(Account account, CancellationToken cancellationToken = default) => inner.SaveAsync(account, cancellationToken);

        public Task<bool> SaveIfUnchangedAsync(Account account, string version, CancellationToken cancellationToken = default) =>
            inner.SaveIfUnchangedAsync(account, version, cancellationToken);

        public Task<bool> DeleteAsync(AccountId id, CancellationToken cancellationToken = default) => inner.DeleteAsync(id, cancellationToken);

        public Task<bool> DeleteIfUnchangedAsync(AccountId id, string version, CancellationToken cancellationToken = default) =>
            inner.DeleteIfUnchangedAsync(id, version, cancellationToken);

        public Task<AccountId?> FindBySubjectAsync(ExternalIdentity identity, CancellationToken cancellationToken = default) => inner.FindBySubjectAsync(identity, cancellationToken);

        public Task<bool> TryBindSubjectAsync(ExternalIdentity identity, AccountId account, CancellationToken cancellationToken = default) => inner.TryBindSubjectAsync(identity, account, cancellationToken);

        public Task<SubjectRead?> ReadSubjectAsync(ExternalIdentity identity, CancellationToken cancellationToken = default) => inner.ReadSubjectAsync(identity, cancellationToken);

        public Task<string?> BindSubjectAsync(ExternalIdentity identity, AccountId account, string? over, CancellationToken cancellationToken = default) =>
            inner.BindSubjectAsync(identity, account, over, cancellationToken);

        public Task<bool> UnbindSubjectIfUnchangedAsync(ExternalIdentity identity, string version, CancellationToken cancellationToken = default) =>
            inner.UnbindSubjectIfUnchangedAsync(identity, version, cancellationToken);

        public Task<bool> UnbindSubjectAsync(ExternalIdentity identity, AccountId account, CancellationToken cancellationToken = default) => inner.UnbindSubjectAsync(identity, account, cancellationToken);

        public Task<UsernameReservation?> FindUsernameAsync(Username username, CancellationToken cancellationToken = default) => inner.FindUsernameAsync(username, cancellationToken);

        public Task<bool> TryReserveUsernameAsync(UsernameReservation reservation, CancellationToken cancellationToken = default) => inner.TryReserveUsernameAsync(reservation, cancellationToken);

        public Task<bool> ReleaseUsernameAsync(UsernameReservation reservation, CancellationToken cancellationToken = default) => inner.ReleaseUsernameAsync(reservation, cancellationToken);

        public Task<byte[]> SessionKeyAsync(CancellationToken cancellationToken = default) => inner.SessionKeyAsync(cancellationToken);
    }

    /// <summary>
    /// The accounts on disk, listed as they were before <paramref name="later" /> was made: an account made since the listing.
    /// With <paramref name="refused" />, the store refuses to read that one account.
    /// </summary>
    private sealed class ListedBeforeStore(IAccountStore inner, AccountId later, AccountId? refused = null) : IAccountStore
    {
        public async Task<IReadOnlyList<Account>> ListAsync(CancellationToken cancellationToken = default) =>
            [.. (await inner.ListAsync(cancellationToken)).Where(account => account.Id != later)];

        public async Task<IReadOnlyList<AccountId>> ListIdsAsync(CancellationToken cancellationToken = default) =>
            [.. (await inner.ListIdsAsync(cancellationToken)).Where(id => id != later)];

        public Task<AccountRead?> ReadAsync(AccountId id, CancellationToken cancellationToken = default) => inner.ReadAsync(id, cancellationToken);

        public Task<Account?> FindAsync(AccountId id, CancellationToken cancellationToken = default) =>
            id == refused ? throw new UnauthorizedAccessException("refused (a test)") : inner.FindAsync(id, cancellationToken);

        public Task SaveAsync(Account account, CancellationToken cancellationToken = default) => inner.SaveAsync(account, cancellationToken);

        public Task<bool> SaveIfUnchangedAsync(Account account, string version, CancellationToken cancellationToken = default) =>
            inner.SaveIfUnchangedAsync(account, version, cancellationToken);

        public Task<bool> DeleteAsync(AccountId id, CancellationToken cancellationToken = default) => inner.DeleteAsync(id, cancellationToken);

        public Task<bool> DeleteIfUnchangedAsync(AccountId id, string version, CancellationToken cancellationToken = default) =>
            inner.DeleteIfUnchangedAsync(id, version, cancellationToken);

        public Task<AccountId?> FindBySubjectAsync(ExternalIdentity identity, CancellationToken cancellationToken = default) => inner.FindBySubjectAsync(identity, cancellationToken);

        public Task<bool> TryBindSubjectAsync(ExternalIdentity identity, AccountId account, CancellationToken cancellationToken = default) => inner.TryBindSubjectAsync(identity, account, cancellationToken);

        public Task<SubjectRead?> ReadSubjectAsync(ExternalIdentity identity, CancellationToken cancellationToken = default) => inner.ReadSubjectAsync(identity, cancellationToken);

        public Task<string?> BindSubjectAsync(ExternalIdentity identity, AccountId account, string? over, CancellationToken cancellationToken = default) =>
            inner.BindSubjectAsync(identity, account, over, cancellationToken);

        public Task<bool> UnbindSubjectIfUnchangedAsync(ExternalIdentity identity, string version, CancellationToken cancellationToken = default) =>
            inner.UnbindSubjectIfUnchangedAsync(identity, version, cancellationToken);

        public Task<bool> UnbindSubjectAsync(ExternalIdentity identity, AccountId account, CancellationToken cancellationToken = default) => inner.UnbindSubjectAsync(identity, account, cancellationToken);

        public Task<UsernameReservation?> FindUsernameAsync(Username username, CancellationToken cancellationToken = default) => inner.FindUsernameAsync(username, cancellationToken);

        public Task<bool> TryReserveUsernameAsync(UsernameReservation reservation, CancellationToken cancellationToken = default) => inner.TryReserveUsernameAsync(reservation, cancellationToken);

        public Task<bool> ReleaseUsernameAsync(UsernameReservation reservation, CancellationToken cancellationToken = default) => inner.ReleaseUsernameAsync(reservation, cancellationToken);

        public Task<byte[]> SessionKeyAsync(CancellationToken cancellationToken = default) => inner.SessionKeyAsync(cancellationToken);
    }
}
