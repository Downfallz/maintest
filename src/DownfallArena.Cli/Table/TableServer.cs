using System.Net;
using DownfallArena.Application.Accounts;
using DownfallArena.Cli.Hosting;
using DownfallArena.Cli.Studio;
using DownfallArena.Infrastructure.Learning;

namespace DownfallArena.Cli.Table;

/// <summary>
/// The table's HTTP host: the pages, the admin panel, every table's API, and the short code a player types to reach
/// their seat. It binds the address it is given — the loopback one by default, the machine's own when the
/// players are two people passing a phone across a table (ADR 0054), and every interface in its container
/// (ADR 0080).
/// </summary>
/// <remarks>
/// <para>
/// Two fences, and they answer different attacks. The same-origin check refuses a request another page made
/// on the player's behalf, exactly as the studio's does, which is why it is the same one (ADR 0015,
/// <see cref="HttpHost.CrossSite" />). The seat token refuses a request that asks for a seat it does not
/// hold — the one that matters here, because hotseat puts both tokens in one browser and a leak would produce
/// a playtest that looks perfectly normal and is worthless. It is also the fence that holds when the host
/// leaves the loopback address, where the other one no longer says anything about who is on the network.
/// </para>
/// <para>
/// Which table a request is for is what its token says (ADR 0081): the registry finds the table a seat or
/// pilot token belongs to, and that table's API answers as it always did. The admin panel is the one set of
/// routes that reaches no table, and it is behind the operator's door instead.
/// </para>
/// </remarks>
internal sealed class TableServer : IDisposable
{
    private const string SessionPrefix = "/session/";

    private const string IfNoneMatch = "If-None-Match";

    /// <summary>Where the operator's page was before it was the admin panel; a link printed then still arrives.</summary>
    private const string FormerLobby = "/lobby";

    private readonly HttpHost _host;
    private readonly TableRegistry _registry;
    private readonly TableFiles _files;
    private readonly AdminApi _admin;
    private readonly StoredSessions? _stored;
    private readonly TimeProvider _clock;
    private readonly AccountApi? _accounts;
    private readonly LeaderboardApi? _leaderboard;
    private readonly StatsApi? _stats;
    private readonly FriendsApi? _friends;

    /// <param name="accounts">The players' sign-in (ADR 0122), or none for a host with accounts off.</param>
    /// <param name="stored">The host's store, read for a session page whose table this process no longer has; none for a host that records nothing.</param>
    public TableServer(string address, int port, TableRegistry registry, TableFiles files, AdminApi admin, TimeProvider clock, StoredSessions? stored = null, AccountApi? accounts = null, LeaderboardApi? leaderboard = null, FriendsApi? friends = null, StatsApi? stats = null)
    {
        ArgumentNullException.ThrowIfNull(registry);
        ArgumentNullException.ThrowIfNull(files);
        ArgumentNullException.ThrowIfNull(admin);
        ArgumentNullException.ThrowIfNull(clock);

        _registry = registry;
        _files = files;
        _admin = admin;
        _stored = stored;
        _clock = clock;
        _accounts = accounts;
        _friends = friends;
        _leaderboard = leaderboard;
        _stats = stats;
        _host = new HttpHost(address, port, AnswerAsync);
    }

    public string Url => _host.Url;

    /// <summary>
    /// Whether a job tends this host's tables (ADR 0162, <c>--tended</c>): a request then lets go of the tables this
    /// process holds that nobody is at, and leaves closing the ones that never began to the job.
    /// </summary>
    public bool Tended { get; init; }

    /// <summary>A player's side of the match scenarios (ADR 0179), on a host that keeps them and signs players in.</summary>
    public ScenariosApi? Scenarios { get; init; }

    /// <summary>Where players send bug reports and ideas (ADR 0189), on a host that keeps them.</summary>
    public FeedbackApi? Feedback { get; init; }

    /// <summary>The scenarios being practised in this process, found by their seats' tokens.</summary>
    public ScenarioPractices? Practices { get; init; }

    /// <summary>
    /// Whether the host is still rebuilding the tables an earlier host left open (ADR 0091). It serves from the
    /// first moment, because a platform that waits for the port to answer gives up after a minute and a host with
    /// many records to replay takes longer (ADR 0080); but while this is true a request for a table it does not
    /// hold yet is "try again in a moment", never "no such seat", which a page would read as a seat it lost.
    /// </summary>
    public bool Starting
    {
        get => Volatile.Read(ref _starting);
        set => Volatile.Write(ref _starting, value);
    }

    private bool _starting;

