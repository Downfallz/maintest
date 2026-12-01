using System.Text;
using System.Text.Json;
using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.Cli.Studio;
using DownfallArena.Cli.Table;
using DownfallArena.Infrastructure.Accounts;
using DownfallArena.Infrastructure.Learning;
using DownfallArena.SharedKernel.Identifiers;
using NSubstitute;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>A host where players sign in (ADR 0122, stage 3): playing needs an account, and a seat is its account's.</summary>
public sealed class LobbyAccountsTests : IDisposable
{
    private readonly HostedTables _hosted = new(recording: true);
    private readonly TableRegistry _registry;
    private readonly string _accountsRoot = Path.Combine(Path.GetTempPath(), $"lobby-accounts-{Guid.CreateVersion7():N}");
    private readonly FileAccountStore _store;
    private readonly AccountRegistry _accounts;
    private AccountApi? _api;
    private readonly List<IDisposable> _disposed = [];

    public LobbyAccountsTests()
    {
        _registry = _hosted.Registry();
        _store = new FileAccountStore(_accountsRoot);
        _accounts = new AccountRegistry(_store, TimeProvider.System);
    }

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private async Task<LobbyApi> LobbyAsync()
    {
        _api ??= new AccountApi(_accounts, new AccountSessions(await _store.SessionKeyAsync(Cancel), TimeProvider.System), AccountsMode.Development);
        return new LobbyApi(_registry, _hosted.Composer, TimeProvider.System) { Accounts = _api };
    }

    private async Task<SignedIn> PlayerAsync(string name) =>
        new((await _accounts.RegisterAsync(new ExternalIdentity(ExternalIdentity.Development, name.ToLowerInvariant()), name, Cancel)).Value, null);

    private static JsonElement Read(StudioResponse response) => JsonDocument.Parse(Encoding.UTF8.GetString(response.Body)).RootElement.Clone();

    private async Task<(PlayedTable Table, JsonElement Opened)> OpenAsync(SignedIn player, string opponent = "person")
    {
        var opened = Read(await (await LobbyAsync()).HandleAsync("POST", "/api/lobby/tables", $$"""{"opponent":"{{opponent}}"}""", player: player));
        return ((await _registry.ByIdAsync(opened.GetProperty("table").GetProperty("id").GetString()!, Cancel))!, opened);
    }

    /// <summary>A ranked game is 3v3 (ADR 0171): another format is refused, and a ranked game that names none is 3v3.</summary>
    [Fact]
    public async Task A_ranked_game_is_3v3_and_another_format_is_refused()
    {
        var mark = await PlayerAsync("MarkF");
        var lobby = await LobbyAsync();

        var refused = await lobby.HandleAsync("POST", "/api/lobby/tables", """{"opponent":"person","format":"1v1"}""", player: mark);
        var unnamed = Read(await lobby.HandleAsync("POST", "/api/lobby/tables", """{"opponent":"person"}""", player: mark));

        refused.Status.ShouldBe(400);
        Read(refused).GetProperty("error").GetString().ShouldBe("Lobby.RankedFormat");
        unnamed.GetProperty("table").GetProperty("format").GetString().ShouldBe("3v3");
    }

    [Fact]
    public async Task An_unranked_game_between_players_is_played_in_the_format_chosen()
    {
        var mark = await PlayerAsync("MarkF");

        var opened = Read(await (await LobbyAsync()).HandleAsync("POST", "/api/lobby/tables", """{"opponent":"person","format":"1v1","ranked":false}""", player: mark));

        opened.GetProperty("table").GetProperty("format").GetString().ShouldBe("1v1");
        opened.GetProperty("table").GetProperty("casual").GetBoolean().ShouldBeTrue();
    }

    /// <summary>
    /// A game on a shared device is unranked from the start (ADR 0171): any format is allowed, and a seat its player
    /// leaves and another account takes must not make it a ranked game.
    /// </summary>
    [Fact]
    public async Task A_game_on_a_shared_device_is_opened_unranked_in_any_format()
    {
        var mark = await PlayerAsync("MarkF");

        var opened = Read(await (await LobbyAsync()).HandleAsync("POST", "/api/lobby/tables", """{"opponent":"hotseat","format":"1v1"}""", player: mark));

        opened.GetProperty("table").GetProperty("format").GetString().ShouldBe("1v1");
        opened.GetProperty("table").GetProperty("casual").GetBoolean().ShouldBeTrue();
    }

