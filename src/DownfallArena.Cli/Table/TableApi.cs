using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DownfallArena.Application.Catalogue;
using DownfallArena.Application.Learning;
using DownfallArena.Application.Learning.Tracing;
using DownfallArena.Application.Matches.Commands;
using DownfallArena.Application.Matches.Decisions;
using DownfallArena.Application.Matches.Driving;
using DownfallArena.Application.Matches.Feed;
using DownfallArena.Application.Matches.Projections;
using DownfallArena.Application.Matches.Queries;
using DownfallArena.Cli.Hosting;
using DownfallArena.Cli.Studio;
using DownfallArena.Domain.Matches;
using DownfallArena.Domain.Matches.Events;
using DownfallArena.Domain.Matches.Rounds;
using DownfallArena.Infrastructure.Learning;
using DownfallArena.SharedKernel.Identifiers;
using DownfallArena.SharedKernel.Primitives;

namespace DownfallArena.Cli.Table;

/// <summary>
/// The table's JSON API: what the session is, what one seat sees, and the one decision that seat can submit.
/// </summary>
/// <remarks>
/// Three things it will not do, and they are the reason it exists rather than the page talking to the engine
/// directly. It never answers two seats in one payload, so a boundary the client could ignore is a boundary
/// the server keeps. It never decides: an answer is checked against the options that seat was actually served
/// (<see cref="PlayerDecisionCheck" />) and then handed to the person's own seat, so the aggregate's gates are
/// still the only thing that says what is legal. And it never invents a refusal: a tap that arrives after the
/// screen moved on is late, not illegal, and says so with a 409 the page can act on.
/// </remarks>
internal sealed class TableApi(ITableSession session, IReadOnlyList<TableSeat> seats, CatalogueView catalogue, MatchTraceRecorder events, PlaytestRun? run = null, TablePilot? pilot = null)
{
    public DecisionGuideProjection? Guide { get; init; }

    private readonly ChangeWatcher _watcher = new(session, seats);

    /// <summary>
    /// That this table changed, for the pages streaming it (ADR 0119): a question asked, which the seats say
    /// themselves, an entry landing in the trace, the match over, and what the routes below do to it.
    /// </summary>
    public TableChanges Changes => _watcher.Changes;

    /// <summary>How often the stream says it is still there, for an ingress that closes a quiet connection: well under the four minutes a container's gives.</summary>
    public TimeSpan KeepAlive { get; init; } = TimeSpan.FromSeconds(20);

    /// <summary>The table is let go of: nothing will change again, and whoever streams it is told so.</summary>
    public void Detach() => _watcher.Detach();

    /// <summary>
    /// What moves the version on its own, without a route: a seat asked, what the seats read changing -- an
    /// entry recorded for a driven match, a step kept for a stepped one -- and the outcome. Unsubscribed with
    /// the table, or the seats and the session would hold every watcher a page ever opened.
    /// </summary>
    private sealed class ChangeWatcher
    {
        private readonly ITableSession _session;

        public ChangeWatcher(ITableSession session, IReadOnlyList<TableSeat> seats)
        {
            _session = session;
            var changes = Changes;
            foreach (var seat in seats)
            {
                if (seat.Person is { } person)
                {
                    person.Asked += (_, _) => changes.Bump();
                }
            }

            session.Changed += changes.Bump;
            session.Outcome.ContinueWith(_ => changes.Bump(), CancellationToken.None, TaskContinuationOptions.ExecuteSynchronously, TaskScheduler.Default);
        }

        public TableChanges Changes { get; } = new();

        public void Detach()
        {
            _session.Changed -= Changes.Bump;
            Changes.Close();
        }
    }

    /// <summary>What the reactions' cooldown is measured with (ADR 0173).</summary>
    public TimeProvider Clock { get; init; } = TimeProvider.System;

    private TableReactions? _reactions;

    /// <summary>The reactions the two seats send each other (ADR 0173), kept with the table's record when it has one.</summary>
    public TableReactions Reactions => LazyInitializer.EnsureInitialized(ref _reactions, () => new TableReactions(Clock, run));

    private TableVisits? _visits;

    /// <summary>What each seat was last shown of its game (ADR 0194), kept beside the table's record when it has one.</summary>
    public TableVisits Visits => LazyInitializer.EnsureInitialized(ref _visits, () => new TableVisits(Clock, run));

    /// <summary>
    /// Waits for the reactions and seen marks this API has on their way into the run's files (#849), so the operator's
    /// delete, which waits for this, lists the run after they landed and not beside them. Nothing to wait for when
    /// neither was ever asked for.
    /// </summary>
    public Task SettledAsync() =>
        Task.WhenAll(Volatile.Read(ref _reactions)?.SettledAsync() ?? Task.CompletedTask, Volatile.Read(ref _visits)?.SettledAsync() ?? Task.CompletedTask);

    /// <summary>
    /// Whether the two seats may react to each other (ADR 0173): two people, the match begun, and not one account in
    /// both seats, which is one person on a shared device. Against a bot there is nobody to read a reaction.
    /// </summary>
    private bool Reacting =>
        session.HasBegun && seats.Count == 2 && seats.All(seat => seat.Person is not null)
        && !(seats[0].Account is { } account && seats[1].Account == account);

    /// <summary>The bots the pilot may seat, as the host offers them (<see cref="SeatableAgents" />); the page adds the seat's own person.</summary>
    public IReadOnlyList<SeatableAgent> Agents { get; init; } = [];

    /// <summary>
    /// Writes the table's record as it stands, once the registry holds the table and has minted its codes: what
    /// a person reaching their seat, and the match beginning, are kept in. None for a table nobody records.
    /// </summary>
    public Func<Task>? Record { get; set; }

    /// <summary>The notices sent to a seat nobody is looking at (ADR 0118): told which askings a page has drawn.</summary>
    public PushNotices? Push { get; init; }

    /// <summary>When the table's time to answer runs out (ADR 0169), or none: a table without a limit, not begun or over.</summary>
    public Func<Task<DateTimeOffset?>>? AnswerBy { get; set; }

    /// <summary>When the table's journal was last written, its last move (ADR 0169), or none: a table that keeps no journal.</summary>
    public Func<Task<DateTimeOffset?>>? LastMove { get; set; }

    /// <summary>Where its console lines go: the host's console unless a test reads them (#847).</summary>
    public Action<string> Said { get; init; } = Console.WriteLine;

    /// <summary>When the time to answer runs out, from the last move the seat's view read once (<see cref="LastMove" />).</summary>
    public Func<DateTimeOffset?, DateTimeOffset?>? AnswerByFrom { get; set; }

    public int FeedStart { get; init; }

    /// <summary>What a match scenario's practice is (ADR 0179), served in the seat's view so the page shows it as practice; none for a game.</summary>
    public PracticeLabel? Practice { get; init; }

    public const string TokenHeader = "X-Seat-Token";

