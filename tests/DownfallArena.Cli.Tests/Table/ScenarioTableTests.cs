using System.Text;
using System.Text.Json.Nodes;
using DownfallArena.Application.Matches.Journaling;
using DownfallArena.Cli.Studio;
using DownfallArena.Cli.Table;
using DownfallArena.Domain.Matches;
using DownfallArena.Infrastructure.Matches.Scenarios;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>
/// <c>table --scenario</c> (docs/tabletop/scenarios-plan.md, stage S3): the practice page on one scenario file, opened
/// at the top of its round in the seat it names, on the content the file carries, and nothing recorded.
/// </summary>
public sealed class ScenarioTableTests
{
    private static readonly string Kept = Path.Combine(AppContext.BaseDirectory, "scenarios", "greedy-1v1-round-3.json");

    private static JsonNode Json(StudioResponse response) => JsonNode.Parse(Encoding.UTF8.GetString(response.Body))!;

    private static async Task<ScenarioTable> OpenedAsync(ScenarioDocument document)
    {
        // No content of the host's own: the scenario plays on the content it carries.
        var options = new CliOptions { Command = "table", Output = "unused", Scenario = Kept, SchemaPath = Path.Combine(Path.GetTempPath(), "no-content-here", "game.schema.json") };
        var table = new ScenarioTable(options, await ScenarioContent.SchemaOfAsync(document, options), document, "practice-token");
        await table.StartAsync();
        return table;
    }

    [Fact]
    public async Task The_seat_opens_at_the_top_of_the_scenario_s_round_with_nothing_replayed_or_recorded()
    {
        var document = ScenarioFile.Read(await File.ReadAllTextAsync(Kept, TestContext.Current.CancellationToken));
        await using var table = await OpenedAsync(document);

        var state = Json(await table.HandleAsync("GET", "/api/practice", "", "practice-token"));
        var view = Json(await table.HandleAsync("GET", $"/api/seat/{state["seat"]}", "", state["seatToken"]!.GetValue<string>()));

        state["seat"]!.GetValue<string>().ShouldBe("player1");
        state["recording"]!.GetValue<bool>().ShouldBeFalse();
        state["scenarios"]![0]!["name"]!.GetValue<string>().ShouldBe(document.Title);
        view["board"]!["roundNumber"]!.GetValue<int>().ShouldBe(document.Scenario.Cut.Round);
        view["recording"]!.GetValue<bool>().ShouldBeFalse();
        view["playedByBot"]!.GetValue<bool>().ShouldBeFalse();
        view["feed"]!.AsArray().ShouldBeEmpty("the rounds before the cut are not replayed over the first question");
    }

    [Fact]
    public async Task The_seat_the_person_does_not_play_is_not_theirs_to_read()
    {
        var document = ScenarioFile.Read(await File.ReadAllTextAsync(Kept, TestContext.Current.CancellationToken));
        await using var table = await OpenedAsync(document);
        var token = Json(await table.HandleAsync("GET", "/api/practice", "", "practice-token"))["seatToken"]!.GetValue<string>();

        var other = await table.HandleAsync("GET", "/api/seat/player2", "", token);

        other.Status.ShouldBe(403);
    }

    [Fact]
    public async Task A_restart_starts_the_scenario_again_from_its_cut_under_a_new_seat()
    {
        var document = ScenarioFile.Read(await File.ReadAllTextAsync(Kept, TestContext.Current.CancellationToken));
        await using var table = await OpenedAsync(document);
        var first = Json(await table.HandleAsync("GET", "/api/practice", "", "practice-token"))["seatToken"]!.GetValue<string>();

        var restarted = Json(await table.HandleAsync("POST", "/api/practice", "{}", "practice-token"));

        var second = restarted["seatToken"]!.GetValue<string>();
        second.ShouldNotBe(first);
        Json(await table.HandleAsync("GET", "/api/seat/player1", "", second))["board"]!["roundNumber"]!.GetValue<int>().ShouldBe(document.Scenario.Cut.Round);
    }

    /// <summary>
    /// A restart whose content cannot be read any more is answered with a fixed sentence: the failure's own words,
    /// which can carry a path or the store's, go to the console only (#846).
    /// </summary>
    [Fact]
    public async Task A_restart_on_content_that_no_longer_reads_is_answered_as_one_and_said_on_the_console()
    {
        var (answer, said) = await RestartedAfterAsync(schema => File.WriteAllTextAsync(schema, "{ not a schema", TestContext.Current.CancellationToken));

        answer.Status.ShouldBe(409);
        Refusal.Of(answer).ShouldBe(new Refusal("Practice.Refused", RestartRefused));
        said.ShouldHaveSingleItem().ShouldStartWith("  The scenario could not be started again: ");
    }