    [Fact]
    public async Task Nobody_signed_in_opens_a_table_takes_a_place_or_accepts_an_invitation()
    {
        var (table, _) = await OpenAsync(await PlayerAsync("MarkF"));
        var lobby = await LobbyAsync();

        var opened = await lobby.HandleAsync("POST", "/api/lobby/tables", "{}");
        var joined = await lobby.HandleAsync("POST", $"/api/lobby/tables/{table.Id}/join", "{}");
        var claimed = await lobby.HandleAsync("POST", "/api/lobby/claim", JsonSerializer.Serialize(new { tokens = new[] { table.Seats[1].Invitation } }));

        new[] { opened.Status, joined.Status, claimed.Status }.ShouldAllBe(status => status == 401);
        Read(opened).GetProperty("error").GetString().ShouldBe("Account.SignInRequired");
        table.Seats[1].Taken.ShouldBeFalse();
    }

    /// <summary>A saved seat signed out is a player to send to sign in, not a seat to forget.</summary>
    [Fact]
    public async Task Resuming_saved_seats_signed_out_asks_for_a_sign_in_instead_of_answering_none()
    {
        var mark = await PlayerAsync("MarkF");
        var (table, _) = await OpenAsync(mark);
        var lobby = await LobbyAsync();
        var tokens = JsonSerializer.Serialize(new { tokens = new[] { table.Seats[0].Token } });

        var signedOut = await lobby.HandleAsync("POST", "/api/lobby/resume", tokens);
        var signedIn = Read(await lobby.HandleAsync("POST", "/api/lobby/resume", tokens, player: mark));

        signedOut.Status.ShouldBe(401);
        Read(signedOut).GetProperty("error").GetString().ShouldBe("Account.SignInRequired");
        signedIn.GetProperty("tables").GetArrayLength().ShouldBe(1);
    }

    [Fact]
    public async Task A_seat_handed_out_belongs_to_the_account_that_took_it_and_says_so_after_a_redeploy()
    {
        var mark = await PlayerAsync("MarkF");
        var bastien = await PlayerAsync("bastien");
        var (table, _) = await OpenAsync(mark);
        (await (await LobbyAsync()).HandleAsync("POST", $"/api/lobby/tables/{table.Id}/join", "{}", player: bastien)).Status.ShouldBe(200);

        table.Seats[0].Account.ShouldBe(mark.Account.Id);
        table.Seats[1].Account.ShouldBe(bastien.Account.Id);
        using var restored = await _hosted.RestartedAsync();
        var rebuilt = (await restored.ByIdAsync(table.Id, Cancel)).ShouldNotBeNull();
        rebuilt.Seats.Select(seat => seat.Account).ShouldBe([mark.Account.Id, bastien.Account.Id]);
        restored.Dispose();
        await rebuilt.QuiesceAsync(Cancel);
    }