    /// <summary>
    /// Whether the match reached an outcome. Stronger than "stopped being played" on purpose: a session
    /// that failed or was let go of is also complete, and the session page is fenced on this because the
    /// trace it carries holds both seats' boards. Nothing about a match that broke says the hidden half of it
    /// may now be read.
    /// </summary>
    public bool IsDecided => Decided is not null;

    private MatchOutcome? Decided =>
        session.IsOver && session.Outcome.IsCompletedSuccessfully && session.Outcome.Result.IsSuccess
            ? session.Outcome.Result.Value
            : null;

    private const string SeatPrefix = "/api/seat/";

    private const string PilotPrefix = "/api/pilot";

    private const string PilotSeats = "/seats/";

    /// <summary>
    /// The catalogue as it is served, and an entity tag over the bytes themselves. The catalogue cannot change
    /// while a host is running, so both are computed once and a page that fetches it is answered 304 ever
    /// after.
    /// </summary>
    /// <remarks>
    /// The tag is a hash of the representation rather than a list of the things that went into it, and that is
    /// the whole point: this answer carries the content hash, the rule set and this build's projection of both
    /// — the card words <c>CatalogueProjection</c> writes and the round shape it reads off
    /// <c>RoundSubPhase</c> — so any tag assembled from stamps has to be kept in step with whatever the
    /// projection grows next, and was not (ADR 0054 asks only that a session be reproducible against the
    /// content *and* the rule set, which is a smaller claim than this tag has to make). The engine version
    /// cannot close it either: a dirty tree stamps <c>&lt;commit&gt;-dirty</c> whatever is edited in it, which
    /// is exactly the state this app is developed in. Hashing the bytes is right by construction, and it also
    /// means the catalogue is serialized once for the life of the host rather than once a request.
    /// </remarks>
    private readonly Lazy<(byte[] Body, string Tag)> _served = new(() =>
    {
        var body = JsonSerializer.SerializeToUtf8Bytes(catalogue, ArtifactJson.LineOptions);
        return (body, $"\"{Convert.ToHexStringLower(SHA256.HashData(body))}\"");
    });

    public async Task<StudioResponse> HandleAsync(string method, string path, string body, string? token, string? ifNoneMatch = null, string? query = null)
    {
        // The pilot's routes are answered before a seat token is even looked for: the two tokens name
        // different authorities, and a request that carries one must not be measured against the other.
        if (path == PilotPrefix || path.StartsWith(PilotPrefix + "/", StringComparison.Ordinal))
        {
            return await PilotAsync(method, path[PilotPrefix.Length..], body, token);
        }

        if (Holder(token) is not { } holder)
        {
            return StudioResponse.OfProblem(403, "Seat.TokenRequired", $"Every request carries the seat's own '{TokenHeader}'.");
        }

        if (Arrived(holder) && Record is { } record)
        {
            await RecordedAsync(record);
        }

        if (path == "/api/session" && method == "GET")
        {
            return Session();
        }

        if (path == "/api/catalogue" && method == "GET")
        {
            return Catalogue(ifNoneMatch);
        }

        if (path == "/api/notes")
        {
            return method == "POST"
                ? await NoteAsync(holder, body)
                : StudioResponse.OfProblem(404, "Seat.NoRoute", $"No such route: {method} {path}");
        }

        if (!path.StartsWith(SeatPrefix, StringComparison.Ordinal))
        {
            return StudioResponse.OfProblem(404, "Seat.NoRoute", $"No such route: {path}");
        }

        var segments = path[SeatPrefix.Length..].Split('/');
        if (TableSeat.SlotOf(segments[0]) is not { } slot)
        {
            return StudioResponse.OfProblem(404, "Seat.Unknown", $"'{segments[0]}' is neither player1 nor player2.");
        }

        // The token names a seat, so asking for another one is refused whatever the path says. In hotseat both
        // tokens sit in one browser, which is why this is checked rather than assumed.
        if (slot != holder.Slot)
        {
            return StudioResponse.OfProblem(403, "Seat.NotYours", $"This token is {holder.Name}'s; it cannot read or act for {TableSeat.NameOf(slot)}.");
        }

        return (method, segments) switch
        {
            ("GET", [_]) => await SeatAsync(holder, Since(query), Shown(query)),
            ("GET", [_, "events"]) => Events(),
            ("GET", [_, "negotiate"]) => await NegotiateAsync(),
            ("POST", [_, "decision"]) => await DecideAsync(holder, body),
            ("POST", [_, "concede"]) => await ConcedeAsync(holder),
            ("POST", [_, "reaction"]) => await ReactAsync(holder, body),
            ("PUT", [_, "seen"]) => await SeenAsync(holder, body),
            _ => StudioResponse.OfProblem(404, "Seat.NoRoute", $"No such route: {method} {path}"),
        };
    }

    /// <summary>
    /// The table's changes as they happen, as server-sent events (ADR 0119): <c>ready</c> with the version as it
    /// stands, then <c>changed</c> with each new one, and a comment every <see cref="KeepAlive" /> while nothing
    /// changes. It says what to ask, not what was asked: the seat route still answers one seat at a time. It
    /// ends when the browser goes, when the table is let go of, or once the match is over and said so.
    /// </summary>
    /// <summary>
    /// Where this seat's page connects to hear its table move through the relay (ADR 0165), when this host has one;
    /// 404 otherwise, and the page reads <see cref="Events" /> instead. The address is the service's own, signed for
    /// this table's group and nothing else, and good for a while.
    /// </summary>
    public Func<CancellationToken, Task<Uri>>? Negotiate { get; set; }

    private async Task<StudioResponse> NegotiateAsync()
    {
        if (Negotiate is not { } negotiate)
        {
            return StudioResponse.OfProblem(404, "Relay.None", "The game relays nothing: read the seat's events.");
        }

        try
        {
            return StudioResponse.OfJson(new { url = (await negotiate(CancellationToken.None)).AbsoluteUri }, ArtifactJson.LineOptions);
        }
        catch (Exception failure) when (failure is Azure.RequestFailedException or HttpRequestException or Azure.Identity.AuthenticationFailedException)
        {
            Said($"  The relay could not be reached for a seat: {HttpHost.OneLine(failure)}");
            return StudioResponse.OfProblem(503, "Relay.Unavailable", "The relay could not be reached: read the seat's events.");
        }
    }

    private StudioResponse Events() =>
        StudioResponse.OfStream(
            "text/event-stream; charset=utf-8",
            StreamChangesAsync,
            [new KeyValuePair<string, string>("Cache-Control", "no-cache"), new KeyValuePair<string, string>("X-Accel-Buffering", "no")]);

    private async Task StreamChangesAsync(Stream stream, CancellationToken cancellationToken)
    {
        var seen = Changes.Version;
        await WriteEventAsync(stream, "ready", seen, cancellationToken);
        while (!Changes.IsClosed)
        {
            var changed = Changes.WaitAsync(seen, cancellationToken);
            if (await Task.WhenAny(changed, Task.Delay(KeepAlive, cancellationToken)) != changed)
            {
                await WriteAsync(stream, ": keep-alive\n\n", cancellationToken);
                continue;
            }

            var version = await changed;
            if (version == seen)
            {
                break;
            }

            seen = version;
            await WriteEventAsync(stream, "changed", seen, cancellationToken);
            if (session.IsOver)
            {
                break;
            }
        }
    }

