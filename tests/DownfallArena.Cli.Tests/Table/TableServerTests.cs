using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json;
using DownfallArena.Cli.Hosting;
using DownfallArena.Cli.Studio;
using DownfallArena.Cli.Table;
using DownfallArena.Infrastructure.Learning;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>
/// The routing ADR 0081 is about, over a real listener: a token reaches its own table and no other, the
/// lobby is behind its door, a close arrives as the page sends it, and the session page names one table.
/// </summary>
public sealed partial class TableServerTests : IAsyncDisposable
{
    private readonly HostedTables _hosted = new(recording: true);
    private readonly TableRegistry _registry;
    private readonly Clock _clock = new();
    private readonly CancellationTokenSource _stopping = new();
    private readonly HttpClient _client = new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false });
    private TableServer? _server;
    private AccountApi? _accounts;
    private Task? _serving;

    public TableServerTests()
    {
        _registry = _hosted.Registry();
    }

    public async ValueTask DisposeAsync()
    {
        await _stopping.CancelAsync();
        if (_serving is not null)
        {
            await Task.WhenAny(_serving);
        }

        _server?.Dispose();
        _client.Dispose();
        _registry.Dispose();
        _hosted.Dispose();
        _stopping.Dispose();
    }

    [Fact]
    public async Task A_seat_token_reaches_its_own_table_s_seat_and_no_other()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var first = await Opened();
        var second = await Opened();

        var answer = await Get($"{url}api/seat/player1", second.Seats[0].Token);

        answer.StatusCode.ShouldBe(HttpStatusCode.OK);
        var seat = await answer.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        seat.GetProperty("seat").GetString().ShouldBe("player1");
        seat.GetProperty("board").GetProperty("matchId").GetString().ShouldBe(second.Session.MatchId.ToString());
        seat.GetProperty("board").GetProperty("matchId").GetString().ShouldNotBe(first.Session.MatchId.ToString());
    }

    [Fact]
    public async Task An_ordinary_visit_opens_the_player_lobby_and_existing_seat_links_still_open_the_game()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var lobby = await Get(url, token: null);
        (await lobby.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldContain("lobby.js");
        var game = await Get($"{url}?player1=invitation", token: null);
        (await game.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldContain("table.js");
        (await Get($"{url}play", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await Get($"{url}api/lobby", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await Get($"{url}api/tables", token: null)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("arena", "battle")]
    [InlineData("arena-lab", "battle-lab")]
    public async Task Existing_bookmarks_reach_the_renamed_page_with_their_query(string previous, string current)
    {
        var url = Serve(OperatorGate.BehindPlatform());
        const string query = "?player1=held%2Bseat&table=one";
        using var redirect = await Get($"{url}{previous}{query}", token: null);
        redirect.StatusCode.ShouldBe(HttpStatusCode.SeeOther);
        redirect.Headers.Location!.OriginalString.ShouldBe($"/{current}{query}");
        using var page = await Get($"{url}{current}{query}", token: null);
        page.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await page.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldContain("Downfall Instinct");
    }

    /// <summary>The stream of a table's changes (ADR 0119): what it says first, what it says on a change, and under whose token.</summary>
    [Fact]
    public async Task A_seat_streams_its_table_s_changes_as_they_happen()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        // Two people: the first reaching their seat begins nothing, so the version moves only when this test moves it.
        var table = await Opened(HostedTables.TwoPeople);
        var token = table.Seats[0].Token;
        using var request = new HttpRequestMessage(HttpMethod.Get, $"{url}api/seat/player1/events");
        request.Headers.Add(TableApi.TokenHeader, token);

        using var answer = await _client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, TestContext.Current.CancellationToken);

        answer.StatusCode.ShouldBe(HttpStatusCode.OK);
        answer.Content.Headers.ContentType!.MediaType.ShouldBe("text/event-stream");
        using var reader = new StreamReader(await answer.Content.ReadAsStreamAsync(TestContext.Current.CancellationToken));
        (await Event(reader)).ShouldBe(("ready", table.Api.Changes.Version));
        var before = table.Api.Changes.Version;

        table.Api.Changes.Bump();

        (await Event(reader)).ShouldBe(("changed", before + 1));
        (await Get($"{url}api/seat/player1/events", table.Pilot.Token)).StatusCode.ShouldBe(HttpStatusCode.Forbidden, "a pilot's token is not a seat's");
        (await Get($"{url}api/seat/player2/events", token)).StatusCode.ShouldBe(HttpStatusCode.Forbidden, "the other seat's stream is not this token's");
    }

    /// <summary>What moves the version: a person reaching the seat, which begins the match and asks the first question; and the lobby's leave.</summary>
    [Fact]
    public async Task Reaching_a_seat_and_leaving_it_change_the_table()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var table = await Opened();
        var before = table.Api.Changes.Version;

        (await Get($"{url}api/seat/player1", table.Seats[0].Token)).StatusCode.ShouldBe(HttpStatusCode.OK);

        await Task.Delay(100, TestContext.Current.CancellationToken);
        table.Api.Changes.Version.ShouldBeGreaterThan(before, "the person arrived, the match began, and the seat was asked its first question");
    }

    /// <summary>One event off the stream: its name and the version it carries, past any keep-alive comment.</summary>
    private static async Task<(string Name, long Version)> Event(StreamReader reader)
    {
        string? name = null;
        long version = -1;
        var read = reader.ReadLineAsync(TestContext.Current.CancellationToken).AsTask();
        while (await read.WaitAsync(TimeSpan.FromSeconds(10), TestContext.Current.CancellationToken) is { } line)
        {
            if (line.StartsWith("event: ", StringComparison.Ordinal))
            {
                name = line["event: ".Length..];
            }
            else if (line.StartsWith("data: ", StringComparison.Ordinal))
            {
                version = long.Parse(line["data: ".Length..], System.Globalization.CultureInfo.InvariantCulture);
            }
            else if (line.Length == 0 && name is not null)
            {
                return (name, version);
            }

            read = reader.ReadLineAsync(TestContext.Current.CancellationToken).AsTask();
        }

        throw new InvalidOperationException("The stream ended before an event.");
    }

    [Fact]
    public async Task A_token_no_table_holds_is_refused_as_a_missing_one()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        await Opened();

        (await Get($"{url}api/seat/player1", "nobody-s-token")).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await Get($"{url}api/session", token: null)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task A_pilot_token_reaches_its_table_s_pilot_and_not_a_seat()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var table = await Opened();

        (await Get($"{url}api/pilot", table.Pilot.Token)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await Get($"{url}api/seat/player1", table.Pilot.Token)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Behind_the_platform_the_lobby_reads_the_stamped_principal_and_nothing_else()
    {
        var url = Serve(OperatorGate.BehindPlatform());

        (await Get($"{url}api/tables", token: null)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{url}api/tables");
        request.Headers.Add(OperatorGate.PrincipalHeader, "mark@example.test");
        request.Content = JsonContent.Create(new { player1 = "person", player2 = "greedy" });
        var opened = await _client.SendAsync(request, TestContext.Current.CancellationToken);

        opened.StatusCode.ShouldBe(HttpStatusCode.Created);
        _registry.HeldTables().Count.ShouldBe(1);
    }

    [Fact]
    public async Task Feedback_sent_from_a_seat_as_the_page_sends_it_is_kept_and_a_host_keeping_none_has_no_route()
    {
        var store = new Infrastructure.FeedbackBox.FileFeedbackStore(Path.Combine(_hosted.RunsDirectory, "..", $"feedback-{Guid.NewGuid():N}"));
        using var writes = new Application.FeedbackBox.FeedbackWrites();
        var desk = new Application.FeedbackBox.SendFeedback(store, new Application.FeedbackBox.GuestAddresses(), writes, _clock);
        var url = Serve(OperatorGate.BehindPlatform(), feedback: new FeedbackApi(desk, new Application.FeedbackBox.AskFeedbackMuted(new Application.FeedbackBox.FeedbackMutes(null), _clock), _registry));
        var table = await Opened();

        using var request = new HttpRequestMessage(HttpMethod.Post, $"{url}api/feedback");
        request.Headers.Add(TableApi.TokenHeader, table.Seats[0].Token);
        request.Content = JsonContent.Create(new { kind = "idea", where = "battle", problem = "I wanted to see the last round again." });
        var kept = await _client.SendAsync(request, TestContext.Current.CancellationToken);

        kept.StatusCode.ShouldBe(HttpStatusCode.Created);
        (await store.IdsAsync(TestContext.Current.CancellationToken)).Count.ShouldBe(1);
        Directory.Delete(store.Directory, recursive: true);
    }

    [Fact]
    public async Task While_the_tables_are_being_rebuilt_a_page_asking_whether_its_seat_is_muted_is_still_answered()
    {
        var store = new Infrastructure.FeedbackBox.FileFeedbackStore(Path.Combine(_hosted.RunsDirectory, "..", $"feedback-{Guid.NewGuid():N}"));
        using var writes = new Application.FeedbackBox.FeedbackWrites();
        var desk = new Application.FeedbackBox.SendFeedback(store, new Application.FeedbackBox.GuestAddresses(), writes, _clock, new Application.FeedbackBox.FeedbackMutes(null));
        var url = Serve(OperatorGate.BehindPlatform(), feedback: new FeedbackApi(desk, new Application.FeedbackBox.AskFeedbackMuted(new Application.FeedbackBox.FeedbackMutes(null), _clock), _registry));
        _server!.Starting = true;

        var asked = await Get($"{url}api/feedback", "a-token-of-a-table-not-rebuilt-yet");

        asked.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task A_host_that_keeps_no_feedback_has_no_feedback_route()
    {
        var url = Serve(OperatorGate.BehindPlatform());

        using var content = JsonContent.Create(new { kind = "idea" });
        (await _client.PostAsync($"{url}api/feedback", content, TestContext.Current.CancellationToken)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    /// <summary>A close is a write, and the page sends it the way the same-origin fence takes a write.</summary>
    [Fact]
    public async Task A_close_sent_as_the_page_sends_it_takes_the_table_off_the_host()
    {
        var url = Serve(OperatorGate.WithToken("op-token"));
        var table = await Opened();

        using var request = new HttpRequestMessage(HttpMethod.Delete, $"{url}api/tables/{table.Id}");
        request.Headers.Add(TableApi.TokenHeader, "op-token");
        request.Content = JsonContent.Create(new { });
        var closed = await _client.SendAsync(request, TestContext.Current.CancellationToken);

        closed.StatusCode.ShouldBe(HttpStatusCode.NoContent);
        _registry.Held(table.Id).ShouldBeNull();
        (await Get($"{url}api/seat/player1", table.Seats[0].Token)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task The_session_page_names_one_table_and_is_served_once_it_is_written()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var playing = await Opened();
        var finished = await Opened(HostedTables.Bots);
        await finished.Session.Outcome.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await Finished(finished);

        (await Get($"{url}session/{finished.Id}", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await Get($"{url}session/{playing.Id}", token: null)).StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await Get($"{url}session/nowhere", token: null)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    /// <summary>
    /// Reading a finished session counts as being at the table: the hour it is kept for runs from its last
    /// reader, so a session page someone keeps open is not swept from under them.
    /// </summary>
    [Fact]
    public async Task Reading_a_session_keeps_its_table_from_being_let_go_of()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var finished = await Opened(HostedTables.Bots);
        await finished.Session.Outcome.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await Finished(finished);
        _clock.Now = finished.CreatedAt + TableRegistry.FinishedFor - TimeSpan.FromMinutes(10);
        (await Get($"{url}session/{finished.Id}", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);

        _clock.Now = finished.CreatedAt + TableRegistry.FinishedFor + TimeSpan.FromMinutes(10);

        // Any request sweeps; this one is a stranger's, which is as good a sweep as any.
        (await Get($"{url}api/session", token: null)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        _registry.Held(finished.Id).ShouldNotBeNull("it was read twenty minutes ago, not an hour ago");
        (await Get($"{url}session/{finished.Id}", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    /// <summary>
    /// On a host the hourly job tends (ADR 0162), a request still lets go of the finished tables this process holds,
    /// and closes no table it does not hold: that is the job's.
    /// </summary>
    [Fact]
    public async Task On_a_host_a_job_tends_a_request_lets_go_of_what_it_holds_and_closes_nothing_else()
    {
        var url = Serve(OperatorGate.BehindPlatform(), tended: true);
        var finished = await Opened(HostedTables.Bots);
        await finished.Session.Outcome.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await Finished(finished);
        var elsewhere = await NeverBegunElsewhereAsync();
        _clock.Now = elsewhere.CreatedAt + TableRegistry.NeverBegunFor + TableRegistry.FinishedFor;

        (await Get($"{url}index.html", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);

        // The page itself is served before the sweep; the next request finds the table gone.
        (await Get($"{url}api/session", token: null)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        _registry.Held(finished.Id).ShouldBeNull();
        (await _hosted.Stored!.RecordAsync(elsewhere.Id, TestContext.Current.CancellationToken)).ShouldNotBeNull().Status.ShouldBe(TableRecord.Open, "closing it is the job's");
    }

    /// <summary>A table another process opened and wrote down, nobody came to, and nobody here holds.</summary>
    private async Task<PlayedTable> NeverBegunElsewhereAsync()
    {
        using var other = _hosted.Registry();
        var table = await _hosted.Composer.ComposeAsync(HostedTables.OnePerson, TestContext.Current.CancellationToken);
        using (var place = (await other.ReserveAsync(TestContext.Current.CancellationToken)).ShouldNotBeNull())
        {
            await other.AddAsync(table, place, TestContext.Current.CancellationToken);
        }

        await table.RecordAsync(TestContext.Current.CancellationToken);
        return table;
    }

    /// <summary>
    /// A seat of a void match is told why its match ended (ADR 0163), with 410 rather than a seat it lost; a key that
    /// names the table and no seat of it learns nothing more than before.
    /// </summary>
    [Fact]
    public async Task A_seat_of_a_void_match_is_told_it_ended_and_a_stranger_is_not()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var table = await Opened(HostedTables.OnePerson);
        await table.RecordAsync(TestContext.Current.CancellationToken);
        _registry.LetGo(table.Id).ShouldBeTrue();
        var record = (await _hosted.Stored!.RecordAsync(table.Id, TestContext.Current.CancellationToken)).ShouldNotBeNull();
        await new FileArtifactStore(_hosted.RunsDirectory).Writer(table.Id)
            .WriteJsonAsync(TableRecord.File, record with { Status = TableRecord.Closed, Void = true }, TestContext.Current.CancellationToken);

        var seat = await Get($"{url}api/seat/player1", table.Seats[0].Token);
        var stranger = await Get($"{url}api/seat/player1", TableKeys.For(table.Id));

        seat.StatusCode.ShouldBe(HttpStatusCode.Gone);
        var said = JsonDocument.Parse(await seat.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
        said.GetProperty("error").GetString().ShouldBe("Table.Void");
        said.GetProperty("message").GetString().ShouldBe(TableComposer.VoidNotice);
        stranger.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    /// <summary>A host whose lobby nobody opens still lets go: any request sweeps, by the host's clock.</summary>
    [Fact]
    public async Task Any_request_lets_go_of_a_table_nobody_has_been_at_for_long_enough()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var finished = await Opened(HostedTables.Bots);
        await finished.Session.Outcome.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await Finished(finished);
        _clock.Now = finished.CreatedAt + TableRegistry.FinishedFor + TableRegistry.SweepEvery;

        (await Get($"{url}index.html", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);

        // The page itself is served before the sweep; the next request finds the table gone.
        (await Get($"{url}api/session", token: null)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        _registry.Held(finished.Id).ShouldBeNull();
    }

    /// <summary>The operator's page moved; a link printed before it did still arrives, token and all.</summary>
    [Fact]
    public async Task The_former_lobby_address_sends_the_operator_to_the_admin_panel_with_their_token()
    {
        var url = Serve(OperatorGate.WithToken("op-token"));

        var moved = await Get($"{url}lobby?token=op-token", token: null);

        moved.StatusCode.ShouldBe(HttpStatusCode.SeeOther);
        moved.Headers.Location.ShouldNotBeNull().ToString().ShouldBe("/admin?token=op-token");
        (await Get($"{url}admin", token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    /// <summary>
    /// A session whose table this process no longer has is read from the store: the replica that played it
    /// is gone, and the run is what survives (ADR 0080).
    /// </summary>
    [Fact]
    public async Task A_session_this_host_no_longer_holds_is_served_from_the_store()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var finished = await Opened(HostedTables.Bots);
        await finished.Session.Outcome.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await Finished(finished);
        (await _registry.RemoveAsync(finished.Id, TestContext.Current.CancellationToken)).ShouldBeTrue();

        var page = await Get($"{url}session/{finished.Id}", token: null);

        page.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await page.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldContain("manifest.json");
        (await Get($"{url}session/no-such-session", token: null)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    /// <summary>
    /// A table's record that exists and cannot be parsed shows nothing about the game, so its stored trace, which
    /// holds both seats' boards, is refused (#815); a record that is missing is a run from before ADR 0091 and is served.
    /// </summary>
    [Theory]
    [InlineData(true, HttpStatusCode.Conflict)]
    [InlineData(false, HttpStatusCode.OK)]
    public async Task A_stored_session_whose_record_cannot_be_parsed_is_refused_and_a_missing_one_is_served(bool unparseable, HttpStatusCode expected)
    {
        var url = Serve(OperatorGate.BehindPlatform());
        var finished = await Opened(HostedTables.Bots);
        await finished.Session.Outcome.WaitAsync(TimeSpan.FromSeconds(30), TestContext.Current.CancellationToken);
        await Finished(finished);
        (await _registry.RemoveAsync(finished.Id, TestContext.Current.CancellationToken)).ShouldBeTrue();
        var record = Path.Combine(_hosted.RunsDirectory, finished.Id, TableRecord.File);
        if (unparseable)
        {
            await File.WriteAllTextAsync(record, "{ not a record", TestContext.Current.CancellationToken);
        }
        else
        {
            File.Delete(record);
        }

        var page = await Get($"{url}session/{finished.Id}", token: null);

        page.StatusCode.ShouldBe(expected);
        if (unparseable)
        {
            (await page.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldContain("record cannot be read");
        }
    }

    /// <summary>A session the store cannot find is a 404 in a fixed sentence: the store's words carry the host's paths (#786).</summary>
    [Fact]
    public async Task A_session_the_store_cannot_find_is_not_found_without_the_host_s_paths()
    {
        var directory = Path.Combine(Path.GetTempPath(), $"runs-{Guid.NewGuid():N}");
        var refusing = new RecordRefused(new FileArtifactStore(directory), "manifest.json")
        {
            ReadsRefused = true,
            Failure = () => new FileNotFoundException("Could not find file '/app/secret/runs/manifest.json'."),
        };
        var url = Serve(OperatorGate.BehindPlatform(), stored: new StoredSessions(refusing));

        var page = await Get($"{url}session/no-such-session", token: null);

        page.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        var said = await page.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        said.ShouldNotContain("secret", Case.Insensitive);
        said.ShouldNotContain(directory);
    }

    /// <summary>
    /// A seat of a table an earlier host left open answers here: the host picks the table up from its record at the
    /// request that names it (ADR 0159, ADR 0161), and a page coming back finds its game rather than a refusal.
    /// </summary>
    [Fact]
    public async Task A_seat_of_a_table_an_earlier_host_left_open_answers_at_this_one()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        PlayedTable table;
        using (var earlier = _hosted.Registry())
        {
            using var place = (await earlier.ReserveAsync(TestContext.Current.CancellationToken)).ShouldNotBeNull();
            table = await _hosted.Composer.ComposeAsync(HostedTables.OnePerson, TestContext.Current.CancellationToken);
            await earlier.AddAsync(table, place, TestContext.Current.CancellationToken);
            await table.RecordAsync(TestContext.Current.CancellationToken);
        }

        var answer = await Get($"{url}api/seat/player1", table.Seats[0].Token);

        answer.StatusCode.ShouldBe(HttpStatusCode.OK);
        _registry.Held(table.Id).ShouldNotBeNull();
    }

    /// <summary>On a host where players sign in, a seat answers its own account only, and the first to reach an unowned one signed in owns it (ADR 0122).</summary>
    [Fact]
    public async Task A_seat_answers_only_the_account_it_belongs_to()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-accounts-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var table = await Opened();
            var seat = $"{url}api/seat/player1";
            var mark = await SignInAsync(url, "MarkF");
            var bastien = await SignInAsync(url, "bastien");

            (await Get(seat, table.Seats[0].Token)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
            (await Get(seat, table.Seats[0].Token, mark)).StatusCode.ShouldBe(HttpStatusCode.OK);
            (await Get(seat, table.Seats[0].Token, bastien)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
            (await Get(seat, table.Seats[0].Token, mark)).StatusCode.ShouldBe(HttpStatusCode.OK);
            table.Seats[0].Account.ShouldNotBeNull();
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    /// <summary>The address a sign-in came from reaches the count of its sign-ins (#1193): one spent address leaves the others theirs.</summary>
    [Fact]
    public async Task The_host_counts_sign_ins_by_the_address_each_came_from()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-accounts-{Guid.CreateVersion7():N}");
        try
        {
            var refusing = new Refusing();
            var url = await ServeWithAccountsAsync(root, refusing);
            for (var posted = 0; posted < SignInAttempts.PerAddress; posted++)
            {
                (await PostSignInAsync(url, "203.0.113.7")).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
            }

            var spent = await PostSignInAsync(url, "203.0.113.7");
            var other = await PostSignInAsync(url, "198.51.100.4");

            spent.StatusCode.ShouldBe(HttpStatusCode.TooManyRequests);
            spent.Headers.RetryAfter.ShouldNotBeNull();
            other.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
            refusing.Asked.ShouldBe(SignInAttempts.PerAddress + 1, "the spent address's sixth post never reached the provider");
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    /// <summary>The minute's sign-in counts are said on the first request after it, whatever its route (#1171).</summary>
    [Fact]
    public async Task The_host_says_the_minute_s_sign_in_counts_on_the_next_request_of_any_route()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-accounts-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var said = new List<string>();
            _accounts!.Said = said.Add;
            await SignInAsync(url, "MarkF");
            said.ShouldBeEmpty();
            _clock.Now += SignInCounts.Every;

            (await Get(url, token: null)).StatusCode.ShouldBe(HttpStatusCode.OK);

            said.ShouldBe(["  Sign-ins (dev): 1 started, 1 finished, 0 refused, 0 unavailable, 0 limited."]);
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    /// <summary>A host that stops says the counts its minute had not said yet: the table scales to zero after a quiet minute.</summary>
    [Fact]
    public async Task A_host_that_stops_says_the_sign_in_counts_it_still_holds()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-accounts-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var said = new List<string>();
            _accounts!.Said = said.Add;
            await SignInAsync(url, "MarkF");

            await _stopping.CancelAsync();
            await _serving!;

            said.ShouldBe(["  Sign-ins (dev): 1 started, 1 finished, 0 refused, 0 unavailable, 0 limited."]);
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    private async Task<HttpResponseMessage> PostSignInAsync(string url, string address)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{url}api/account/refusing");
        request.Content = new StringContent("""{"code":"x"}""", System.Text.Encoding.UTF8, "application/json");
        request.Headers.Add("X-Forwarded-For", address);
        return await _client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    private async Task<string> ServeWithAccountsAsync(string root, Application.Accounts.Ports.ISignInProvider? provider = null)
    {
        var store = new Infrastructure.Accounts.FileAccountStore(root);
        var accounts = new AccountApi(
            new Application.Accounts.AccountRegistry(store, _clock),
            new AccountSessions(await store.SessionKeyAsync(TestContext.Current.CancellationToken), _clock),
            provider is null ? AccountsMode.Development : AccountsMode.SignIn,
            provider is null ? null : [provider]);
        _accounts = accounts;
        var admin = new AdminApi(_registry, _hosted.Composer, OperatorGate.BehindPlatform(), _clock, "Rules 2 creatures (a test)", _hosted.Stored) { Accounts = accounts };
        _server = new TableServer(HttpHost.Loopback, FreePort(), _registry, new TableFiles(Path.Combine(AppContext.BaseDirectory, "table")), admin, _clock, _hosted.Stored, accounts);
        _serving = _server.RunAsync(_stopping.Token);
        return _server.Url;
    }

    /// <summary>
    /// The lobby says who is signed in from its first paint (docs/tabletop/slow-network-invitation-plan.md, G1): the host
    /// reads the session cookie by its signature and its age, with no store read, and stamps the page.
    /// </summary>
    [Theory]
    [InlineData("")]
    [InlineData("lobby")]
    [InlineData("lobby?next=/j/abcd")]
    [InlineData("lobby?rematch=bot")]
    public async Task The_lobby_says_out_to_a_visitor_with_no_session(string page)
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);

            var answer = await Get(url + page, token: null);

            (await MarkOfAsync(answer)).ShouldBe("out");
            answer.Headers.Vary.ToList().ShouldBe(["Accept-Encoding", "Cookie"]);
            answer.Headers.CacheControl!.Private.ShouldBeTrue();
            answer.Headers.CacheControl.NoCache.ShouldBeTrue();
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Theory]
    [InlineData("")]
    [InlineData("lobby")]
    [InlineData("lobby?next=/j/abcd")]
    [InlineData("lobby?rematch=bot")]
    public async Task The_lobby_says_in_to_a_player_with_a_fresh_session(string page)
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");

            (await MarkOfAsync(await Get(url + page, token: null, cookie))).ShouldBe("in");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_session_with_a_forged_signature_reads_out()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");
            var forged = cookie[..^4] + (cookie.EndsWith("AAAA", StringComparison.Ordinal) ? "BBBB" : "AAAA");

            var answer = await Get(url + "lobby", token: null, forged);

            (await MarkOfAsync(answer)).ShouldBe("out");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_cookie_this_host_never_signed_reads_out()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);

            var answer = await Get(url + "lobby", token: null, $"{AccountSessions.Cookie}=s1.nobody.1.0.abc");

            (await MarkOfAsync(answer)).ShouldBe("out");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_session_past_its_lifetime_reads_out()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");
            _clock.Now += AccountSessions.Lifetime;

            var answer = await Get(url + "lobby", token: null, cookie);

            (await MarkOfAsync(answer)).ShouldBe("out");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_guest_session_reads_in()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            using var none = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
            var made = await _client.PostAsync($"{url}api/account/guest", none, TestContext.Current.CancellationToken);
            made.StatusCode.ShouldBe(HttpStatusCode.OK);
            var guest = made.Headers.GetValues("Set-Cookie").Single().Split(';')[0];

            var answer = await Get(url + "lobby", token: null, guest);

            (await MarkOfAsync(answer)).ShouldBe("in", "the mark says a session exists; /api/me says it is a guest's");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_copy_of_one_mark_is_not_answered_304_once_the_player_signed_in()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var signedOutTag = (await Get(url + "lobby", token: null)).Headers.ETag!.Tag;
            var cookie = await SignInAsync(url, "bastien");
            using var asked = new HttpRequestMessage(HttpMethod.Get, url + "lobby");
            asked.Headers.Add("Cookie", cookie);
            asked.Headers.TryAddWithoutValidation("If-None-Match", signedOutTag);

            var answer = await _client.SendAsync(asked, TestContext.Current.CancellationToken);

            (await MarkOfAsync(answer)).ShouldBe("in");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_copy_of_the_same_mark_is_answered_304()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");
            var signedInTag = (await Get(url + "lobby", token: null, cookie)).Headers.ETag!.Tag;
            using var asked = new HttpRequestMessage(HttpMethod.Get, url + "lobby");
            asked.Headers.Add("Cookie", cookie);
            asked.Headers.TryAddWithoutValidation("If-None-Match", signedInTag);

            var answer = await _client.SendAsync(asked, TestContext.Current.CancellationToken);

            answer.StatusCode.ShouldBe(HttpStatusCode.NotModified);
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task The_page_reads_a_session_due_for_renewal_without_renewing_it()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");
            _clock.Now += AccountSessions.RenewAfter + TimeSpan.FromHours(1);

            var answer = await Get(url + "lobby", token: null, cookie);

            (await MarkOfAsync(answer)).ShouldBe("in");
            answer.Headers.Contains("Set-Cookie").ShouldBeFalse("only /api/me renews a session");
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_session_whose_generation_was_raised_reads_in_until_the_host_is_asked()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");
            using (var everywhere = new HttpRequestMessage(HttpMethod.Post, $"{url}api/account/signout"))
            {
                everywhere.Headers.Add("Cookie", cookie);
                everywhere.Content = new StringContent("""{"everywhere":true}""", System.Text.Encoding.UTF8, "application/json");
                (await _client.SendAsync(everywhere, TestContext.Current.CancellationToken)).StatusCode.ShouldBe(HttpStatusCode.OK);
            }

            (await MarkOfAsync(await Get(url + "lobby", token: null, cookie))).ShouldBe("in", "the mark reads no store: /api/me is the last word");
            var me = await Get(url + "api/me", token: null, cookie);
            using var said = JsonDocument.Parse(await me.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
            said.RootElement.GetProperty("account").ValueKind.ShouldBe(JsonValueKind.Null);
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task A_host_without_accounts_serves_the_one_lobby_of_today()
    {
        var url = Serve(OperatorGate.BehindPlatform());

        var answer = await Get(url + "lobby", token: null);

        (await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldNotContain("data-session");
        answer.Headers.Vary.ToList().ShouldBe(["Accept-Encoding"]);
    }

    [Theory]
    [InlineData("battle")]
    [InlineData("rules")]
    [InlineData("play")]
    [InlineData("lobby.js")]
    public async Task Every_other_page_keeps_its_one_copy_for_a_signed_in_player(string page)
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-mark-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var cookie = await SignInAsync(url, "bastien");

            var answer = await Get(url + page, token: null, cookie);

            (await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).ShouldNotContain("data-session");
            answer.Headers.Vary.ToList().ShouldBe(["Accept-Encoding"]);
            answer.Headers.CacheControl!.Private.ShouldBeFalse();
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    private static async Task<string?> MarkOfAsync(HttpResponseMessage answer)
    {
        answer.StatusCode.ShouldBe(HttpStatusCode.OK);
        var page = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        var found = SessionMarkAttribute().Match(page);
        return found.Success ? found.Groups["mark"].Value : null;
    }

    [System.Text.RegularExpressions.GeneratedRegex("<html[^>]*\\sdata-session=\"(?<mark>[a-z]+)\"")]
    private static partial System.Text.RegularExpressions.Regex SessionMarkAttribute();

    /// <summary>Signs in by a typed name over the wire, and gives back the session cookie the host set.</summary>
    private async Task<string> SignInAsync(string url, string name)
    {
        using var content = new StringContent(JsonSerializer.Serialize(new { username = name }), System.Text.Encoding.UTF8, "application/json");
        var answer = await _client.PostAsync($"{url}api/account/dev", content, TestContext.Current.CancellationToken);
        answer.StatusCode.ShouldBe(HttpStatusCode.OK);
        var cookie = answer.Headers.GetValues("Set-Cookie").Single();
        cookie.ShouldContain("HttpOnly");
        return cookie.Split(';')[0];
    }

    /// <summary>
    /// The host's own guards answer a seat's page as the seat routes do, in JSON with a code (#1357): a line of text
    /// reads as a proxy's on the page, so a guard answering one would lose its sentence.
    /// </summary>
    [Fact]
    public async Task A_seat_refused_for_its_account_is_said_in_json_with_a_code()
    {
        var root = Path.Combine(Path.GetTempPath(), $"server-accounts-{Guid.CreateVersion7():N}");
        try
        {
            var url = await ServeWithAccountsAsync(root);
            var table = await Opened();
            var seat = $"{url}api/seat/player1";
            var mark = await SignInAsync(url, "MarkF");
            var bastien = await SignInAsync(url, "bastien");
            (await Get(seat, table.Seats[0].Token, mark)).StatusCode.ShouldBe(HttpStatusCode.OK);

            var nobody = await RefusalOfAsync(await Get(seat, table.Seats[0].Token));
            var another = await RefusalOfAsync(await Get(seat, table.Seats[0].Token, bastien));

            nobody.ShouldBe(new Refusal("Account.SignInRequired", "Sign in to play this seat: open the home page and continue with Google."));
            another.ShouldBe(new Refusal("Seat.AnotherAccount", "This seat belongs to another player."));
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    /// <summary>A seat asked for while the tables are rebuilt is told to wait in JSON, as every seat refusal is (#1357).</summary>
    [Fact]
    public async Task A_seat_asked_for_while_the_tables_are_rebuilt_is_told_to_wait_in_json()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        _server!.Starting = true;

        var seat = await RefusalOfAsync(await Get($"{url}api/seat/player1", "a-token-of-a-table-not-rebuilt-yet"));
        _server.Starting = false;
        var unknown = await RefusalOfAsync(await Get($"{url}api/seat/player1", "a-token-of-a-table-not-rebuilt-yet"));

        seat.ShouldBe(new Refusal("Host.Starting", "The game is starting: its tables are being rebuilt. Try again in a moment."));
        unknown.Error.ShouldBe("Seat.TokenRequired");
    }

    /// <summary>
    /// A host serves while it rebuilds the tables an earlier host left open, so the platform finds its port; a seat
    /// it does not hold yet is "try again", never "no such seat", which a page would read as a seat it lost.
    /// </summary>
    [Fact]
    public async Task While_the_tables_are_being_rebuilt_a_seat_not_back_yet_is_asked_to_wait_rather_than_refused()
    {
        var url = Serve(OperatorGate.BehindPlatform());
        _server!.Starting = true;

        var seat = await Get($"{url}api/seat/player1", "a-token-of-a-table-not-rebuilt-yet");
        using var resumeBody = new StringContent("""{"tokens":["a-token-of-a-table-not-rebuilt-yet"]}""", System.Text.Encoding.UTF8, "application/json");
        var resume = await _client.PostAsync($"{url}api/lobby/resume", resumeBody, TestContext.Current.CancellationToken);
        var listing = await Get($"{url}api/lobby", token: null);
        var page = await Get(url, token: null);
        var session = await Get($"{url}session/a-session-not-rebuilt-yet", token: null);

        seat.StatusCode.ShouldBe(HttpStatusCode.ServiceUnavailable);
        session.StatusCode.ShouldBe(HttpStatusCode.ServiceUnavailable);
        seat.Headers.RetryAfter.ShouldNotBeNull();
        resume.StatusCode.ShouldBe(HttpStatusCode.ServiceUnavailable);
        listing.StatusCode.ShouldBe(HttpStatusCode.OK);
        page.StatusCode.ShouldBe(HttpStatusCode.OK);

        _server.Starting = false;
        (await Get($"{url}api/seat/player1", "a-token-of-a-table-not-rebuilt-yet")).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    private string Serve(OperatorGate gate, bool tended = false, FeedbackApi? feedback = null, StoredSessions? stored = null)
    {
        var admin = new AdminApi(_registry, _hosted.Composer, gate, _clock, "Rules 2 creatures (a test)", _hosted.Stored);
        _server = new TableServer(HttpHost.Loopback, FreePort(), _registry, new TableFiles(Path.Combine(AppContext.BaseDirectory, "table")), admin, _clock, stored ?? _hosted.Stored) { Tended = tended, Feedback = feedback };
        _serving = _server.RunAsync(_stopping.Token);
        return _server.Url;
    }

    private async Task<PlayedTable> Opened(TableRequest? request = null)
    {
        using var place = (await _registry.ReserveAsync(TestContext.Current.CancellationToken)).ShouldNotBeNull();
        var table = await _hosted.Composer.ComposeAsync(request ?? HostedTables.OnePerson, TestContext.Current.CancellationToken);
        await _registry.AddAsync(table, place, TestContext.Current.CancellationToken);
        return table;
    }

    private static async Task<Refusal> RefusalOfAsync(HttpResponseMessage answer)
    {
        var body = await answer.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken);
        return Refusal.Of(new StudioResponse((int)answer.StatusCode, answer.Content.Headers.ContentType!.ToString(), body));
    }

    private Task<HttpResponseMessage> Get(string url, string? token, string? cookie = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        if (token is not null)
        {
            request.Headers.Add(TableApi.TokenHeader, token);
        }

        if (cookie is not null)
        {
            request.Headers.Add("Cookie", cookie);
        }

        return _client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    private static async Task Finished(PlayedTable table)
    {
        await Waits.UntilAsync(() => table.IsFinished, "the table finished", TestContext.Current.CancellationToken);

        table.IsFinished.ShouldBeTrue("the closing should have marked the table finished");
    }

    /// <summary>A port nothing else on this machine holds right now, asked of the machine rather than guessed.</summary>
    private static int FreePort()
    {
        using var probe = new TcpListener(IPAddress.Loopback, 0);
        probe.Start();
        return ((IPEndPoint)probe.LocalEndpoint).Port;
    }

    /// <summary>A provider that refuses every proof, and counts how often it was asked.</summary>
    private sealed class Refusing : Application.Accounts.Ports.ISignInProvider
    {
        private int _asked;

        public int Asked => _asked;

        public string Name => "refusing";

        public string? ClientId => null;

        public Task<Application.Accounts.ExternalIdentity?> SignInAsync(Application.Accounts.SignInProof proof, CancellationToken cancellationToken = default)
        {
            Interlocked.Increment(ref _asked);
            return Task.FromResult<Application.Accounts.ExternalIdentity?>(null);
        }
    }

    /// <summary>A clock a test moves, so a sweep is a fact rather than a wait.</summary>
    private sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UtcNow;

        public override DateTimeOffset GetUtcNow() => Now;
    }
}