    [Fact]
    public async Task A_card_says_who_plays_whom_by_their_names()
    {
        var mark = await PlayerAsync("MarkF");
        await OpenAsync(mark);
        await OpenAsync(mark, opponent: "bot");

        var tables = Read(await (await LobbyAsync()).HandleAsync("GET", "/api/lobby/page/all/1", "")).GetProperty("items").EnumerateArray()
            .Select(table => table.GetProperty("seats").EnumerateArray().Select(seat => $"{seat.GetProperty("kind").GetString()}:{seat.GetProperty("name").GetString()}").ToArray())
            .ToList();

        tables.ShouldContain(seats => seats.SequenceEqual(new[] { "person:MarkF", "open:Open seat" }));
        tables.ShouldContain(seats => seats[0] == "person:MarkF" && seats[1].StartsWith("bot:", StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_card_says_whose_turn_it_is_once_the_match_asks_someone()
    {
        var (table, _) = await OpenAsync(await PlayerAsync("MarkF"), opponent: "bot");
        var lobby = await LobbyAsync();
        static bool[] Turns(JsonElement listed) => [.. listed.GetProperty("items")[0].GetProperty("seats").EnumerateArray().Select(seat => seat.GetProperty("turn").GetBoolean())];
        Turns(Read(await lobby.HandleAsync("GET", "/api/lobby/page/all/1", ""))).ShouldBe([false, false]);

        table.Seats[0].Person!.Arrive();
        table.Session.Begin();
        await Waits.UntilAsync(() => table.Seats[0].Person!.Waiting is not null, "the first seat was asked something", Cancel);

        Turns(Read(await lobby.HandleAsync("GET", "/api/lobby/page/all/1", ""))).ShouldBe([true, false]);
    }

    [Fact]
    public async Task Your_games_are_the_hosts_list_of_the_seats_your_account_holds()
    {
        var mark = await PlayerAsync("MarkF");
        var (mine, _) = await OpenAsync(mark);
        await OpenAsync(await PlayerAsync("bastien"));

        var listed = Read(await (await LobbyAsync()).HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables");

        listed.GetArrayLength().ShouldBe(1);
        listed[0].GetProperty("table").GetProperty("id").GetString().ShouldBe(mine.Id);
        listed[0].GetProperty("seats")[0].GetProperty("token").GetString().ShouldBe(mine.Seats[0].Token);
    }

    /// <summary>The recap's line on the card (async recap plan, R4): nothing before the match begins, then the casts since the last visit.</summary>
    [Fact]
    public async Task Your_game_under_way_carries_the_casts_since_your_last_visit()
    {
        var mark = await PlayerAsync("MarkF");
        var (table, _) = await OpenAsync(mark, opponent: "bot");
        var lobby = await LobbyAsync();
        var before = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];
        table.Seats[0].Person!.Arrive();
        table.Session.Begin();
        await Waits.UntilAsync(() => table.Seats[0].Person!.Waiting is not null, "the first seat was asked something", Cancel);

        var unvisited = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];
        (await table.Api.HandleAsync("PUT", "/api/seat/player1/seen", """{ "sequence": 0 }""", table.Seats[0].Token)).Status.ShouldBe(200);
        var visited = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];

        before.GetProperty("recap").ValueKind.ShouldBe(JsonValueKind.Null);
        // The home's featured space names a game by its round and draws its ground by it (UX9).
        unvisited.GetProperty("table").GetProperty("round").GetInt32().ShouldBe(1, "a game begun says its round");
        unvisited.GetProperty("recap").GetProperty("casts").ValueKind.ShouldBe(JsonValueKind.Null, "no last visit, nothing to count from");
        visited.GetProperty("recap").GetProperty("casts").GetInt32().ShouldBe(0, "nobody has cast yet");
    }

    /// <summary>The card shows the recap on the account's turn only: a seat that has answered and waits for the other player has none.</summary>
    [Fact]
    public async Task Your_game_carries_no_recap_while_the_other_player_is_the_one_asked()
    {
        var mark = await PlayerAsync("MarkF");
        var bastien = await PlayerAsync("bastien");
        var (table, _) = await OpenAsync(mark);
        var lobby = await LobbyAsync();
        (await lobby.HandleAsync("POST", $"/api/lobby/tables/{table.Id}/join", "{}", player: bastien)).Status.ShouldBe(200);
        table.Seats[0].Person!.Arrive();
        table.Seats[1].Person!.Arrive();
        table.Session.Begin();
        var asked = await WaitingAsync(table.Seats[0]);
        await WaitingAsync(table.Seats[1]);
        var onTurn = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];
        var pass = $$"""{"kind":"Evolution","pass":true,"asked":{{asked.Asked}}}""";
        (await table.Api.HandleAsync("POST", "/api/seat/player1/decision", pass, table.Seats[0].Token)).Status.ShouldBe(204);
        await Waits.UntilAsync(() => table.Seats[0].Person!.Waiting is null, "the first seat's question was answered", Cancel);

        var answered = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];

