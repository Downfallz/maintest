using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Infrastructure.Tests.Accounts;

/// <summary>What every account store promises the registry, played against each adapter.</summary>
public abstract class AccountStoreContract
{
    private static readonly ExternalIdentity Mark = new(ExternalIdentity.Google, "109876543210987654321");
    private static readonly DateTimeOffset Now = new(2026, 11, 3, 20, 14, 0, TimeSpan.Zero);

    protected static CancellationToken Cancel => TestContext.Current.CancellationToken;

    protected abstract Task<IAccountStore> StoreAsync();

    /// <summary>Writes <paramref name="text" /> where the store opened last keeps the document at <paramref name="path" />, as a hand or a broken write would.</summary>
    protected abstract Task WriteRawAsync(string path, string text);

    private static Account AnAccount(string name = "MarkF") =>
        new(AccountId.New(), AccountIdentities.Of(Mark), Username.Create(name).Value, Now, Generation: 1);

    [Fact]
    public async Task A_suspension_reads_back_as_it_was_saved_and_a_restore_clears_it()
    {
        var store = await StoreAsync();
        var account = AnAccount();
        var suspension = new AccountSuspension("Spamming invitations to strangers.", "mark", Now);
        await store.SaveAsync(account with { Suspension = suspension }, Cancel);

        var suspended = (await store.FindAsync(account.Id, Cancel)).ShouldNotBeNull();
        await store.SaveAsync(suspended with { Suspension = null }, Cancel);
        var restored = (await store.FindAsync(account.Id, Cancel)).ShouldNotBeNull();

        suspended.Suspension.ShouldBe(suspension);
        restored.Suspension.ShouldBeNull();
    }

    [Fact]
    public async Task An_account_reads_back_as_it_was_saved_and_a_later_save_replaces_it()
    {
        var store = await StoreAsync();
        var account = AnAccount();
        await store.SaveAsync(account, Cancel);
        await store.SaveAsync(account with { Generation = 2 }, Cancel);

        var read = (await store.FindAsync(account.Id, Cancel)).ShouldNotBeNull();

        read.Id.ShouldBe(account.Id);
        read.Identities.All.ShouldBe([Mark]);
        read.Username.Value.ShouldBe("MarkF");
        read.CreatedAt.ShouldBe(Now);
        read.Generation.ShouldBe(2);
    }

    [Fact]
    public async Task A_write_over_the_version_read_replaces_the_account()
    {
        var store = await StoreAsync();
        var account = AnAccount();
        await store.SaveAsync(account, Cancel);
        var read = (await store.ReadAsync(account.Id, Cancel)).ShouldNotBeNull();

        var written = await store.SaveIfUnchangedAsync(read.Account with { Generation = 2 }, read.Version, Cancel);

        written.ShouldBeTrue();
        (await store.FindAsync(account.Id, Cancel)).ShouldNotBeNull().Generation.ShouldBe(2);
    }

    [Fact]
    public async Task A_write_over_a_version_another_write_passed_is_refused_and_writes_nothing()
    {
        var store = await StoreAsync();
        var account = AnAccount();
        await store.SaveAsync(account, Cancel);
        var read = (await store.ReadAsync(account.Id, Cancel)).ShouldNotBeNull();
        await store.SaveAsync(account with { Generation = 5 }, Cancel);

        var written = await store.SaveIfUnchangedAsync(read.Account with { Generation = 2 }, read.Version, Cancel);

        written.ShouldBeFalse();
        (await store.FindAsync(account.Id, Cancel)).ShouldNotBeNull().Generation.ShouldBe(5);
    }