    /// <summary>Whether only this machine can reach the table, which is a thing its players are told.</summary>
    public bool IsLoopback => _host.IsLoopback;

    /// <summary>Serves until stopped, then says the sign-in counts the minute had not said yet (#1171).</summary>
    public async Task RunAsync(CancellationToken cancellationToken)
    {
        try
        {
            await _host.RunAsync(cancellationToken);
        }
        finally
        {
            _accounts?.SayCounts();
        }
    }

    public void Dispose() => _host.Dispose();

    /// <summary>
    /// The finished session in the viewer, the way the studio serves a run (ADR 0015). It carries the trace,
    /// which holds both seats' boards on purpose — so it is served only once the match has an outcome. During
    /// a session it is a refusal and not a filtered page: a page that shows one seat what the other one chose
    /// produces a playtest that looks perfectly normal and is worthless (ADR 0054).
    /// </summary>
    /// <remarks>
    /// It carries no seat token. The page is the whole session and belongs to both players, the host binds one
    /// address they are both at, and there is nothing left to hide once the match is decided.
    /// </remarks>
    private async Task<StudioResponse> SessionPageAsync(string id)
    {
        if (_registry.Held(id) is not { } table)
        {
            // A table nobody holds here is read off the store, unless its record says it is still open: its stored
            // trace holds both seats' boards, and it is served once the table ends. Picking it up only to refuse
            // the page would replay a match for nothing.
            if (Starting)
            {
                return StartingUp();
            }

            return await RefusedStoredAsync(id) is { } refusal
                ? PageRefused(409, refusal)
                : await StoredSessionPageAsync(id);
        }

        // Somebody reading the session is somebody at the table: the hour a finished table is kept for is
        // measured from its last reader, not from its last tap.
        table.Touch(_clock.GetUtcNow());

        if (table.Run is not { } run)
        {
            return PageRefused(404, "This table is not recording a session.");
        }

        if (!table.Api.IsDecided)
        {
            return PageRefused(409, "The session is still being played. Its trace carries both seats' boards, so it is served once the match has an outcome.");
        }

        // Decided is not the same as written down. The host closes the dataset after the outcome, and a page
        // served in that window would show a run whose manifest still says it played nothing.
        if (!run.IsClosed)
        {
            return PageRefused(409, "The session has just ended and is still being written. Ask again in a moment.");
        }

        try
        {
            var artifacts = await run.ArtifactsAsync();
            return artifacts.Count == 0
                ? PageRefused(404, $"Session '{id}' has no artifact to show.")
                : StudioResponse.OfText(200, StudioResponse.Html, ViewerPage.Render(StudioHost.ViewerDirectory, id, artifacts));
        }
        catch (Exception exception) when (exception is ArgumentException or DirectoryNotFoundException or FileNotFoundException or InvalidDataException)
        {
            return Unread(id, exception, $"Session '{id}' has no artifact to show.");
        }
    }

    /// <summary>
    /// Why a run's stored trace is not served, or null when it is: its record says its table is open, or it exists and
    /// cannot be read to say it is not (#815). A missing record is a run from before ADR 0091, with no table to protect.
    /// </summary>
    private async Task<string?> RefusedStoredAsync(string id)
    {
        const string UnderWay = "The session is still being played. Its trace carries both seats' boards, so it is served once the match has an outcome.";
        const string Unread = "This session's record cannot be read, so nothing shows its match is over. Its trace carries both seats' boards, so it is not served.";
        if (_stored is not { } stored || !TableKeys.IsTableId(id))
        {
            return null;
        }

        try
        {
            var read = await stored.ReadRecordAsync(id);
            if (read.Unparseable)
            {
                return Unread;
            }

            return read.Record is { Status: TableRecord.Open } ? UnderWay : null;
        }
        catch (Exception failure) when (TableLoader.Refuses(failure) || TableRegistry.StoreFails(failure))
        {
            return Unread;
        }
    }

    /// <summary>
    /// A session this process no longer holds, read from the store: the replica that played it is gone
    /// (ADR 0080) or the table was let go of, and the run is what survives. Nothing live is being protected
    /// here -- there is no match in memory to leak a seat of -- so what the store has is what is shown, a
    /// partial trace included.
    /// </summary>
    private async Task<StudioResponse> StoredSessionPageAsync(string id)
    {
        if (_stored is not { } stored || id.Length == 0 || id.Contains('/', StringComparison.Ordinal) || id.Contains('\\', StringComparison.Ordinal) || id == "." || id == "..")
        {
            return PageRefused(404, $"No session '{id}' is recorded.");
        }

        try
        {
            var artifacts = await stored.ArtifactsAsync(id);
            return artifacts.Count == 0
                ? PageRefused(404, $"No session '{id}' is recorded.")
                : StudioResponse.OfText(200, StudioResponse.Html, ViewerPage.Render(StudioHost.ViewerDirectory, id, artifacts));
        }
        catch (Exception exception) when (exception is ArgumentException or DirectoryNotFoundException or FileNotFoundException or InvalidDataException)
        {
            return Unread(id, exception, $"No session '{id}' is recorded.");
        }
    }