        onTurn.GetProperty("recap").ValueKind.ShouldBe(JsonValueKind.Object, "asked: the card shows the recap");
        table.Seats[0].Person!.Waiting.ShouldBeNull("the seat answered and waits for the other player");
        answered.GetProperty("recap").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    /// <summary>
    /// A timed game waiting for the account says when it must answer by and when the last move was: both from one
    /// read of the journal's last write, as the inbox fetches this list on every account change (#775).
    /// </summary>
    [Fact]
    public async Task Your_timed_game_on_your_turn_reads_its_last_move_once()
    {
        var (lobby, journal, mark) = await TimedGameOnYourTurnAsync();
        var before = journal.LastWrittenReads;

        var listed = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];

        listed.GetProperty("table").GetProperty("answerBy").ValueKind.ShouldBe(JsonValueKind.String);
        listed.GetProperty("recap").ValueKind.ShouldBe(JsonValueKind.Object);
        (journal.LastWrittenReads - before).ShouldBe(1);
    }

    /// <summary>
    /// A journal that cannot be asked fails no list: the card says no time to answer, as the seat's view does, and
    /// no last move, rather than the account losing every game it has (#775).
    /// </summary>
    [Fact]
    public async Task Your_timed_game_whose_journal_is_out_is_listed_without_its_time_to_answer()
    {
        var (lobby, journal, mark) = await TimedGameOnYourTurnAsync();
        journal.LastWrittenFails = true;

        var answer = await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark);

        answer.Status.ShouldBe(200);
        var listed = Read(answer).GetProperty("tables")[0];
        listed.GetProperty("table").GetProperty("answerBy").ValueKind.ShouldBe(JsonValueKind.Null);
        listed.GetProperty("recap").GetProperty("lastMoveAt").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    /// <summary>
    /// While the journal is out, a list says so in one console line, not one a card (#861): the inbox fetches it on
    /// every account change, and the outage's cause would be buried in repeats.
    /// </summary>
    [Fact]
    public async Task Your_timed_games_whose_journal_is_out_are_said_in_one_line_for_the_list()
    {
        var said = new System.Collections.Concurrent.ConcurrentQueue<string>();
        var (lobby, journal, mark) = await TimedGameOnYourTurnAsync(games: 2, said: said.Enqueue);
        journal.LastWrittenFails = true;

        var answer = await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark);

        answer.Status.ShouldBe(200);
        Read(answer).GetProperty("tables").GetArrayLength().ShouldBe(2);
        said.Where(line => line.Contains("last move", StringComparison.Ordinal)).ShouldHaveSingleItem().ShouldStartWith("  2 cards were listed without their time to answer");
    }

    /// <summary>A journal outage is said in one line for the page of games in progress too, which describes every card it lists (#875).</summary>
    [Fact]
    public async Task The_games_in_progress_whose_journal_is_out_are_said_in_one_line_for_the_page()
    {
        var said = new System.Collections.Concurrent.ConcurrentQueue<string>();
        var (lobby, journal, mark) = await TimedGameOnYourTurnAsync(games: 2, said: said.Enqueue);
        journal.LastWrittenFails = true;

        var answer = await lobby.HandleAsync("GET", "/api/lobby/page/all/1", "", player: mark);

        answer.Status.ShouldBe(200);
        Read(answer).GetProperty("items").GetArrayLength().ShouldBe(2);
        said.Where(line => line.Contains("last move", StringComparison.Ordinal)).ShouldHaveSingleItem().ShouldStartWith("  2 cards were listed without their time to answer");
    }

    /// <summary>A journal outage is said in one line for the seats a browser saved, resumed together, too (#875).</summary>
    [Fact]
    public async Task Your_saved_seats_whose_journal_is_out_are_said_in_one_line_for_the_resume_list()
    {
        var said = new System.Collections.Concurrent.ConcurrentQueue<string>();
        var tables = new List<PlayedTable>();
        var (lobby, journal, mark) = await TimedGameOnYourTurnAsync(games: 2, said: said.Enqueue, tables: tables);
        journal.LastWrittenFails = true;
        var saved = JsonSerializer.Serialize(new { tokens = tables.Select(table => table.Seats[0].Token) });

        var answer = await lobby.HandleAsync("POST", "/api/lobby/resume", saved, player: mark);

        answer.Status.ShouldBe(200);
        Read(answer).GetProperty("tables").GetArrayLength().ShouldBe(2);
        said.Where(line => line.Contains("last move", StringComparison.Ordinal)).ShouldHaveSingleItem().ShouldStartWith("  2 cards were listed without their time to answer");
    }

    /// <summary>Games between two players, timed as every such game is, begun and waiting for Mark, over a journal that counts.</summary>
    /// <param name="tables">Given the tables as they are opened, for a test that needs their seats.</param>
    private async Task<(LobbyApi Lobby, CountedJournal Journal, SignedIn Mark)> TimedGameOnYourTurnAsync(int games = 1, Action<string>? said = null, List<PlayedTable>? tables = null)
    {
        CountedJournal? journal = null;
        var hosted = new HostedTables(directory => new FileArtifactStore(directory), journal: inner => journal = new CountedJournal(inner), said: said);
        _disposed.Add(hosted);
        var registry = hosted.Registry();
        _disposed.Add(registry);
        _api ??= new AccountApi(_accounts, new AccountSessions(await _store.SessionKeyAsync(Cancel), TimeProvider.System), AccountsMode.Development);
        var lobby = new LobbyApi(registry, hosted.Composer, TimeProvider.System) { Accounts = _api, Said = said ?? Console.WriteLine };
        var mark = await PlayerAsync("MarkF");
        var bastien = await PlayerAsync("bastien");
        for (var game = 0; game < games; game++)
        {
            var id = Read(await lobby.HandleAsync("POST", "/api/lobby/tables", """{"opponent":"person"}""", player: mark)).GetProperty("table").GetProperty("id").GetString()!;
            var table = (await registry.ByIdAsync(id, Cancel))!;
            (await lobby.HandleAsync("POST", $"/api/lobby/tables/{table.Id}/join", "{}", player: bastien)).Status.ShouldBe(200);
            table.Seats[0].Person!.Arrive();
            table.Seats[1].Person!.Arrive();
            table.Session.Begin();
            await WaitingAsync(table.Seats[0]);
            tables?.Add(table);
        }

        return (lobby, journal!, mark);
    }

    [Fact]
    public async Task Your_game_on_a_shared_device_carries_no_recap_for_an_account_holding_both_seats()
    {
        var mark = await PlayerAsync("MarkF");
        var (table, _) = await OpenAsync(mark, opponent: "hotseat");
        var lobby = await LobbyAsync();
        table.Seats.ShouldAllBe(seat => seat.Account == mark.Account.Id);
        table.Seats[0].Person!.Arrive();
        table.Seats[1].Person!.Arrive();
        table.Session.Begin();
        await Waits.UntilAsync(() => table.Seats.Any(seat => seat.Person!.Waiting is not null), "a seat was asked something", Cancel);

        var listed = Read(await lobby.HandleAsync("GET", "/api/lobby/mine", "", player: mark)).GetProperty("tables")[0];

        table.Seats.ShouldContain(seat => seat.Person!.Waiting != null, "a seat is asked, so only the two seats make the recap null");
        listed.GetProperty("recap").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    private static async Task<Asking> WaitingAsync(TableSeat seat)
    {
        await Waits.UntilAsync(() => seat.Person!.Waiting is not null, "the seat was asked something", Cancel);

        return seat.Person!.Waiting.ShouldNotBeNull();
    }

    [Fact]
    public async Task A_player_does_not_take_the_other_place_of_a_table_they_already_play()
    {
        var mark = await PlayerAsync("MarkF");
        var (table, _) = await OpenAsync(mark);

        var joined = await (await LobbyAsync()).HandleAsync("POST", $"/api/lobby/tables/{table.Id}/join", "{}", player: mark);

        joined.Status.ShouldBe(409);
        table.Seats[1].Taken.ShouldBeFalse();
    }

    [Fact]
    public async Task Another_account_cannot_leave_a_seat_with_its_token_and_its_own_player_can()
    {
        var mark = await PlayerAsync("MarkF");
        var (table, _) = await OpenAsync(mark);
        var token = table.Seats[0].Token;
        var lobby = await LobbyAsync();

        (await lobby.HandleAsync("POST", "/api/lobby/leave", "", token, await PlayerAsync("bastien"))).Status.ShouldBe(403);
        table.Seats[0].Account.ShouldBe(mark.Account.Id);

        (await lobby.HandleAsync("POST", "/api/lobby/leave", "", token, mark)).Status.ShouldBe(200);
        table.Seats[0].Account.ShouldBeNull();
    }

    [Fact]
    public async Task Seats_a_browser_saved_before_signing_in_become_the_accounts_unless_another_holds_them()
    {
        var lobby = new LobbyApi(_registry, _hosted.Composer, TimeProvider.System);
        var saved = Read(await lobby.HandleAsync("POST", "/api/lobby/tables", "{}")).GetProperty("seats")[0].GetProperty("token").GetString()!;
        var bastien = await PlayerAsync("bastien");
        var (theirs, _) = await OpenAsync(bastien);
        var mark = await PlayerAsync("MarkF");

        var adopted = Read(await (await LobbyAsync()).HandleAsync("POST", "/api/lobby/adopt", JsonSerializer.Serialize(new { tokens = new[] { saved, theirs.Seats[0].Token } }), player: mark));

        adopted.GetProperty("tables").GetArrayLength().ShouldBe(1);
        (await _registry.ByTokenAsync(saved, Cancel))!.Seats[0].Account.ShouldBe(mark.Account.Id);
        theirs.Seats[0].Account.ShouldBe(bastien.Account.Id);
    }

    [Fact]
    public async Task A_deleted_accounts_seats_in_unfinished_games_are_offered_to_other_players()
    {
        var mark = await PlayerAsync("MarkF");
        var bastien = await PlayerAsync("bastien");
        var (marks, _) = await OpenAsync(mark);
        var (theirs, _) = await OpenAsync(bastien);
        var token = marks.Seats[0].Token;
        var lobby = await LobbyAsync();

        var offered = await lobby.ReleaseAsync(mark.Account.Id);

        offered.ShouldBe(1);
        marks.Seats[0].Account.ShouldBeNull();
        marks.OpenSeats.ShouldContain("player1");
        (await _registry.ByTokenAsync(token, Cancel)).ShouldBeNull();
        theirs.Seats[0].Account.ShouldBe(bastien.Account.Id);
        (await _hosted.Stored!.RecordAsync(marks.Id, Cancel)).ShouldNotBeNull().Seats.Single(seat => seat.Slot == "player1").Account.ShouldBeNull();
    }

    /// <summary>
    /// A suspended account's seats are kept a day for its player (ADR 0178), then the tending pass offers them to
    /// other players as a deleted account's are; a later pass finds none left to offer, and writes no account.
    /// </summary>
    [Fact]
    public async Task A_suspended_account_s_seats_are_offered_to_other_players_a_day_later()
    {
        var mark = await PlayerAsync("MarkF");
        var (marks, _) = await OpenAsync(mark);
        var at = DateTimeOffset.UtcNow;
        var suspended = (await _accounts.SuspendAsync(mark.Account.Id, AccountSuspension.Create("Spamming invitations to strangers.", "op", at).Value, Cancel)).Value;
        var seats = new SuspendedSeats(_store, await LobbyAsync());

        var early = await seats.ReleaseAsync(at + AccountSuspension.SeatsKeptFor - TimeSpan.FromMinutes(1));
        var kept = marks.Seats[0].Account;
        var due = await seats.ReleaseAsync(at + AccountSuspension.SeatsKeptFor);
        var later = await seats.ReleaseAsync(at + AccountSuspension.SeatsKeptFor + TimeSpan.FromHours(1));

        early.ShouldBeEmpty();
        kept.ShouldBe(mark.Account.Id);
        due.ShouldBe([mark.Account.Id.Value]);
        marks.Seats[0].Account.ShouldBeNull();
        marks.OpenSeats.ShouldContain("player1");
        later.ShouldBeEmpty();
        (await _accounts.FindAsync(mark.Account.Id, Cancel)).ShouldBe(suspended);
    }

    /// <summary>
    /// An account document that does not read is named and passed: the suspended accounts beside it still give up their
    /// seats (#1333).
    /// </summary>
    [Fact]
    public async Task An_account_document_that_cannot_be_read_is_named_and_a_suspended_account_s_seats_are_still_offered()
    {
        var mark = await PlayerAsync("MarkF");
        var (marks, _) = await OpenAsync(mark);
        var at = DateTimeOffset.UtcNow;
        await _accounts.SuspendAsync(mark.Account.Id, AccountSuspension.Create("Spamming invitations to strangers.", "op", at).Value, Cancel);
        var broken = AccountId.New();
        await File.WriteAllTextAsync(Path.Combine(_accountsRoot, "accounts", $"{broken.Value}.json"), "{ not an account", Cancel);
        var said = new List<string>();
        var seats = new SuspendedSeats(_store, await LobbyAsync()) { Said = said.Add };

        var released = await seats.ReleaseAsync(at + AccountSuspension.SeatsKeptFor);

        released.ShouldBe([mark.Account.Id.Value]);
        marks.Seats[0].Account.ShouldBeNull();
        said.ShouldHaveSingleItem().ShouldStartWith($"  Account {broken}: its document could not be read");
    }

    /// <summary>A store out of service is said once, and costs this stage alone: the pass goes on (#1333).</summary>
    [Fact]
    public async Task A_store_out_of_service_is_said_once_and_no_seat_is_offered()
    {
        var mark = await PlayerAsync("MarkF");
        var julie = await PlayerAsync("Julie");
        var failing = Substitute.For<IAccountStore>();
        failing.ListIdsAsync(Arg.Any<CancellationToken>()).Returns([mark.Account.Id, julie.Account.Id]);
        failing.FindAsync(Arg.Any<AccountId>(), Arg.Any<CancellationToken>()).Returns<Task<Account?>>(_ => throw new IOException("out of service (a test)"));
        var said = new List<string>();

        var released = await new SuspendedSeats(failing, await LobbyAsync()) { Said = said.Add }.ReleaseAsync(DateTimeOffset.UtcNow);

        released.ShouldBeEmpty();
        said.ShouldHaveSingleItem().ShouldStartWith("  Suspended accounts: the accounts could not be read");
    }

    /// <summary>An account restored before the pass keeps its seats, as does one suspended again since, for its own day.</summary>
    [Fact]
    public async Task A_restored_or_newly_suspended_account_keeps_its_seats()
    {
        var mark = await PlayerAsync("MarkF");
        var (marks, _) = await OpenAsync(mark);
        var at = DateTimeOffset.UtcNow;
        await _accounts.SuspendAsync(mark.Account.Id, AccountSuspension.Create("Spamming invitations to strangers.", "op", at).Value, Cancel);
        await _accounts.RestoreAsync(mark.Account.Id, Cancel);
        await _accounts.SuspendAsync(mark.Account.Id, AccountSuspension.Create("Suspended again, for another reason.", "op", at.AddHours(20)).Value, Cancel);
        var seats = new SuspendedSeats(_store, await LobbyAsync());

        var released = await seats.ReleaseAsync(at + AccountSuspension.SeatsKeptFor);

        released.ShouldBeEmpty();
        marks.Seats[0].Account.ShouldBe(mark.Account.Id);
    }

    [Theory]
    [InlineData("Lookahead (lookahead-55) — the strongest: searched from search-51's weights", "Lookahead (lookahead-55)")]
    [InlineData("Greedy", "Greedy")]
    [InlineData("heuristic:learning/weights/search-19.json", "heuristic")]
    [InlineData("odd/name", "odd/name")]
    public void A_bot_is_named_on_a_card_by_its_label_without_the_description_or_the_path(string label, string name)
    {
        LobbyApi.BotName(label).ShouldBe(name);
    }

    public void Dispose()
    {
        // The registries before the hosts they were made over.
        foreach (var disposed in Enumerable.Reverse(_disposed))
        {
            disposed.Dispose();
        }

        _registry.Dispose();
        _hosted.Dispose();
        if (Directory.Exists(_accountsRoot))
        {
            Directory.Delete(_accountsRoot, recursive: true);
        }
    }
}