    private static Task WriteEventAsync(Stream stream, string name, long version, CancellationToken cancellationToken) =>
        WriteAsync(stream, $"event: {name}\ndata: {version.ToString(CultureInfo.InvariantCulture)}\n\n", cancellationToken);

    private static async Task WriteAsync(Stream stream, string text, CancellationToken cancellationToken)
    {
        await stream.WriteAsync(System.Text.Encoding.UTF8.GetBytes(text), cancellationToken);
        await stream.FlushAsync(cancellationToken);
    }

    /// <summary>
    /// Every card of the catalogue the match is playing. It is the same for both seats and hides nothing: a
    /// deck is public, and what is hidden is which card a creature has face down (ADR 0054).
    /// </summary>
    private StudioResponse Catalogue(string? ifNoneMatch)
    {
        var (body, tag) = _served.Value;
        return string.Equals(ifNoneMatch, tag, StringComparison.Ordinal)
            ? new StudioResponse(304, StudioResponse.Plain, [], [new KeyValuePair<string, string>("ETag", tag)])
            : new StudioResponse(200, StudioResponse.Json, body, [new KeyValuePair<string, string>("ETag", tag)]);
    }

    private static PlayerSlot Other(PlayerSlot slot) => slot == PlayerSlot.Player1 ? PlayerSlot.Player2 : PlayerSlot.Player1;

    private TableSeat? Holder(string? token) =>
        seats.FirstOrDefault(seat => FixedTime.Same(token, seat.Token));

    /// <summary>What both seats may know: whose match this is, and whether it is over.</summary>
    private StudioResponse Session() =>
        StudioResponse.OfJson(
            new { matchId = session.MatchId, over = session.IsOver, begun = session.HasBegun, outcome = Decided },
            ArtifactJson.LineOptions);

    /// <summary>
    /// A request on a seat is its person reaching it. The match begins when every person has (ADR 0092): a
    /// bot's seat needs nobody, and a table of bots began when it was composed.
    /// </summary>
    /// <returns>Whether a person has just reached their seat, which the table's record says from then on.</returns>
    private bool Arrived(TableSeat holder)
    {
        var arrived = holder.Person is { HasArrived: false };
        holder.Person?.Arrive();
        if (!session.HasBegun && seats.All(seat => seat.Person is null || seat.Person.HasArrived))
        {
            session.Begin();
        }

        // A person reaching their seat is what the other seat's room shows, and what begins the match.
        if (arrived)
        {
            Changes.Bump();
        }

        return arrived;
    }

    /// <summary>
    /// Writes the table's record, and never fails the request for it: the person has reached their seat and the
    /// match may have begun whether or not the store took it. A table picked up again without it waits again.
    /// </summary>
    private async Task RecordedAsync(Func<Task> record)
    {
        try
        {
            await record();
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or JsonException or ObjectDisposedException or Azure.RequestFailedException)
        {
            Said($"  A seat's arrival could not be written into its table's record: {failure.Message}");
        }
    }

    /// <summary>
    /// Who the table is still waiting for, while it is: every seat whose person has not reached it, with the
    /// code and the link that reach it, so the player who is here can pass them on. Null once the match has
    /// begun. The code is the seat's key, and showing it to the other player is what inviting them is.
    /// </summary>
    private object? WaitingRoom() =>
        session.HasBegun || session.IsOver
            ? null
            : new
            {
                seats = seats.Where(seat => seat.Person is { HasArrived: false }).Select(seat => new
                {
                    slot = seat.Name,
                    code = seat.Code,
                    join = seat.Code is { } code ? $"{JoinCodes.Prefix}{code}" : null,
                    // Kept for a friend (ADR 0129): no code to read out, and the room says who it waits for instead.
                    invited = seat.InvitedAccount is not null ? true : (bool?)null,
                    declined = seat.DeclinedBy is not null ? true : (bool?)null,
                }).ToArray(),
            };

    /// <summary>
    /// The sequence number a page has already seen everything below, off <c>?since=N</c>. Anything that is not
    /// a number is nothing asked for: a feed from the start is the right answer to a query nobody meant.
    /// </summary>
    private static int Since(string? query)
    {
        var since = System.Web.HttpUtility.ParseQueryString(query ?? string.Empty)["since"];
        return int.TryParse(since, CultureInfo.InvariantCulture, out var sequence) && sequence > 0 ? sequence : 0;
    }

    /// <summary>
    /// Which asking this poll says the page has drawn, off <c>?shown=N</c>, or null for an ordinary poll.
    /// </summary>
    /// <remarks>
    /// It names the asking and not merely the seat, because a seat is asked several questions in a row and
    /// the host must not start a clock on the second one while it is still serving it. A poll that fetched a
    /// question cannot also be the acknowledgement that it was drawn: that answer still has to reach a phone
    /// and be rendered, and on a slow link the difference is the network, not the player.
    /// </remarks>
    private static long? Shown(string? query) =>
        long.TryParse(System.Web.HttpUtility.ParseQueryString(query ?? string.Empty)["shown"], CultureInfo.InvariantCulture, out var asked)
            ? asked
            : null;