    /// <summary>
    /// A session page whose files could not be read: a 404 in a fixed sentence, as the exception's words carry the
    /// host's paths; they go to the console, on one line (#786).
    /// </summary>
    private static StudioResponse Unread(string id, Exception exception, string said)
    {
        Console.WriteLine($"  Session {id}: its page could not be read: {HttpHost.OneLine(exception)}");
        return PageRefused(404, said);
    }

    /// <summary>
    /// The lobby's page, stamped with who is signed in on a host that signs players in (slow-network invitation plan,
    /// G1), so the page can hold the sign-in's room from its first paint. A host without accounts serves its one copy.
    /// </summary>
    private StudioResponse Lobby(HttpListenerRequest request) => _files.Get(
        "/lobby",
        request.Headers[IfNoneMatch],
        request.Headers["Accept-Encoding"],
        _accounts?.PageMark(request.Cookies[AccountSessions.Cookie]?.Value));

    private async Task<StudioResponse> AnswerAsync(HttpListenerRequest request, string body)
    {
        // The minute's sign-in counts are said on any request after it, a page's file too, not only on the next sign-in (#1171).
        _accounts?.SayCountsIfDue();
        var path = request.Url?.AbsolutePath ?? "/";
        if (Starting && JoinCodes.Names(path))
        {
            return StartingUp();
        }

        if (JoinCodes.Names(path))
        {
            return await _registry.AnswerAsync(path);
        }

        // Old seat links keep working; an ordinary visit opens the player lobby.
        if (path == "/" && request.Url?.Query is not { Length: > 0 })
        {
            return Lobby(request);
        }

        // Bookmarks and invitations can carry seat capabilities in their query string.
        if (path is "/arena" or "/arena-lab")
        {
            var destination = path == "/arena" ? "/battle" : "/battle-lab";
            return StudioResponse.OfRedirect(destination + request.Url?.Query);
        }

        if (path == FormerLobby)
        {
            return request.Url?.Query.Contains("token=", StringComparison.Ordinal) == true
                ? StudioResponse.OfRedirect(AdminApi.Page + request.Url.Query)
                : Lobby(request);
        }

        if (!path.StartsWith("/api/", StringComparison.Ordinal) && !path.StartsWith(SessionPrefix, StringComparison.Ordinal))
        {
            return _files.Get(path, request.Headers[IfNoneMatch], request.Headers["Accept-Encoding"]);
        }

        // Both the API and the session page go behind the same-origin fence. The session page especially: it
        // carries the trace, so a page a player has open elsewhere must not be able to frame it and read the
        // half of the match its seat never saw. A top-level navigation sends `none` and is allowed; a frame on
        // another site sends `cross-site` and is not.
        var method = request.HttpMethod;
        if (HttpHost.CrossSite(request.Headers["Sec-Fetch-Site"], method, request.ContentType, "table") is { } refusal)
        {
            return refusal;
        }

        if (path.StartsWith(SessionPrefix, StringComparison.Ordinal))
        {
            return await SessionPageAsync(path[SessionPrefix.Length..].TrimEnd('/'));
        }

        // A host whose admin panel nobody opens still lets go of finished tables nobody reads and of tables
        // that never began and nobody came to (ADR 0115): any request may sweep, once a minute at most. On a host
        // a job tends, the job closes the tables that never began, and a request lets go of what this process
        // holds and nothing else (ADR 0162).
        var now = _clock.GetUtcNow();
        foreach (var gone in Tended ? _registry.LetGoOfIdleIfDue(now) : await _registry.SweepIfDueAsync(now))
        {
            Console.WriteLine($"  Session {gone} let go of: finished and unread, or never begun and nobody came.");
        }

        var account = new AccountRequest(request.Cookies[AccountSessions.Cookie]?.Value, Secure(request), RequestAddress.Of(request));
        var token = request.Headers[TableApi.TokenHeader];

        // A guest plays the tutorials and nothing else (ADR 0207): what it may call is a list, checked here before any
        // route answers, so a route added later is closed to guests until it is listed.
        if (await GuestRefusalAsync(method, path, token, account) is { } guestRefused)
        {
            return guestRefused;
        }

        if (AccountApi.Names(path))
        {
            return _accounts is null
                ? StudioResponse.OfProblem(404, AccountsOff, "Players do not sign in to this game (--accounts off).")
                : await _accounts.HandleAsync(method, path, body, account);
        }

        if (FriendsApi.Names(path))
        {
            return _friends is null
                ? StudioResponse.OfProblem(404, AccountsOff, "Players do not sign in to this game (--accounts off), so nobody has friends here.")
                : await _friends.HandleAsync(method, path, body, account);
        }

        if (LeaderboardApi.Names(path))
        {
            return _leaderboard is null
                ? StudioResponse.OfProblem(404, AccountsOff, "The game keeps no ladder: players do not sign in here (--accounts off).")
                : await _leaderboard.HandleAsync(method, account);
        }

        if (StatsApi.Names(path))
        {
            return _stats is null
                ? StudioResponse.OfProblem(404, AccountsOff, "The game keeps no statistics: players do not sign in here (--accounts off).")
                : await _stats.HandleAsync(method, account);
        }

        if (ScenariosApi.Names(path))
        {
            return Scenarios is null
                ? StudioResponse.OfProblem(404, "Scenarios.Off", "The game keeps no scenarios to practise: it records nothing, or players do not sign in here.")
                : await Scenarios.HandleAsync(method, path, account);
        }

        if (FeedbackApi.Names(path))
        {
            if (Feedback is null)
            {
                return StudioResponse.OfProblem(404, "Feedback.Off", "The game keeps no feedback: it records nothing.");
            }

            // A seat whose table is still being rebuilt would read as no seat at all. Asking whether one is muted reads
            // no table, so it is answered at once (#717).
            return Starting && !string.IsNullOrEmpty(token) && method != "GET"
                ? StartingUp()
                : await Feedback.HandleAsync(method, body, token, account, RequestAddress.Of(request), request.UserAgent);
        }

        // A seat's own lobby routes find their seat by its token, and a token whose table is still being rebuilt
        // would read as spent: the page would forget a seat it still has.
        if (Starting && path.StartsWith(LobbyApi.Prefix + "/", StringComparison.Ordinal))
        {
            return StartingUp();
        }

        if (AdminApi.Names(path))
        {
            return await _admin.HandleAsync(method, path, body, token, request.Headers[OperatorGate.PrincipalHeader], account, request.Url?.Query);
        }

        // A scenario's practice (ADR 0179) is found by its seat's token too, in this process's memory, and answers only
        // the account that opened it: it is in no index and no store for another request to find.
        if (Practices?.ByToken(token) is { } practice)
        {
            return _accounts is not null && (await _accounts.WhoAsync(account))?.Account.Id.ToString() == practice.Account
                ? await practice.Play.Api.HandleAsync(method, path, body, token, request.Headers[IfNoneMatch], request.Url?.Query)
                : StudioResponse.OfProblem(403, "Practice.NotYours", "This practice is another account's.");
        }

        // The token says which table, and the table's own API says the rest. A token no table holds is
        // answered as a missing one: which half of it was wrong is not information a stranger is given.
        if (await _registry.ByTokenAsync(token) is not { } table)
        {
            if (Starting && !string.IsNullOrEmpty(token))
            {
                return StartingUp();
            }

            // A seat of a void match is told why its match ended (ADR 0163), not shown a seat it lost: as JSON, so the
            // operator's explanation (ADR 0176) reaches the page as the words they wrote, whatever those are.
            if (await _registry.VoidSeatAsync(token) is { } voided)
            {
                return StudioResponse.OfJson(new { error = "Table.Void", message = voided }, ArtifactJson.LineOptions, status: 410);
            }

            return StudioResponse.OfProblem(403, "Seat.TokenRequired", $"Every request carries the seat's own '{TableApi.TokenHeader}'.");
        }

        if (await SeatRefusalAsync(table, token, account) is { } refused)
        {
            return refused;
        }

        table.Touch(now);
        await LobbyApi.SeatReachedAsync(table, token);
        return await table.Api.HandleAsync(method, path, body, token, request.Headers[IfNoneMatch], request.Url?.Query);
    }

