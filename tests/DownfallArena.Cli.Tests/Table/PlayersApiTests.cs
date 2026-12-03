using System.Text;
using System.Text.Json;
using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Players;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Application.Admin;
using DownfallArena.Cli.Studio;
using DownfallArena.Cli.Table;
using DownfallArena.Infrastructure.Accounts;
using DownfallArena.SharedKernel.Identifiers;
using NSubstitute;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>
/// The operator's players (ADR 0174): the list, an account's sheet, and the three things the operator does to an
/// account. Accounts are signed in by name (<c>--accounts dev</c>), so each test reads as players arriving.
/// </summary>
public sealed class PlayersApiTests : IDisposable
{
    private static readonly DateTimeOffset Start = new(2026, 11, 13, 20, 0, 0, TimeSpan.Zero);

    private readonly string _root = Path.Combine(Path.GetTempPath(), $"players-api-{Guid.CreateVersion7():N}");
    private readonly MovableClock _clock = new(Start);
    private readonly FileAccountStore _store;
    private readonly FileActivityStore _activity;
    private readonly FileMatchResults _results;

    public PlayersApiTests()
    {
        _store = new FileAccountStore(_root);
        _activity = new FileActivityStore(_root);
        _results = new FileMatchResults(Path.Combine(_root, "results"));
    }

    public void Dispose()
    {
        if (Directory.Exists(_root))
        {
            Directory.Delete(_root, recursive: true);
        }
    }

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private static JsonElement Json(StudioResponse response) => JsonDocument.Parse(Encoding.UTF8.GetString(response.Body)).RootElement.Clone();

    private async Task<AccountApi> AccountsAsync()
    {
        return new AccountApi(new AccountRegistry(_store, _clock), new AccountSessions(await _store.SessionKeyAsync(Cancel), _clock), AccountsMode.Development)
        {
            Activity = new AccountActivityLog(_activity, _clock),
        };
    }

    private PlayersApi Players(AccountApi accounts, Action<string>? said = null) =>
        new(new PlayerDirectory(_store, accounts.Activity!, _results, _clock), accounts, _results) { Said = said ?? (_ => { }) };

    private static async Task<(AccountRequest Request, string Id)> SignInAsync(AccountApi accounts, string name)
    {
        var signedIn = await accounts.HandleAsync("POST", "/api/account/dev", $$"""{"username":"{{name}}"}""", new AccountRequest(null, Secure: false));
        var request = new AccountRequest(signedIn.Headers!.Single().Value.Split(';')[0][(AccountSessions.Cookie.Length + 1)..], Secure: false);
        return (request, Json(signedIn).GetProperty("account").GetProperty("id").GetString()!);
    }

    [Fact]
    public async Task A_sign_in_and_a_later_visit_are_kept_as_the_accounts_activity()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        _clock.Advance(TimeSpan.FromHours(3));

        await accounts.WhoAsync(mark.Request, Cancel);