    private async Task<StudioResponse> SeatAsync(TableSeat seat, int since, long? shown)
    {
        // Practice starts at its prepared question; setup rounds must not open a replay over that question.
        since = Math.Max(since, FeedStart);

        var snapshot = await session.SnapshotAsync(seat.Slot);
        if (snapshot.IsFailure)
        {
            return StudioResponse.OfProblem(500, snapshot.Error.Code, snapshot.Error.Message);
        }

        var (waiting, board, options, opponentIntents, journaled, _) = snapshot.Value;

        // The two reads beside the table's, side by side: when the last move was, and what this seat was last shown.
        var moving = LastMoveAtAsync();
        var visiting = LastVisitAsync(seat);
        await Task.WhenAll(moving, visiting);
        var (moveRead, lastMove) = await moving;

        // Everything the host looked at this poll: the slice from the cursor onwards. What the seat may be told
        // of it is a subset, and where to resume is the end of the slice rather than the end of that subset.
        // Through the session when there is one: closing hands the trace over and the recorder forgets the
        // match, while these two are still reading the end of it on their screens.
        // And no further than the match this board is of, as its journal holds it: an entry past it may be of a
        // step that is never written, and a page that was shown it would hold a cursor past entries recorded
        // again under the same numbers.
        var recorded = run is { } recording ? recording.Entries(session.MatchId, since) : events.EntriesOf(session.MatchId, since);
        var examined = journaled is { } kept && kept - since < recorded.Count ? [.. recorded.Take(Math.Max(0, kept - since))] : recorded;

        // The moment this seat was shown what it is being asked, which is what a decision's duration is
        // measured from. Only the page's own acknowledgement of *this* asking counts. Anything else leaves the
        // stamp exactly as it found it: a poll of the other seat from behind the pass screen would time the
        // handover, and the poll that fetches a question is too early to be the moment it was read.
        // Checked against the question the seat is on now, not the one this poll was served: a second device on
        // the same seat can answer in between, and the clock keeps one stamp a seat, so stamping the answered
        // question would overwrite the next one's.
        if (shown is { } drawn && seat.Person?.Waiting is { } asking && drawn == asking.Asked)
        {
            run?.Served(seat.Slot, asking);
            Push?.Shown(seat, asking);
        }

        return StudioResponse.OfJson(
            new
            {
                seat = seat.Name,
                board,
                options,
                waitingFor = waiting?.Kind.ToString(),
                waitingCreature = waiting?.Creature,
                guidance = Guide?.Build(board, waiting?.Creature),

                // Which asking this is. The page sends it back once it has drawn it, and that is what starts
                // the clock: two questions of the same shape in a row are two askings, and the second must not
                // inherit the first's moment.
                waitingAsked = waiting?.Asked,
                playedByBot = seat.Person is null,

                // When whoever is asked loses for not answering (ADR 0169): the page counts down to it.
                // Read from the last move this view read; none when the journal could not be asked.
                answerBy = !moveRead ? null : AnswerByFrom is { } answerByFrom ? answerByFrom(lastMove) : AnswerBy is { } answerBy ? await answerBy() : null,

                // When the last move was, and what this seat was last shown of its game, and when (ADR 0194): what
                // the recap tells a player coming back, whichever device they come back on.
                lastMoveAt = lastMove,
                seen = Seen(await visiting),

                // Who the table is waiting for before it begins, or null: the page shows a room rather than a
                // board nobody is asked anything on (ADR 0092).
                waiting = WaitingRoom(),

                // Over on the board as well as on the session: the board says it the moment the match ends,
                // whoever reads the outcome after (ADR 0087).
                over = session.IsOver || board.State == MatchState.Ended,
                outcome = Outcome(board.Outcome),

                // Whether anything a player writes will be kept. A table told --no-record keeps nothing, and
                // the page has to know: buttons that post a note into a 409 are worse than no buttons, because
                // a player who taps one believes the thing they noticed was written down.
                recording = run is not null,

                // A match scenario's practice (ADR 0179): the page shows it as one, the official result untouched.
                practice = Practice,
                opponentIntents,

                // The reactions the two players sent each other (ADR 0173): never part of the match's feed or trace.
                reactions = await ReactionsViewAsync(),

                // What has happened, as this seat may be told it: the boards the trace keeps beside every
                // event are dropped here and the other seat's hidden decisions never reach the wire
                // (SeatVisibility). The trace itself is not served during a session.
                feed = SeatFeedProjection.Build(examined, seat.Slot, since),

                // Where to resume, said by the host rather than inferred by the page from what it can see.
                // A seat's own decisions are filtered out of the other seat's feed, so a run of them at the
                // end of the trace reaches nobody -- and a page taking its cursor from the highest entry it
                // was shown would sit before that run, asking for it again every poll for as long as the
                // other player took to decide. This is the end of what the host looked at, which is the
                // thing that actually bounds the work.
                feedNext = since + examined.Count,
            },
            ArtifactJson.LineOptions);
    }

    /// <summary>How the match ended, as the page names seats; nothing while it has not.</summary>
    private static object? Outcome(MatchOutcome? outcome)
    {
        if (outcome is null)
        {
            return null;
        }

        var winner = outcome.Winner is { } slot ? TableSeat.NameOf(slot) : null;
        return new { winner, reason = outcome.Reason.ToString() };
    }

    /// <summary>
    /// The seat gives the match up (ADR 0087), which the session ends the match by. Where the match had got to
    /// is read before, for the note: afterwards there is only the end. Only the person playing the seat now can give it up: a
    /// token whose person is waiting for a handover (<c>--handover</c>, a swap) is watching a bot play, and a
    /// match a bot is playing is not theirs to end yet.
    /// </summary>
    private async Task<StudioResponse> ConcedeAsync(TableSeat seat)
    {
        if (!session.PlayedByItsPerson(seat.Slot))
        {
            return StudioResponse.OfProblem(409, SeatErrors.PlayedByABot.Code, $"{seat.Name} is played by a bot; it decides for itself.");
        }

        // Declared before the match is ended, and held until the note is written: the session would otherwise
        // close itself the moment the match has an outcome, with this note still on its way.
        using var accepting = run?.Accepting();
        var (round, subPhase) = await WhereAsync(seat.Slot);
        var conceded = await session.ConcedeAsync(seat.Slot);
        if (conceded.IsFailure && conceded.Error == SeatErrors.PlayedByABot)
        {
            // The seat passed to a bot while the concession waited for the match: the answer the check above gives.
            return StudioResponse.OfProblem(409, SeatErrors.PlayedByABot.Code, $"{seat.Name} is played by a bot; it decides for itself.");
        }

        if (conceded.IsFailure)
        {
            return Refused(conceded.Error);
        }

        Changes.Bump();

        await NoteConcessionAsync(seat.Slot, round, subPhase);
        return StudioResponse.OfJson(Outcome(new MatchOutcome(Other(seat.Slot), MatchEndReason.Concession)), ArtifactJson.LineOptions);
    }

    /// <summary>
    /// Writes the concession down, and never takes it back: the match has ended by the time this runs, and a
    /// session that fails to record it must not become a 500 for a player who has just given up. A lost line
    /// goes to the console, where it is the operator's problem rather than the player's.
    /// </summary>
    private async Task NoteConcessionAsync(PlayerSlot slot, int? round, RoundSubPhase? subPhase)
    {
        if (run is not { } recording)
        {
            return;
        }

        try
        {
            await recording.ConcededAsync(session.MatchId, slot, round, subPhase, CancellationToken.None);
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or JsonException or ObjectDisposedException or Azure.RequestFailedException)
        {
            Said($"  The concession of {TableSeat.NameOf(slot)} could not be written down: {failure.Message}");
        }
    }

    /// <summary>
    /// A body the route cannot read. The parser's message names the host's own types and the place in the body, so
    /// the page gets a fixed sentence and the console the exception (#828). The line names what was asked and the
    /// table, by its session's id when it records one (the id every other line and the panel use), or else its
    /// match's; of the body, only where the parser stopped, as the message's path can carry a property name the
    /// sender chose (#847).
    /// </summary>
    /// <param name="what">What was sent, and by or for which seat: "decision from player1".</param>
    private StudioResponse NotJson(string what, JsonException exception)
    {
        var table = run is { } recording ? $"session {recording.SessionId}" : $"match {session.MatchId}";
        // The parser counts both from 0; an editor counts lines from 1. A failure the parser did not place has neither.
        var where = exception.LineNumber is { } line ? $" at line {line + 1}, byte {exception.BytePositionInLine}" : string.Empty;
        Said($"  A request body ({what}) on {table} could not be read: {exception.GetType().Name}{where}.");
        return StudioResponse.OfProblem(400, "Request.NotJson", "The request body is not the JSON this route reads.");
    }