    /// <summary>
    /// The answer that refuses a guest's request (ADR 0207), or null where it may go on: a request with no guest's session,
    /// a route <see cref="GuestRoutes" /> lists, or the seat of the guest's own tutorial, found by the practice's token.
    /// </summary>
    private async Task<StudioResponse?> GuestRefusalAsync(string method, string path, string? token, AccountRequest account)
    {
        if (_accounts is null || string.IsNullOrEmpty(account.Session))
        {
            return null;
        }

        Account? guest;
        try
        {
            guest = await _accounts.GuestAsync(account);
        }
        catch (Exception failure) when (TableRegistry.StoreFails(failure))
        {
            // Whether the session is a guest's cannot be read: the request is not let past the list on a guess.
            Console.WriteLine($"  Whether a session is a guest's could not be read: {HttpHost.OneLine(failure)}");
            return StudioResponse.OfJson(new { error = "Account.Unavailable", message = "Accounts cannot be read right now. Try again in a minute." }, ArtifactJson.LineOptions, status: 503);
        }

        if (guest is null)
        {
            return null;
        }

        var teaches = Scenarios is { } scenarios ? scenarios.Teaches : (Func<string, bool>)(_ => false);
        if (GuestRoutes.Allows(method, path, teaches))
        {
            return null;
        }

        // The practice's token opens what the practice's own API answers, and nothing a route before it names: the lobby,
        // friends, push and the rest read the cookie, not the token. Feedback is one of those: a guest sends none
        // (ADR 0207), so none names an account the hourly job removes.
        if (!NamedBeforeTheTables(path) && Practices?.ByToken(token) is { } practice && practice.Account == guest.Id.ToString() && teaches(practice.Scenario))
        {
            return null;
        }

        var refused = AccountErrors.GuestNotAllowed;
        return StudioResponse.OfJson(new { error = refused.Code, message = refused.Message }, ArtifactJson.LineOptions, status: 403);
    }