    /// <summary>The same for content the store no longer has: its path is the console's, not the page's (#846).</summary>
    [Fact]
    public async Task A_restart_on_content_that_is_gone_is_answered_as_one_and_said_on_the_console()
    {
        var (answer, said) = await RestartedAfterAsync(schema =>
        {
            File.Delete(schema);
            return Task.CompletedTask;
        });

        answer.Status.ShouldBe(409);
        Refusal.Of(answer).ShouldBe(new Refusal("Practice.Refused", RestartRefused));
        said.ShouldHaveSingleItem().ShouldStartWith("  The scenario could not be started again: ");
    }

    /// <summary>The same for content of a version this engine does not know: the loader's own refusal (#846).</summary>
    [Fact]
    public async Task A_restart_on_content_this_engine_cannot_load_is_answered_as_one_and_said_on_the_console()
    {
        var (answer, said) = await RestartedAfterAsync(schema => File.WriteAllTextAsync(schema, """{"schemaVersion":999}""", TestContext.Current.CancellationToken));

        answer.Status.ShouldBe(409);
        Refusal.Of(answer).ShouldBe(new Refusal("Practice.Refused", RestartRefused));
        said.ShouldHaveSingleItem().ShouldContain("InvalidGameContentException");
    }

    private const string RestartRefused = "The scenario could not be started again. The host's console says why.";

    /// <summary>The scenario started on a copy of its content, the copy spoiled, then restarted: the answer and what was said.</summary>
    private static async Task<(StudioResponse Answer, List<string> Said)> RestartedAfterAsync(Func<string, Task> spoil)
    {
        var document = ScenarioFile.Read(await File.ReadAllTextAsync(Kept, TestContext.Current.CancellationToken));
        var options = new CliOptions { Command = "table", Output = "unused", Scenario = Kept, SchemaPath = Path.Combine(Path.GetTempPath(), "no-content-here", "game.schema.json") };
        var directory = Path.Combine(Path.GetTempPath(), $"scenario-restart-{Guid.CreateVersion7():N}");
        var schema = Path.Combine(directory, "game.schema.json");
        Directory.CreateDirectory(directory);
        File.Copy(await ScenarioContent.SchemaOfAsync(document, options), schema);
        var said = new List<string>();
        try
        {
            await using var table = new ScenarioTable(options, schema, document, "practice-token") { Said = said.Add };
            await table.StartAsync();
            await spoil(schema);
            return (await table.HandleAsync("POST", "/api/practice", "{}", "practice-token"), said);
        }
        finally
        {
            Directory.Delete(directory, recursive: true);
        }
    }

    [Fact]
    public async Task The_practice_route_answers_only_the_link_the_host_printed()
    {
        var document = ScenarioFile.Read(await File.ReadAllTextAsync(Kept, TestContext.Current.CancellationToken));
        await using var table = await OpenedAsync(document);

        (await table.HandleAsync("GET", "/api/practice", "", "someone-else")).Status.ShouldBe(403);
    }

    /// <summary>
    /// A seat that changed hands at the source's table before the cut (the operator handing a bot's seat to a person)
    /// is the source's seating, not the scenario's: the scenario still opens on its own person and scripted opponent.
    /// </summary>
    [Fact]
    public async Task A_seat_that_changed_hands_before_the_cut_does_not_reseat_the_scenario()
    {
        var kept = ScenarioFile.Read(await File.ReadAllTextAsync(Kept, TestContext.Current.CancellationToken));
        var scenario = kept.Scenario;
        var changed = kept with
        {
            Scenario = scenario with
            {
                Before = [new SeatChangeEntry(PlayerSlot.Player2, "greedy", 2), .. scenario.Before],
                Cut = scenario.Cut with { CutAt = scenario.Cut.CutAt + 1 },
            },
        };
        await using var table = await OpenedAsync(changed);

        var state = Json(await table.HandleAsync("GET", "/api/practice", "", "practice-token"));
        var view = Json(await table.HandleAsync("GET", "/api/seat/player1", "", state["seatToken"]!.GetValue<string>()));

        view["board"]!["roundNumber"]!.GetValue<int>().ShouldBe(scenario.Cut.Round);
        view["playedByBot"]!.GetValue<bool>().ShouldBeFalse();
    }
}