    private async Task<StudioResponse> DecideAsync(TableSeat seat, string body)
    {
        if (seat.Person is not { } person)
        {
            return StudioResponse.OfProblem(409, SeatErrors.PlayedByABot.Code, $"{seat.Name} is played by a bot; it decides for itself.");
        }

        TableDecisionBody? posted;
        try
        {
            posted = JsonSerializer.Deserialize<TableDecisionBody>(body, ArtifactJson.LineOptions);
        }
        catch (JsonException exception)
        {
            return NotJson($"decision from {seat.Name}", exception);
        }

        if (posted is null)
        {
            return StudioResponse.OfProblem(400, "Decision.Invalid", $"A decision names one of: {TableDecisionBody.Kinds}.");
        }

        if (posted.ToDecision(out var problem) is not { } decision)
        {
            return StudioResponse.OfProblem(400, "Decision.Invalid", problem);
        }

        var snapshot = await session.SnapshotAsync(seat.Slot);
        if (snapshot.IsFailure)
        {
            return StudioResponse.OfProblem(500, snapshot.Error.Code, snapshot.Error.Message);
        }

        var options = snapshot.Value.Options;
        var check = PlayerDecisionCheck.Validate(options, decision);
        if (check.IsFailure)
        {
            return await RefuseAsync(seat.Slot, check.Error);
        }

        // The question this answers has to be the question the seat is on. `Question.Answers` compares the kind
        // and the creature, which two consecutive Evolution picks share, so without an asking a decision
        // validated against the first could be applied to the second. Read here to fail early and to have
        // something to record, but *checked* inside the seat, under the lock that hands the answer over: here
        // it would be a check and then a gap, and two callers could both pass it before either submitted.
        var waiting = person.Waiting;
        if (posted.Asked is not { } asking)
        {
            return await RefuseAsync(seat.Slot, Late);
        }

        // Where this decision is being made, taken before it is handed over. Handing it over moves the match
        // on, so anything read afterwards is where the match *went*: the step in
        // steps.jsonl carries where it was, and the two files this session says are aligned would disagree
        // about where every decision happened. The sub-phase is the one the options themselves name -- these
        // are the options the decision was just validated against, so it is the question's own answer to
        // "where", not a second reading that could have moved. The round comes off the board, before the tap.
        var subPhase = options.SubPhase;
        var round = (await WhereAsync(seat.Slot)).Round;
        var answered = waiting;

        // And when this seat's screen was served, read now rather than after the decision is handed over: the
        // match can then ask this seat the next question and have a poll stamp it before the recording gets
        // here -- and a seat has one stamp, so the new question's replaces the answered one's. Read
        // afterwards, the decision would be timed at nothing.
        var servedAt = run?.ServedAt(seat.Slot, answered);

        // Declared before the decision is handed over, and held until its note is written. The match can end
        // on this very tap, and the host would otherwise close the session while this thread is still on its
        // way to writing it down -- showing a finished session whose last decision is missing.
        using var accepting = run?.Accepting();

        // Checked against the options, and still refused: the seat moved on between the two, and the tap is
        // answered as the late one it is.
        // The moment of acceptance, read *before* the decision is handed over and kept only if it was taken.
        // After is too late: the clock would then read once a whole command had run -- dating the note after
        // the thing it records and putting engine time inside a duration that measures a person. Read first,
        // it is at worst a few instructions early, and it cannot contain any of the engine, which is the error
        // worth having.
        var acceptedAt = run?.Now();
        var taken = await session.DecideAsync(seat.Slot, decision, asking);
        if (!taken.Taken)
        {
            return await RefuseAsync(seat.Slot, Late);
        }

        // A day at most: a page's clock that says more is a tab left open, not a decision being read.
        var pageElapsed = posted.ElapsedMs is >= 0 and <= PageElapsedAtMost ? posted.ElapsedMs : null;
        var accepted = acceptedAt is { } moment ? new AcceptedDecision(answered, servedAt, moment) { PageElapsedMs = pageElapsed } : null;

        await RecordAsync(seat.Slot, round, subPhase, accepted, taken.SetsOff);

        // The other seat sees this decision's effects on its next read; its page is told to read now.
        Changes.Bump();
        return new StudioResponse(204, StudioResponse.Plain, []);
    }

    /// <summary>
    /// Writes the decision down, and never changes the answer. The decision has landed by the time this runs
    /// and cannot be taken back, so a session that fails to record it must not become a 500: the page would
    /// show the seat a failure for a decision the aggregate accepted, and the next tap on a board that has
    /// moved on would be refused as late. A lost line goes to the console, where it is the operator's problem
    /// rather than the player's.
    /// </summary>
    private async Task RecordAsync(PlayerSlot slot, int? round, RoundSubPhase? subPhase, AcceptedDecision? accepted, bool setsOff)
    {
        if (run is not { } recording || accepted is null)
        {
            return;
        }

        try
        {
            await recording.DecidedAsync(session.MatchId, slot, round, subPhase, accepted, CancellationToken.None);
            if (!setsOff)
            {
                return;
            }

            // The trace, as far as the journal holds the match: the decision was written and applied before
            // the session answered, and whatever the bots do after it is checkpointed with the next one.
            await recording.CheckpointAsync(session.MatchId, session.Journaled, CancellationToken.None);
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException or JsonException)
        {
            await Console.Error.WriteLineAsync($"The session could not record a decision of {TableSeat.NameOf(slot)}: {exception.Message}");
        }
    }

    // The longest a page may say it had a question in front of somebody (inventory question 3).
    private const long PageElapsedAtMost = 24 * 60 * 60 * 1000;

    private static readonly DomainError Late = new("Seat.NotWaiting", "This seat is not waiting for that decision any more.");

    /// <summary>
    /// A refusal, as the page reads it and as the session records it. Both from one place: a refusal a player
    /// provoked is exactly what a playtest wants to know about, and one that reached the screen without
    /// reaching <c>notes.jsonl</c> would be a rule that confused somebody and left no trace.
    /// </summary>
    private async Task<StudioResponse> RefuseAsync(PlayerSlot slot, DomainError error)
    {
        if (run is { } recording)
        {
            var (round, subPhase) = await WhereAsync(slot);
            await recording.RefusedAsync(session.MatchId, slot, round, subPhase, error, CancellationToken.None);
        }

        return StudioResponse.OfJson(new { error = error.Code, message = error.Message }, ArtifactJson.LineOptions, status: 409);
    }