    /// <summary>Whether a route this host answers before it looks for a table by its token names the path.</summary>
    private static bool NamedBeforeTheTables(string path) =>
        AccountApi.Names(path) || FriendsApi.Names(path) || LeaderboardApi.Names(path) || StatsApi.Names(path)
        || ScenariosApi.Names(path) || FeedbackApi.Names(path) || AdminApi.Names(path) || path.StartsWith(LobbyApi.Prefix, StringComparison.Ordinal);

    /// <summary>The code of a route that needs accounts on a host where players do not sign in.</summary>
    private const string AccountsOff = "Account.Off";

    /// <summary>
    /// A session page's refusal, as one line of text: the page is opened by navigation and its words are read in the tab,
    /// never by a script. A route a page's script calls refuses with <see cref="StudioResponse.OfProblem" /> (#1357).
    /// </summary>
    private static StudioResponse PageRefused(int status, string text) => StudioResponse.OfPlainText(status, text);

    private static StudioResponse StartingUp() =>
        StudioResponse.OfProblem(503, "Host.Starting", "The game is starting: its tables are being rebuilt. Try again in a moment.") with
        {
            Headers = [new KeyValuePair<string, string>("Retry-After", "5")],
        };

    /// <summary>
    /// On a host where players sign in, a seat is its account's (ADR 0122): its token alone is not enough. A seat
    /// that belongs to nobody yet -- one reached by a link or a code from before, or saved by a browser before its
    /// player signed in -- becomes the account's that first reaches it signed in. Null where the request may go on;
    /// a pilot's token reaches no seat and is not asked.
    /// </summary>
    private async Task<StudioResponse?> SeatRefusalAsync(PlayedTable table, string? token, AccountRequest account)
    {
        if (_accounts is null || table.Seats.FirstOrDefault(seat => FixedTime.Same(token, seat.Token) && seat.Person is not null) is not { } seat)
        {
            return null;
        }

        if (await _accounts.WhoAsync(account) is not { } player)
        {
            return StudioResponse.OfProblem(401, "Account.SignInRequired", "Sign in to play this seat: open the home page and continue with Google.");
        }

        // A finished table is only read now, and a seat nobody owned stays nobody's.
        if (seat.Account is null && (table.IsOver || await LobbyApi.BindAsync(table, seat, player.Account.Id)))
        {
            return null;
        }

        return seat.Account == player.Account.Id ? null : StudioResponse.OfProblem(403, "Seat.AnotherAccount", "This seat belongs to another player.");
    }

    /// <summary>
    /// Whether a cookie set back must be <c>Secure</c>: everywhere but a host reached at a loopback name. The
    /// container is reached over https through the platform's ingress even though the request it forwards is http,
    /// so the scheme the host sees says nothing; the name the browser used does.
    /// </summary>
    private static bool Secure(HttpListenerRequest request) =>
        request.Url is not { } url || !(url.IsLoopback || string.Equals(url.Host, "localhost", StringComparison.OrdinalIgnoreCase));
}
