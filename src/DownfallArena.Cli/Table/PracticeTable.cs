using System.Text.Json;
using DownfallArena.Cli.Hosting;
using DownfallArena.Cli.Studio;
using DownfallArena.Domain.Resources;
using DownfallArena.Infrastructure.Learning;

namespace DownfallArena.Cli.Table;

/// <summary>Serializes requests with restarts so no query uses a disposed match gate.</summary>
internal sealed class PracticeTable(CliOptions options, string token) : IPracticeTable
{
    private readonly SemaphoreSlim _gate = new(1, 1);
    private PracticeRun? _run;

    /// <summary>Where its console lines go: the host's console unless a test reads them (#846).</summary>
    public Action<string> Said { get; init; } = Console.WriteLine;

    public async Task<StudioResponse> HandleAsync(string method, string path, string body, string? supplied, string? ifNoneMatch = null, string? query = null)
    {
        await _gate.WaitAsync();
        try
        {
            if (path == "/api/practice")
            {
                if (!FixedTime.Same(supplied, token))
                {
                    return StudioResponse.OfProblem(403, "Practice.TokenRequired", "Open the practice link printed by the host.");
                }
                return method switch
                {
                    "GET" => State(),
                    "POST" => await StartAsync(body),
                    _ => StudioResponse.OfProblem(404, "Practice.NoRoute", "No such practice route."),
                };
            }

            return _run is { } run
                ? await run.Api.HandleAsync(method, path, body, supplied, ifNoneMatch, query)
                : StudioResponse.OfProblem(409, "Practice.NotChosen", "Choose a practice scenario first.");
        }
        finally
        {
            _gate.Release();
        }
    }

    private StudioResponse State() => StudioResponse.OfJson(new
    {
        scenarios = PracticeScenario.All,
        active = _run?.Scenario.Id,
        seatToken = _run?.Token,
        seed = PracticeScenario.Seed,
        recording = false,
    }, ArtifactJson.LineOptions);

    private async Task<StudioResponse> StartAsync(string body)
    {
        string? id;
        try
        {
            using var posted = JsonDocument.Parse(body);
            id = posted.RootElement.ValueKind == JsonValueKind.Object && posted.RootElement.TryGetProperty("scenario", out var value) && value.ValueKind == JsonValueKind.String
                ? value.GetString() : null;
        }
        catch (JsonException)
        {
            return StudioResponse.OfProblem(400, "Practice.Invalid", "Choose a scenario from the practice list.");
        }

        var scenario = PracticeScenario.All.FirstOrDefault(one => one.Id == id);
        if (scenario is null)
        {
            return StudioResponse.OfProblem(400, "Practice.Unknown", "Unknown practice scenario.");
        }
        PracticeRun next;
        try
        {
            next = await PracticeRun.StartAsync(options, scenario);
        }
        catch (Exception exception) when (exception is InvalidDataException or InvalidGameContentException or JsonException or OperationCanceledException || TableRegistry.StoreFails(exception))
        {
            // Content that no longer reads, of a version this engine does not load, or gone, as a scenario restart's:
            // its words can carry a path (#846).
            return Refused("prepared", exception, Said);
        }

        var previous = _run;
        _run = next;
        if (previous is not null)
        {
            await previous.DisposeAsync();
        }
        return State();
    }

    /// <summary>The 409 a practice that could not be started answers.</summary>
    /// <remarks>
    /// A refusal the host wrote for the person (<see cref="PracticeRefusal" />) is said; any other failure is said as a
    /// fixed sentence, and its own words go to the console, on one line (#786).
    /// </remarks>
    /// <param name="sink">Where the failure's line goes: the console unless a test reads it.</param>
    internal static StudioResponse Refused(string what, Exception exception, Action<string>? sink = null)
    {
        if (PracticeRefusal.Said(exception) is { } said)
        {
            return StudioResponse.OfProblem(409, "Practice.Refused", $"The scenario could not be {what}: {said}");
        }

        (sink ?? Console.WriteLine)($"  The scenario could not be {what}: {HttpHost.OneLine(exception)}");
        return StudioResponse.OfProblem(409, "Practice.Refused", $"The scenario could not be {what}. The host's console says why.");
    }

    public async ValueTask DisposeAsync()
    {
        await _gate.WaitAsync();
        try
        {
            if (_run is not null)
            {
                await _run.DisposeAsync();
            }
        }
        finally
        {
            _gate.Release();
            _gate.Dispose();
        }
    }
}