    /// <summary>
    /// A note a player wrote, against the round and sub-phase they wrote it in. It is recorded for the seat
    /// whose token posted it, so nobody can file a misplay against the other player.
    /// </summary>
    private async Task<StudioResponse> NoteAsync(TableSeat seat, string body)
    {
        if (run is not { } recording)
        {
            return StudioResponse.OfProblem(409, "Note.NotRecording", "This table is not recording a session, so it has nowhere to keep a note.");
        }

        TableNoteBody? posted;
        try
        {
            posted = JsonSerializer.Deserialize<TableNoteBody>(body, ArtifactJson.LineOptions);
        }
        catch (JsonException exception)
        {
            return NotJson($"note from {seat.Name}", exception);
        }

        if (posted is null)
        {
            return StudioResponse.OfProblem(400, "Note.Invalid", $"A note names one of: {TableNoteBody.Kinds}.");
        }

        if (posted.ToKind(out var problem) is not { } kind)
        {
            return StudioResponse.OfProblem(400, "Note.Invalid", problem);
        }

        var (round, subPhase) = await WhereAsync(seat.Slot);
        await recording.TypedAsync(session.MatchId, seat.Slot, round, subPhase, kind, posted.Trimmed(), CancellationToken.None);
        return new StudioResponse(204, StudioResponse.Plain, []);
    }

    /// <summary>
    /// A reaction this seat sends the other (ADR 0173): one of the catalogue's, one every few seconds at most, and only
    /// between two people. Both pages read it on the change it makes; no notice is sent for it.
    /// </summary>
    private async Task<StudioResponse> ReactAsync(TableSeat seat, string body)
    {
        if (!Reacting)
        {
            return StudioResponse.OfJson(new { error = "Reaction.Unavailable", message = "Reactions are only sent between two players at a begun match." }, ArtifactJson.LineOptions, status: 409);
        }

        string? reaction;
        try
        {
            reaction = JsonSerializer.Deserialize<TableReactionBody>(body, ArtifactJson.LineOptions)?.Reaction;
        }
        catch (JsonException exception)
        {
            return NotJson($"reaction from {seat.Name}", exception);
        }

        ReactionSent sent;
        try
        {
            sent = await Reactions.SendAsync(seat.Name, reaction);
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or ObjectDisposedException or Azure.RequestFailedException)
        {
            Said($"  A reaction from {seat.Name} could not be kept: {failure.Message}");
            sent = ReactionSent.Busy;
        }

        switch (sent.Refusal)
        {
            case null:
                Changes.Bump();
                return StudioResponse.OfJson(new { reaction = Described(sent.Reaction!) }, ArtifactJson.LineOptions);
            case "Reaction.Unknown":
                return StudioResponse.OfJson(new { error = sent.Refusal, message = $"'{reaction}' is not a reaction. One of: {string.Join(", ", TableReactions.Catalogue)}." }, ArtifactJson.LineOptions, status: 400);
            case "Reaction.Gone":
                return StudioResponse.OfJson(new { error = sent.Refusal, message = "This game is no longer kept, so reactions are not sent." }, ArtifactJson.LineOptions, status: 409);
            case "Reaction.TooSoon":
                return StudioResponse.OfJson(new { error = sent.Refusal, message = "Wait a moment before reacting again.", retryAfterMs = (long)Math.Ceiling(sent.Wait.TotalMilliseconds) }, ArtifactJson.LineOptions, status: 429);
            default:
                return StudioResponse.OfJson(new { error = sent.Refusal, message = "The reaction could not be kept. Try again." }, ArtifactJson.LineOptions, status: 503);
        }
    }

    /// <summary>
    /// The seat reports the last feed sequence its page showed (ADR 0194): kept when larger than the mark kept, ignored
    /// otherwise; the answer is the mark kept. It is the seat's own word about itself: it moves nothing on the table,
    /// wakes no page and sends no notice.
    /// </summary>
    private async Task<StudioResponse> SeenAsync(TableSeat seat, string body)
    {
        long? sequence;
        try
        {
            sequence = JsonSerializer.Deserialize<TableSeenBody>(body, ArtifactJson.LineOptions)?.Sequence;
        }
        catch (JsonException)
        {
            sequence = null;
        }

        if (sequence is not { } shown || shown < 0)
        {
            return StudioResponse.OfJson(new { error = "Seen.Invalid", message = "Say what was shown as { \"sequence\": N }, N a feed sequence." }, ArtifactJson.LineOptions, status: 400);
        }

        VisitShown kept;
        try
        {
            kept = await Visits.ShownAsync(seat.Name, HolderOf(seat), shown);
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or Azure.RequestFailedException)
        {
            Said($"  What {seat.Name} was shown could not be kept: {failure.Message}");
            kept = VisitShown.Busy;
        }

        if (kept.Visit is { } visit)
        {
            return StudioResponse.OfJson(new { seen = Seen(visit) }, ArtifactJson.LineOptions);
        }

        return kept.Refusal == VisitShown.Gone.Refusal
            ? StudioResponse.OfJson(new { error = kept.Refusal, message = "This game is no longer kept, so what was shown is not kept." }, ArtifactJson.LineOptions, status: 409)
            : StudioResponse.OfJson(new { error = "Seen.Busy", message = "What was shown could not be kept. Try again." }, ArtifactJson.LineOptions, status: 503);
    }

    private static object? Seen(LastVisit? visit) =>
        visit is null ? null : new { sequence = visit.Sequence, at = visit.At };

    /// <summary>
    /// The seat's last visit for the view, or none when the store cannot be read: the board is what the page needs,
    /// and a mark it lacks only marks more as new.
    /// </summary>
    private async Task<LastVisit?> LastVisitAsync(TableSeat seat)
    {
        try
        {
            return await Visits.LastAsync(seat.Name, HolderOf(seat));
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or Azure.RequestFailedException)
        {
            Said($"  What {seat.Name} was last shown could not be read: {failure.Message}");
            return null;
        }
    }

    /// <summary>
    /// What happened since the seat's last visit, as the lobby, the inbox and "Your turn" say it (async recap plan,
    /// R4): the spells cast that the seat may see past the mark it was last shown, and when the last move was. Read
    /// from the seat's own feed, as the seat's view would serve it; no board is read. <paramref name="withLastMove" />
    /// false leaves the journal unasked, for a reader that only says the casts (the notice).
    /// </summary>
    public async Task<SinceVisit> SinceVisitAsync(string seatName, bool withLastMove = true)
    {
        var seat = seats.FirstOrDefault(one => one.Name == seatName);
        if (seat is null)
        {
            return new SinceVisit(null, null);
        }

        var moving = withLastMove ? LastMoveAtAsync() : Task.FromResult<(bool, DateTimeOffset?)>((false, null));
        var visit = await LastVisitAsync(seat);
        var (_, lastMove) = await moving;
        if (visit is null)
        {
            return new SinceVisit(null, lastMove);
        }

        var since = Math.Max((int)Math.Min(int.MaxValue, visit.Sequence + 1), FeedStart);
        var recorded = run is { } recording ? recording.Entries(session.MatchId, since) : events.EntriesOf(session.MatchId, since);
        return new SinceVisit(CastsAfter(recorded, seat.Slot, visit.Sequence, FeedStart, session.Journaled), lastMove);
    }