        (await _activity.FindAsync(AccountId.Parse(mark.Id), Cancel)).ShouldBe(new AccountActivity(AccountId.Parse(mark.Id), Start, Start.AddHours(3)));
    }

    [Fact]
    public async Task The_list_says_each_players_activity_and_games_newest_visit_first()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        _clock.Advance(TimeSpan.FromHours(2));
        var julie = await SignInAsync(accounts, "Julie");
        await _results.RecordAsync(new MatchResult(Guid.CreateVersion7().ToString(), Start, "3v3", "at-activation", "hash", 9, "player1", [new("player1", AccountId.Parse(mark.Id), null), new("player2", AccountId.Parse(julie.Id), null)]), Cancel);

        var page = Json(await Players(accounts).HandleAsync("GET", PlayersApi.Prefix, "", null, "op"));

        page.GetProperty("total").GetInt32().ShouldBe(2);
        var rows = page.GetProperty("players").EnumerateArray().ToArray();
        rows.Select(row => row.GetProperty("username").GetString()).ShouldBe(["Julie", "Mark"]);
        rows[1].GetProperty("games").GetInt32().ShouldBe(1);
        rows[1].GetProperty("wins").GetInt32().ShouldBe(1);
        rows[1].GetProperty("rating").GetInt32().ShouldBeGreaterThan(1500);
        rows[1].GetProperty("lastSignIn").GetDateTimeOffset().ShouldBe(Start);
    }

    [Fact]
    public async Task An_account_document_that_cannot_be_read_is_named_and_the_list_still_answers()
    {
        var accounts = await AccountsAsync();
        await SignInAsync(accounts, "Mark");
        await SignInAsync(accounts, "Julie");
        var broken = AccountId.New();
        await File.WriteAllTextAsync(Path.Combine(_root, "accounts", $"{broken.Value}.json"), "{ not an account", Cancel);
        var said = new List<string>();

        var answer = await Players(accounts, said.Add).HandleAsync("GET", PlayersApi.Prefix, "", null, "op");

        answer.Status.ShouldBe(200);
        Json(answer).GetProperty("total").GetInt32().ShouldBe(2);
        Json(answer).GetProperty("unread").GetInt32().ShouldBe(1);
        said.ShouldHaveSingleItem().ShouldStartWith($"  Account {broken}: its document could not be read");
    }

    [Fact]
    public async Task An_account_document_that_cannot_be_read_is_named_once_however_often_the_list_is_read()
    {
        var accounts = await AccountsAsync();
        await SignInAsync(accounts, "Mark");
        var broken = AccountId.New();
        await File.WriteAllTextAsync(Path.Combine(_root, "accounts", $"{broken.Value}.json"), "{ not an account", Cancel);
        var said = new List<string>();
        var players = Players(accounts, said.Add);

        await players.HandleAsync("GET", PlayersApi.Prefix, "", null, "op");
        var again = await players.HandleAsync("GET", PlayersApi.Prefix, "", "sort=name&q=ma", "op");

        Json(again).GetProperty("unread").GetInt32().ShouldBe(1);
        said.ShouldHaveSingleItem().ShouldStartWith($"  Account {broken}: its document could not be read");
    }

    [Fact]
    public async Task A_store_out_of_service_answers_the_list_and_a_sheet_unavailable_with_a_fixed_message()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        var store = Substitute.For<IAccountStore>();
        store.ListIdsAsync(Arg.Any<CancellationToken>()).Returns<IReadOnlyList<AccountId>>(_ => throw new IOException("The disk at D:\\secret is gone."));
        var said = new List<string>();
        // The sheet reads its account from the working store, then the directory's listing, which is the call that fails.
        var players = new PlayersApi(new PlayerDirectory(store, accounts.Activity!, _results, _clock), accounts, _results) { Said = said.Add };

        var list = await players.HandleAsync("GET", PlayersApi.Prefix, "", null, "op");
        var sheet = await players.HandleAsync("GET", $"{PlayersApi.Prefix}/{mark.Id}", "", null, "op");

        (list.Status, sheet.Status).ShouldBe((503, 503));
        Json(list).GetProperty("error").GetString().ShouldBe("Players.Unavailable");
        Json(sheet).GetProperty("error").GetString().ShouldBe("Players.Unavailable");
        Json(list).GetProperty("message").GetString()!.ShouldNotContain("secret");
        said.Count.ShouldBe(2);
        said.ShouldAllBe(line => line.StartsWith("  The players could not be read: ", StringComparison.Ordinal));
    }

    /// <summary>
    /// A write the store fails is not called a failed read: it may be partly done, so the operator is told to open the
    /// player again, and the console names the route and the operator (#1346).
    /// </summary>
    [Fact]
    public async Task A_store_out_of_service_during_a_change_says_it_may_be_partly_done_and_names_the_route()
    {
        var store = Substitute.For<IAccountStore>();
        store.FindAsync(Arg.Any<AccountId>(), Arg.Any<CancellationToken>()).Returns<Account?>(_ => throw new IOException("The disk is gone."));
        var accounts = new AccountApi(new AccountRegistry(store, _clock), new AccountSessions(await _store.SessionKeyAsync(Cancel), _clock), AccountsMode.Development)
        {
            Activity = new AccountActivityLog(_activity, _clock),
        };
        var said = new List<string>();
        var id = AccountId.New();

        var answer = await Players(accounts, said.Add).HandleAsync("POST", $"{PlayersApi.Prefix}/{id.Value}/sign-out", "", null, "op");

        answer.Status.ShouldBe(503);
        Json(answer).GetProperty("error").GetString().ShouldBe("Players.StoreFailed");
        said.ShouldHaveSingleItem().ShouldStartWith($"  Players: POST {PlayersApi.Prefix}/{id.Value}/sign-out by op: the store failed, so it may be partly done: ");
    }

    [Fact]
    public async Task The_list_is_searched_sorted_and_paged_as_its_address_asks()
    {
        var accounts = await AccountsAsync();
        foreach (var name in new[] { "Mark", "Marcel", "Julie" })
        {
            await SignInAsync(accounts, name);
        }

        var page = Json(await Players(accounts).HandleAsync("GET", PlayersApi.Prefix, "", "?q=mar&sort=name&page=4", "op"));

        page.GetProperty("players").EnumerateArray().Select(row => row.GetProperty("username").GetString()).ShouldBe(["Marcel", "Mark"]);
        page.GetProperty("matching").GetInt32().ShouldBe(2);
        page.GetProperty("page").GetInt32().ShouldBe(1);
        page.GetProperty("sort").GetString().ShouldBe("name");
    }

    [Fact]
    public async Task An_accounts_sheet_lists_its_last_games_against_whom()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        await _results.RecordAsync(new MatchResult(Guid.CreateVersion7().ToString(), Start, "1v1", "at-activation", "hash", 7, "player2", [new("player1", AccountId.Parse(mark.Id), null), new("player2", null, "greedy")]), Cancel);

        var sheet = Json(await Players(accounts).HandleAsync("GET", $"{PlayersApi.Prefix}/{mark.Id}", "", null, "op"));

        sheet.GetProperty("player").GetProperty("username").GetString().ShouldBe("Mark");
        var game = sheet.GetProperty("recent").EnumerateArray().ShouldHaveSingleItem();
        game.GetProperty("outcome").GetString().ShouldBe("loss");
        game.GetProperty("format").GetString().ShouldBe("1v1");
        game.GetProperty("opponent").GetString().ShouldNotBeNullOrEmpty();
    }

    [Fact]
    public async Task An_account_nobody_has_is_not_found()
    {
        var accounts = await AccountsAsync();

        (await Players(accounts).HandleAsync("GET", $"{PlayersApi.Prefix}/{AccountId.New().Value}", "", null, "op")).Status.ShouldBe(404);
        (await Players(accounts).HandleAsync("GET", $"{PlayersApi.Prefix}/not-an-id", "", null, "op")).Status.ShouldBe(404);
    }

    [Fact]
    public async Task Signing_an_account_out_everywhere_ends_every_session_it_holds()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        var answer = await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/sign-out", "", null, "op");

        answer.Status.ShouldBe(200);
        (await accounts.WhoAsync(mark.Request, Cancel)).ShouldBeNull();
    }

    private const string Reason = """{"reason":"Spamming invitations to strangers."}""";

    /// <summary>
    /// A suspended account (ADR 0178) loses every session at once, and signing in again is refused with the reason
    /// the operator gave, which its player reads; the sheet says who suspended it, when and why.
    /// </summary>
    [Fact]
    public async Task A_suspended_account_is_signed_out_and_told_why_when_it_signs_in_again()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        var answer = await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", Reason, null, "op");

        answer.Status.ShouldBe(200);
        (await accounts.WhoAsync(mark.Request, Cancel)).ShouldBeNull();
        var again = await accounts.HandleAsync("POST", "/api/account/dev", """{"username":"Mark"}""", new AccountRequest(null, Secure: false));
        again.Status.ShouldBe(403);
        Json(again).GetProperty("error").GetString().ShouldBe("Account.Suspended");
        Json(again).GetProperty("message").GetString().ShouldBe("This account is suspended: Spamming invitations to strangers.");
        again.Headers.ShouldBeNull();
        var suspension = Json(await Players(accounts).HandleAsync("GET", $"{PlayersApi.Prefix}/{mark.Id}", "", null, "op")).GetProperty("player").GetProperty("suspension");
        suspension.GetProperty("reason").GetString().ShouldBe("Spamming invitations to strangers.");
        suspension.GetProperty("by").GetString().ShouldBe("op");
    }

    /// <summary>
    /// The console is read into a public log (ADR 0186): the reason is free text the operator wrote, over several
    /// lines and maybe naming another player, so it stays on the account and the operator log, not the console.
    /// Read through the players' own sink: the operator log's failure line is not (#756).
    /// </summary>
    [Fact]
    public async Task A_suspension_is_said_on_the_console_without_its_reason()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        var said = new List<string>();
        var body = """{"reason":"Insulted Zelda_42.\nThe report failed to reach him."}""";

        (await Players(accounts, said.Add).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", body, null, "op")).Status.ShouldBe(200);

        var line = said.ShouldHaveSingleItem();
        line.ShouldContain($"Account {mark.Id} (Mark) suspended by op.");
        line.ShouldNotContain("Zelda_42");
        line.ShouldNotContain("failed to reach");
    }

    /// <summary>
    /// The players' API and its operator log are given one sink: the log's failure line is read too, and says what
    /// failed, never the reason the operator wrote (#800).
    /// </summary>
    [Fact]
    public async Task A_suspension_the_operator_log_cannot_keep_is_said_without_its_reason()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        var said = new List<string>();
        var players = Players(accounts, said.Add);
        players.Notes = new OperatorNotes(new OperatorActions(new OperatorLogOut(), _clock)) { Said = said.Add };
        var body = """{"reason":"Insulted Zelda_42.\nThe report failed to reach him."}""";

        (await players.HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", body, null, "op")).Status.ShouldBe(200);

        said.ShouldContain(line => line.StartsWith("  The operator log could not keep", StringComparison.Ordinal));
        said.ShouldAllBe(line => !line.Contains("Zelda_42") && !line.Contains("failed to reach"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("""{"reason":"too short"}""")]
    public async Task A_suspension_without_a_reason_is_refused_and_suspends_nothing(string body)
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        var answer = await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", body, null, "op");

        answer.Status.ShouldBe(400);
        Json(answer).GetProperty("error").GetString().ShouldBe(AccountSuspension.Invalid.Code);
        (await accounts.WhoAsync(mark.Request, Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task A_restored_account_signs_in_again_and_a_second_restore_is_refused()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", Reason, null, "op");

        var restored = await Players(accounts).HandleAsync("DELETE", $"{PlayersApi.Prefix}/{mark.Id}/suspension", "", null, "op");
        var again = await Players(accounts).HandleAsync("DELETE", $"{PlayersApi.Prefix}/{mark.Id}/suspension", "", null, "op");

        restored.Status.ShouldBe(200);
        again.Status.ShouldBe(409);
        (await accounts.HandleAsync("POST", "/api/account/dev", """{"username":"Mark"}""", new AccountRequest(null, Secure: false))).Status.ShouldBe(200);
    }

    [Fact]
    public async Task An_account_already_suspended_is_not_suspended_twice()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", Reason, null, "op");

        var again = await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/suspension", """{"reason":"A second reason, written later."}""", null, "op");

        again.Status.ShouldBe(409);
        Json(again).GetProperty("error").GetString().ShouldBe(AccountErrors.AlreadySuspended.Code);
    }

    [Fact]
    public async Task A_renamed_account_keeps_its_sessions_and_answers_to_its_new_name()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        var answer = await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/rename", """{"username":"Marko"}""", null, "op");

        answer.Status.ShouldBe(200);
        (await accounts.WhoAsync(mark.Request, Cancel)).ShouldNotBeNull().Account.Username.Value.ShouldBe("Marko");
    }

    [Fact]
    public async Task A_rename_to_a_name_another_player_holds_is_refused()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");
        await SignInAsync(accounts, "Julie");

        var answer = await Players(accounts).HandleAsync("POST", $"{PlayersApi.Prefix}/{mark.Id}/rename", """{"username":"julie"}""", null, "op");

        answer.Status.ShouldBe(409);
        Json(answer).GetProperty("error").GetString().ShouldBe(AccountErrors.UsernameTaken.Code);
    }

    [Fact]
    public async Task Deleting_an_account_needs_its_name_typed()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        var answer = await Players(accounts).HandleAsync("DELETE", $"{PlayersApi.Prefix}/{mark.Id}", """{"username":"Someone"}""", null, "op");

        answer.Status.ShouldBe(400);
        (await _store.FindAsync(AccountId.Parse(mark.Id), Cancel)).ShouldNotBeNull();
    }

    [Fact]
    public async Task A_deleted_account_is_gone_with_its_activity_and_its_sessions()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        var answer = await Players(accounts).HandleAsync("DELETE", $"{PlayersApi.Prefix}/{mark.Id}", """{"username":"mark"}""", null, "op");

        answer.Status.ShouldBe(200);
        (await _store.FindAsync(AccountId.Parse(mark.Id), Cancel)).ShouldBeNull();
        (await _activity.FindAsync(AccountId.Parse(mark.Id), Cancel)).ShouldBeNull();
        (await accounts.WhoAsync(mark.Request, Cancel)).ShouldBeNull();
    }

    [Fact]
    public async Task A_player_deleting_their_own_account_forgets_its_activity_too()
    {
        var accounts = await AccountsAsync();
        var mark = await SignInAsync(accounts, "Mark");

        await accounts.HandleAsync("DELETE", AccountApi.Prefix, """{"username":"Mark"}""", mark.Request);

        (await _activity.FindAsync(AccountId.Parse(mark.Id), Cancel)).ShouldBeNull();
    }

    [Fact]
    public void An_unknown_sort_is_the_last_visit()
    {
        PlayersApi.SortOf("whatever").ShouldBe(PlayerSort.Seen);
        PlayersApi.SortOf("Games").ShouldBe(PlayerSort.Games);
    }

    private sealed class MovableClock(DateTimeOffset start) : TimeProvider
    {
        private DateTimeOffset _now = start;

        public void Advance(TimeSpan by) => _now += by;

        public override DateTimeOffset GetUtcNow() => _now;
    }
}