    [Fact]
    public async Task A_write_over_the_version_of_an_account_deleted_since_is_refused_and_writes_nothing()
    {
        var store = await StoreAsync();
        var account = AnAccount();
        await store.SaveAsync(account, Cancel);
        var read = (await store.ReadAsync(account.Id, Cancel)).ShouldNotBeNull();
        await store.DeleteAsync(account.Id, Cancel);

        var written = await store.SaveIfUnchangedAsync(read.Account with { Generation = 2 }, read.Version, Cancel);

        written.ShouldBeFalse();
        (await store.FindAsync(account.Id, Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task A_removal_of_the_version_read_removes_the_account_and_of_a_passed_one_is_refused()
    {
        var store = await StoreAsync();
        var kept = AnAccount("Kept");
        var removed = AnAccount("Removed");
        await store.SaveAsync(kept, Cancel);
        await store.SaveAsync(removed, Cancel);
        var keptRead = (await store.ReadAsync(kept.Id, Cancel)).ShouldNotBeNull();
        var removedRead = (await store.ReadAsync(removed.Id, Cancel)).ShouldNotBeNull();
        await store.SaveAsync(kept with { Generation = 2 }, Cancel);

        var refused = await store.DeleteIfUnchangedAsync(kept.Id, keptRead.Version, Cancel);
        var deleted = await store.DeleteIfUnchangedAsync(removed.Id, removedRead.Version, Cancel);

        refused.ShouldBeFalse();
        deleted.ShouldBeTrue();
        (await store.FindAsync(kept.Id, Cancel)).ShouldNotBeNull();
        (await store.FindAsync(removed.Id, Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task An_identity_whose_binding_is_still_going_reads_back_with_the_account()
    {
        var store = await StoreAsync();
        var discord = new ExternalIdentity(ExternalIdentity.Discord, "80351110224678912");
        var account = AnAccount() with { Unbinding = discord };
        await store.SaveAsync(account, Cancel);

        var read = (await store.ReadAsync(account.Id, Cancel)).ShouldNotBeNull();

        read.Account.Unbinding.ShouldBe(discord);
        read.Account.ShouldBe(account);
    }

    [Fact]
    public async Task An_account_with_several_identities_reads_them_back_in_order()
    {
        var store = await StoreAsync();
        var discord = new ExternalIdentity("discord", "80351110224678912");
        var account = AnAccount() with { Identities = AccountIdentities.Of(Mark).With(discord) };
        await store.SaveAsync(account, Cancel);

        var read = (await store.FindAsync(account.Id, Cancel)).ShouldNotBeNull();

        read.Identities.All.ShouldBe([Mark, discord]);
        read.ShouldBe(account);
    }

    [Fact]
    public async Task Every_account_saved_is_listed_once_and_a_deleted_one_is_not()
    {
        var store = await StoreAsync();
        var mark = AnAccount("MarkF");
        var julie = AnAccount("Julie");
        var gone = AnAccount("Gone");
        foreach (var account in new[] { mark, julie, gone })
        {
            await store.SaveAsync(account, Cancel);
        }

        await store.SaveAsync(mark with { Generation = 3 }, Cancel);
        await store.DeleteAsync(gone.Id, Cancel);
        await store.TryReserveUsernameAsync(new UsernameReservation(mark.Username, mark.Id, Now), Cancel);
        await store.SessionKeyAsync(Cancel);

        var listed = await store.ListAsync(Cancel);

        listed.Select(account => account.Id).ShouldBe([mark.Id, julie.Id], ignoreOrder: true);
        listed.Single(account => account.Id == mark.Id).Generation.ShouldBe(3);
    }

    [Fact]
    public async Task A_store_with_no_account_lists_none()
    {
        var store = await StoreAsync();

        (await store.ListAsync(Cancel)).ShouldBeEmpty();
        (await store.ListIdsAsync(Cancel)).ShouldBeEmpty();
    }

    [Fact]
    public async Task The_ids_listed_are_those_of_the_accounts_kept_and_of_nothing_else_the_store_holds()
    {
        var store = await StoreAsync();
        var mark = AnAccount("MarkF");
        var gone = AnAccount("Gone");
        await store.SaveAsync(mark, Cancel);
        await store.SaveAsync(gone, Cancel);
        await store.DeleteAsync(gone.Id, Cancel);
        await store.TryReserveUsernameAsync(new UsernameReservation(mark.Username, mark.Id, Now), Cancel);
        await store.TryBindSubjectAsync(Mark, mark.Id, Cancel);
        await store.SessionKeyAsync(Cancel);

        (await store.ListIdsAsync(Cancel)).ShouldBe([mark.Id]);
    }

    [Fact]
    public async Task An_account_whose_document_does_not_read_is_still_listed_by_its_id_and_a_stray_document_is_not()
    {
        var store = await StoreAsync();
        var id = AccountId.New();
        await WriteRawAsync($"accounts/{id.Value}.json", "{ not an account");
        await WriteRawAsync("accounts/notes.json", "{}");

        (await store.ListIdsAsync(Cancel)).ShouldBe([id]);
    }

    [Fact]
    public async Task An_account_nobody_saved_is_not_found_and_deleting_it_says_so()
    {
        var store = await StoreAsync();

        (await store.FindAsync(AccountId.New(), Cancel)).ShouldBeNull();
        (await store.DeleteAsync(AccountId.New(), Cancel)).ShouldBeFalse();
    }

    [Fact]
    public async Task A_deleted_account_is_gone()
    {
        var store = await StoreAsync();
        var account = AnAccount();
        await store.SaveAsync(account, Cancel);

        (await store.DeleteAsync(account.Id, Cancel)).ShouldBeTrue();

        (await store.FindAsync(account.Id, Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task A_name_is_reserved_once_and_found_whatever_its_case()
    {
        var store = await StoreAsync();
        var first = new UsernameReservation(Username.Create("MarkF").Value, AccountId.New(), Now);
        var second = new UsernameReservation(Username.Create("markf").Value, AccountId.New(), Now);

        (await store.TryReserveUsernameAsync(first, Cancel)).ShouldBeTrue();
        (await store.TryReserveUsernameAsync(second, Cancel)).ShouldBeFalse();

        var held = (await store.FindUsernameAsync(Username.Create("MARKF").Value, Cancel)).ShouldNotBeNull();
        held.Account.ShouldBe(first.Account);
        held.Username.Value.ShouldBe("MarkF");
        held.ReservedAt.ShouldBe(Now);
    }

    [Fact]
    public async Task Two_reservations_of_one_name_at_once_leave_one_holder()
    {
        var store = await StoreAsync();
        var name = Username.Create("MarkF").Value;
        var attempts = Enumerable.Range(0, 8).Select(_ => new UsernameReservation(name, AccountId.New(), Now)).ToArray();

        var won = await Task.WhenAll(attempts.Select(attempt => Task.Run(() => store.TryReserveUsernameAsync(attempt, Cancel), Cancel)));

        won.Count(result => result).ShouldBe(1);
        (await store.FindUsernameAsync(name, Cancel)).ShouldNotBeNull().Account.ShouldBe(attempts[Array.IndexOf(won, true)].Account);
    }

    [Fact]
    public async Task Registrations_reclaiming_one_abandoned_name_at_once_leave_one_holder()
    {
        var store = await StoreAsync();
        var name = Username.Create("MarkF").Value;
        var abandoned = new UsernameReservation(name, AccountId.New(), Now);
        await store.TryReserveUsernameAsync(abandoned, Cancel);
        var attempts = Enumerable.Range(0, 16).Select(_ => new UsernameReservation(name, AccountId.New(), Now)).ToArray();

        // What the registry does with an abandoned name: free the holder it read, then reserve. A release that
        // read the abandoned holder must not delete a reservation made after it read.
        var won = await Task.WhenAll(attempts.Select(attempt => Task.Run(
            async () =>
            {
                await store.ReleaseUsernameAsync(abandoned, Cancel);
                return await store.TryReserveUsernameAsync(attempt, Cancel);
            },
            Cancel)));

        won.Count(result => result).ShouldBe(1);
        (await store.FindUsernameAsync(name, Cancel)).ShouldNotBeNull().Account.ShouldBe(attempts[Array.IndexOf(won, true)].Account);
    }

    [Fact]
    public async Task A_name_is_released_only_for_the_account_that_holds_it()
    {
        var store = await StoreAsync();
        var held = new UsernameReservation(Username.Create("MarkF").Value, AccountId.New(), Now);
        await store.TryReserveUsernameAsync(held, Cancel);

        (await store.ReleaseUsernameAsync(held with { Account = AccountId.New() }, Cancel)).ShouldBeFalse();
        (await store.FindUsernameAsync(held.Username, Cancel)).ShouldNotBeNull();

        (await store.ReleaseUsernameAsync(held, Cancel)).ShouldBeTrue();
        (await store.FindUsernameAsync(held.Username, Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task A_name_held_again_since_it_was_read_is_not_released_for_the_reservation_read()
    {
        var store = await StoreAsync();
        var read = new UsernameReservation(Username.Create("MarkF").Value, AccountId.New(), Now);
        await store.TryReserveUsernameAsync(read, Cancel);
        await store.ReleaseUsernameAsync(read, Cancel);
        var again = read with { ReservedAt = Now.AddHours(2) };
        await store.TryReserveUsernameAsync(again, Cancel);

        var released = await store.ReleaseUsernameAsync(read, Cancel);

        released.ShouldBeFalse();
        (await store.FindUsernameAsync(read.Username, Cancel)).ShouldBe(again);
    }

    [Fact]
    public async Task A_sign_in_is_bound_once_and_unbound_only_from_its_account()
    {
        var store = await StoreAsync();
        var account = AccountId.New();

        (await store.TryBindSubjectAsync(Mark, account, Cancel)).ShouldBeTrue();
        (await store.TryBindSubjectAsync(Mark, AccountId.New(), Cancel)).ShouldBeFalse();
        (await store.FindBySubjectAsync(Mark, Cancel)).ShouldBe(account);

        (await store.UnbindSubjectAsync(Mark, AccountId.New(), Cancel)).ShouldBeFalse();
        (await store.UnbindSubjectAsync(Mark, account, Cancel)).ShouldBeTrue();
        (await store.FindBySubjectAsync(Mark, Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task A_binding_made_answers_the_version_it_is_read_at_and_a_second_is_refused()
    {
        var store = await StoreAsync();
        var account = AccountId.New();

        var made = await store.BindSubjectAsync(Mark, account, over: null, Cancel);

        made.ShouldNotBeNull();
        (await store.ReadSubjectAsync(Mark, Cancel)).ShouldBe(new SubjectRead(account, made));
        (await store.BindSubjectAsync(Mark, AccountId.New(), over: null, Cancel)).ShouldBeNull();
        (await store.ReadSubjectAsync(new ExternalIdentity(ExternalIdentity.Discord, "80351110224678912"), Cancel)).ShouldBeNull();
    }

    /// <summary>A link taking up a binding another made writes it, so the other's cleanup over its own version leaves it (#1261).</summary>
    [Fact]
    public async Task A_binding_taken_up_over_its_version_gets_a_new_one_and_a_removal_over_the_old_leaves_it()
    {
        var store = await StoreAsync();
        var account = AccountId.New();
        var made = (await store.BindSubjectAsync(Mark, account, over: null, Cancel))!;

        var adopted = await store.BindSubjectAsync(Mark, account, made, Cancel);

        adopted.ShouldNotBeNull();
        adopted.ShouldNotBe(made);
        (await store.BindSubjectAsync(Mark, account, made, Cancel)).ShouldBeNull();
        (await store.UnbindSubjectIfUnchangedAsync(Mark, made, Cancel)).ShouldBeFalse();
        (await store.FindBySubjectAsync(Mark, Cancel)).ShouldBe(account);
        (await store.UnbindSubjectIfUnchangedAsync(Mark, adopted, Cancel)).ShouldBeTrue();
        (await store.FindBySubjectAsync(Mark, Cancel)).ShouldBeNull();
        (await store.BindSubjectAsync(Mark, account, adopted, Cancel)).ShouldBeNull();
        (await store.UnbindSubjectIfUnchangedAsync(Mark, adopted, Cancel)).ShouldBeFalse();
    }

    [Fact]
    public async Task A_subject_with_characters_a_path_would_read_is_kept_apart_from_its_neighbours()
    {
        var store = await StoreAsync();
        var odd = new ExternalIdentity(ExternalIdentity.Google, "../by-name/markf");
        var account = AccountId.New();

        (await store.TryBindSubjectAsync(odd, account, Cancel)).ShouldBeTrue();

        (await store.FindBySubjectAsync(odd, Cancel)).ShouldBe(account);
        (await store.FindUsernameAsync(Username.Create("markf").Value, Cancel)).ShouldBeNull();
        (await store.FindBySubjectAsync(new ExternalIdentity(ExternalIdentity.Development, "../by-name/markf"), Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task The_session_key_is_made_once_and_the_same_on_every_later_read()
    {
        var store = await StoreAsync();

        var keys = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Task.Run(() => store.SessionKeyAsync(Cancel), Cancel)));

        keys[0].Length.ShouldBe(32);
        keys.ShouldAllBe(key => key.SequenceEqual(keys[0]));
        (await store.SessionKeyAsync(Cancel)).ShouldBe(keys[0]);
    }
}