    /// <summary>
    /// The casts a seat may see in <paramref name="recorded" /> (the entries from the first one counted onwards) past
    /// <paramref name="seen" />, bounded as the seat's view is: from <paramref name="feedStart" />, where a practice's
    /// feed begins at its prepared question, and no further than <paramref name="journaled" /> entries, since a cast
    /// past what the journal holds may be of a step never written.
    /// </summary>
    internal static int CastsAfter(IReadOnlyList<TraceEntry> recorded, PlayerSlot slot, long seen, int feedStart, int? journaled)
    {
        ArgumentNullException.ThrowIfNull(recorded);
        var since = Math.Max((int)Math.Min(int.MaxValue, seen + 1), feedStart);
        var counted = recorded.Where(entry => entry.Sequence >= since && (journaled is not { } kept || entry.Sequence < kept)).ToList();
        return SeatFeedProjection.Build(counted, slot, since).Count(entry => entry.Event is CombatActionResolved);
    }

    /// <summary>When the last move was, for the view, and whether the journal could be asked at all.</summary>
    /// <param name="unread">
    /// Who is told of a journal that could not be asked, instead of the console: a list that says it once for all
    /// its cards (#861).
    /// </param>
    internal async Task<(bool Read, DateTimeOffset? At)> LastMoveAtAsync(Action<Exception>? unread = null)
    {
        try
        {
            return (true, LastMove is { } lastMove ? await lastMove() : null);
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or Azure.RequestFailedException)
        {
            if (unread is null)
            {
                Said($"  When the last move was could not be read: {failure.Message}");
            }
            else
            {
                unread(failure);
            }

            return (false, null);
        }
    }

    /// <summary>
    /// A stamp of the seat's key, never the key itself: what a last visit is kept under, so a seat offered again under
    /// a fresh key (ADR 0170) starts with none.
    /// </summary>
    private static string HolderOf(TableSeat seat) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(seat.Token)))[..16];

    private static object Described(TableReaction reaction) =>
        new { sequence = reaction.Sequence, seat = reaction.Seat, reaction = reaction.Reaction, at = reaction.At };

    /// <summary>
    /// What a seat's view says of the reactions: whether it may send one, and the last few, both seats'. None when the
    /// store cannot be read: the board is what the page needs, and it offers no reactions without this.
    /// </summary>
    private async Task<object?> ReactionsViewAsync()
    {
        if (!Reacting)
        {
            return new { available = false, cooldownMs = (long)TableReactions.Cooldown.TotalMilliseconds, recent = Array.Empty<object>() };
        }

        try
        {
            return new { available = true, cooldownMs = (long)TableReactions.Cooldown.TotalMilliseconds, recent = (await Reactions.RecentAsync()).Select(Described).ToArray() };
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or ObjectDisposedException or Azure.RequestFailedException)
        {
            Said($"  The reactions could not be read: {failure.Message}");
            return null;
        }
    }

    /// <summary>
    /// Where in the match a note is about to be written, read off the seat's own board. A board that cannot be
    /// read is not worth refusing a note over: the note is the record, and a missing round number is a smaller
    /// loss than no note at all.
    /// </summary>
    /// <summary>
    /// Changes who plays a seat, from the top of a round the match has not reached.
    /// </summary>
    /// <remarks>
    /// <para>
    /// Everything a pilot does goes through the seats and the engine's own commands: this seats a different
    /// agent and nothing else. It writes to no Creature and no Round, which the Domain already makes
    /// unreachable, and the rule is stated here so nobody widens it later "just for the pilot" — a board set
    /// by hand reads as a legal sequence of moves for ever after (<c>docs/tabletop/app-roadmap.md</c>,
    /// stage 6).
    /// </para>
    /// <para>
    /// A round is named rather than an instant, and one the match has not reached. The match asks a seat for
    /// several decisions inside one sub-phase — a speed for each creature, then an intent for each — so a
    /// seat changing hands between two of them would split that sub-phase between two players and make the
    /// round unreadable. Naming a future round makes that impossible rather than unlikely: the swap is written
    /// where the decisions are and read against each board, so it lands where a round begins however long the
    /// request took.
    /// </para>
    /// </remarks>
    private async Task<StudioResponse> PilotAsync(string method, string rest, string body, string? token)
    {
        if (pilot is not { } flying)
        {
            return StudioResponse.OfProblem(404, "Pilot.None", "This table has no pilot.");
        }

        if (Mistaken(token, flying) is { } wrongToken)
        {
            return wrongToken;
        }

        if (method == "GET" && rest.TrimEnd('/').Length == 0)
        {
            return await ViewAsync();
        }

        if (!rest.StartsWith(PilotSeats, StringComparison.Ordinal))
        {
            return StudioResponse.OfProblem(404, "Pilot.NoRoute", $"No such route: {method} {PilotPrefix}{rest}");
        }

        var asked = Asked(method, rest[PilotSeats.Length..], body);
        if (asked.Refusal is { } refusal)
        {
            return refusal;
        }

        var (_, slot, wanted, round) = asked;

        // Cheap early out only. The real one is below: resolving a file-backed agent takes long enough for a
        // bot match to finish underneath it, and a swap accepted for a match that has ended is a 200 for
        // something that can never happen.
        if (session.IsOver)
        {
            return Refused(NoRoundsLeft);
        }

        if (flying.Seating(slot, wanted) is not { } next)
        {
            return Refused(new DomainError(NoSuchAgent, $"Nobody called '{wanted}' can sit in {TableSeat.NameOf(slot)}."));
        }

        var outcome = await session.SwapAsync(slot, next, wanted, round);
        if (!outcome.Taken)
        {
            return NotTaken(outcome);
        }

        // Checked again, now that the seat has taken it. A match that ended while the agent was being resolved
        // leaves this swap installed and inert -- nothing will ask that seat again -- and the operator is told
        // the truth rather than a 200 for a seat that will never change.
        if (session.IsOver)
        {
            return Refused(NoRoundsLeft);
        }

        var held = outcome.Held.Name;
        await NoteSwapAsync(slot, outcome.Reached, new SeatChange(held, next.Name, round));
        Changes.Bump();
        return StudioResponse.OfJson(new { slot = TableSeat.NameOf(slot), from = held, to = next.Name, round }, ArtifactJson.LineOptions);
    }

    /// <summary>Why a seat did not take a swap: the match ended meanwhile, or the round named is one the seat has reached.</summary>
    private StudioResponse NotTaken(SwapOutcome outcome)
    {
        if (session.IsOver)
        {
            return Refused(NoRoundsLeft);
        }

        var floor = outcome.Reached is { } reached ? reached + 1 : 1;
        return Refused(new DomainError(
            MidRound,
            outcome.Reached is { } playing
                ? $"Round {playing} is being played; a seat changes hands at the top of a round, so name {floor} or later."
                : "A seat changes hands at the top of a round, so name round 1 or later."));
    }

    /// <summary>
    /// What the pilot may see: the session, the two seats, who is playing each one and the swap each is
    /// waiting to make.
    /// </summary>
    /// <remarks>
    /// <para>
    /// <strong>This is not a god view, and that is the whole design of it.</strong> In hotseat the operator is
    /// usually also one of the two players, so a payload carrying both boards would hand that person their
    /// opponent's six face-down Intents — the leak of <c>playtest-app.md</c> §2.4, arriving through the back
    /// door on the operator's own screen. So this answer is assembled from named fields and never from a
    /// board: there is no <c>CreatureSnapshot</c> in it, no hand, and no Intent of any kind, revealed or not.
    /// A test holds the serialized bytes against exactly that.
    /// </para>
    /// <para>
    /// What is here instead is what piloting needs and a player already knows: which round the match is in,
    /// which seat is being asked and for what kind of decision, who is sitting in each seat, and the swap a
    /// seat is waiting to make. The last one is the point: a seat holds one pending swap and a second replaces
    /// it, so an operator who cannot see the pending one overwrites it without knowing.
    /// </para>
    /// </remarks>
    private async Task<StudioResponse> ViewAsync()
    {
        var (round, subPhase) = await WhereAsync(PlayerSlot.Player1);
        return StudioResponse.OfJson(
            new
            {
                matchId = session.MatchId,
                over = session.IsOver,
                begun = session.HasBegun,
                outcome = Decided,
                round,
                subPhase,
                seats = seats.Select(seat => Flying(seat)).ToArray(),
                agents = Agents.Select(agent => new { value = agent.Value, label = agent.Label, featured = agent.Featured }).ToArray(),
            },
            ArtifactJson.LineOptions);
    }

    /// <summary>One seat as the pilot sees it. Named fields only: see <see cref="ViewAsync" />.</summary>
    private object Flying(TableSeat seat)
    {
        var waiting = seat.Person?.Waiting;
        var pending = session.Pending(seat.Slot);
        return new
        {
            slot = TableSeat.NameOf(seat.Slot),
            // Who is deciding for this seat now, by the name a record calls them: the same string every step's
            // `decidedBy` carries, so the screen and the dataset cannot disagree about who played.
            seated = session.SeatedName(seat.Slot),
            // Whether this seat has a person at all, which is what says it can be handed back to one.
            hasPerson = seat.Person is not null,
            // The kind of decision being asked and of which creature -- never the options, and never what was
            // chosen. A creature's number is on the table in front of both players; an Intent is not.
            waitingFor = waiting?.Kind.ToString(),
            waitingCreature = waiting?.Creature,
            pending = pending is null ? null : new { to = pending.Next.Name, round = pending.Round },
        };
    }

    /// <summary>
    /// The refusal for a request that is not the pilot's, or null. Compared in fixed time, because a token is
    /// guessed one character at a time or not at all.
    /// </summary>
    private static StudioResponse? Mistaken(string? token, TablePilot flying) =>
        !FixedTime.Same(token, flying.Token)
            ? StudioResponse.OfProblem(403, "Pilot.TokenRequired", $"Piloting carries the pilot's own '{TokenHeader}', which is not a seat's.")
            : null;

    /// <summary>
    /// What the pilot asked for, or the refusal that says why there is nothing to ask. Everything here is
    /// about the request alone: whether it carries the pilot's token, whether it names a seat, and whether it
    /// says what it wants. Nothing about the match or the seat is touched, which is what keeps the swap itself
    /// a short read of one moving thing rather than a long one.
    /// </summary>
    private SwapAsked Asked(string method, string rest, string body)
    {
        if (method != "POST" || TableSeat.SlotOf(rest.TrimEnd('/')) is not { } named)
        {
            return SwapAsked.No(StudioResponse.OfProblem(404, "Pilot.NoRoute", $"No such route: {method} {PilotPrefix}{PilotSeats}{rest}"));
        }

        TableSwapBody? posted;
        try
        {
            posted = JsonSerializer.Deserialize<TableSwapBody>(body, ArtifactJson.LineOptions);
        }
        catch (JsonException exception)
        {
            return SwapAsked.No(NotJson($"seat swap of {TableSeat.NameOf(named)}", exception));
        }

        if (posted?.Agent is not { Length: > 0 } agent || posted.Round is not { } wantedRound)
        {
            return SwapAsked.No(StudioResponse.OfProblem(400, "Swap.Invalid", "A swap names the agent taking the seat and the round it takes it from."));
        }

        return new SwapAsked(Refusal: null, named, agent, wantedRound);
    }

    /// <summary>
    /// Writes the swap down, and never takes it back. The seat has taken it by the time this runs, so a
    /// session that fails to record it must not become a 500: the operator would be told their request failed
    /// while the seat still changes hands, and a retry would replace a pending swap they think they never
    /// made. A lost line goes to the console, where it is the operator's problem rather than the match's.
    /// </summary>
    private async Task NoteSwapAsync(PlayerSlot slot, int? round, SeatChange change)
    {
        if (run is not { } recording)
        {
            return;
        }

        try
        {
            // The round is the seat's own, read as the swap was taken. A board read here would be after the
            // fact: the bots can take the match into the round this names before it answers, and the note would then say
            // it was asked for at or after the round it lands at. There is no sub-phase, because a swap is not
            // made at one -- it is an operator's action against a round.
            await recording.SeatedAsync(session.MatchId, slot, round, change, CancellationToken.None);
        }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException or JsonException)
        {
            Said($"  The seat change {change.From} -> {change.To} at round {change.AtRound} could not be written down: {failure.Message}");
        }
    }

    private static StudioResponse Refused(DomainError error) =>
        StudioResponse.OfJson(new { error = error.Code, message = error.Message }, ArtifactJson.LineOptions, status: 409);

    private const string MidRound = "Table.SwapMidRound";

    private const string NoSuchAgent = "Table.NoSuchAgent";

    private static readonly DomainError NoRoundsLeft = new("Table.MatchOver", "This match has no round left to change a seat for.");

    /// <summary>
    /// Where the seat a token names stands, for the feedback its player sends (ADR 0189): its round, sub-phase and the
    /// journal's length, and, when asked, its own view -- the board this seat's page is served, which holds nothing the
    /// seat may not see. None for a token that names no seat here.
    /// </summary>
    internal async Task<SeatMoment?> MomentAsync(string? token, bool position)
    {
        if (Holder(token) is not { } seat)
        {
            return null;
        }

        var snapshot = await session.SnapshotAsync(seat.Slot);
        if (snapshot.IsFailure)
        {
            return new SeatMoment(seat, null, null, null, null);
        }

        var board = snapshot.Value.Board;
        return new SeatMoment(
            seat,
            board.RoundNumber,
            board.SubPhase?.ToString(),
            snapshot.Value.JournalLength,
            position ? JsonSerializer.SerializeToElement(board, ArtifactJson.LineOptions) : null);
    }

    private async Task<(int? Round, RoundSubPhase? SubPhase)> WhereAsync(PlayerSlot slot)
    {
        var board = await session.BoardAsync(slot);
        return board.IsSuccess ? (board.Value.RoundNumber, board.Value.SubPhase) : (null, null);
    }
}
