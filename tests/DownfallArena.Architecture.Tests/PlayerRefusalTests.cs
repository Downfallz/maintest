using System.Text.RegularExpressions;

namespace DownfallArena.Architecture.Tests;

/// <summary>
/// The table's player routes refuse as JSON, <c>{ "error", "message" }</c> (<c>StudioResponse.OfProblem</c>, #1357), and a
/// player page shows only that shape as the game's own sentence (<c>ownMessage</c> in <c>table/reach.js</c>). A line of
/// plain text from a route would read as a proxy's on the page, and a proxy's line ("upstream request timeout") would
/// read as the game's if the page still took text. The guards <c>HttpHost</c> runs before every route are read the same
/// way. What may still answer text: the files and pages <c>TableFiles</c> serves, a session page opened in a tab
/// (<c>TableServer.PageRefused</c>), and the operator's routes (<c>AdminApi</c>).
/// </summary>
public sealed partial class PlayerRefusalTests
{
    private static readonly string[] Allowed = ["AdminApi.cs", "TableFiles.cs"];

    [Fact]
    public void No_player_route_of_the_table_refuses_in_plain_text()
    {
        var table = Directory.EnumerateFiles(RepositoryFiles.PathTo(Path.Combine("src", "DownfallArena.Cli", "Table")), "*.cs", SearchOption.AllDirectories)
            .Where(path => !Allowed.Contains(Path.GetFileName(path), StringComparer.Ordinal));
        var plain = table.Append(RepositoryFiles.PathTo(Path.Combine("src", "DownfallArena.Cli", "Hosting", "HttpHost.cs")))
            .SelectMany(path => File.ReadAllLines(path).Where(RefusesInText).Select(line => $"{Path.GetRelativePath(RepositoryFiles.Root, path)}: {line.Trim()}"))
            .Order(StringComparer.Ordinal);

        plain.ShouldBeEmpty("a player route refuses with StudioResponse.OfProblem, { error, message } (#1357)");
    }

    [Theory]
    [InlineData("return StudioResponse.OfPlainText(404, $\"No such route: {path}\");", true)]
    [InlineData("? StudioResponse.OfPlainText(409, refusal)", true)]
    [InlineData("return new StudioResponse(409, StudioResponse.Plain, Encoding.UTF8.GetBytes(said));", true)]
    [InlineData("return StudioResponse.OfText(503, StudioResponse.Plain, said);", true)]
    [InlineData("return new StudioResponse(204, StudioResponse.Plain, []);", false)]
    [InlineData("? new StudioResponse(304, StudioResponse.Plain, [], [new KeyValuePair<string, string>(\"ETag\", tag)])", false)]
    [InlineData(": StudioResponse.OfText(200, StudioResponse.Html, ViewerPage.Render(StudioHost.ViewerDirectory, id, artifacts));", false)]
    [InlineData("private static StudioResponse PageRefused(int status, string text) => StudioResponse.OfPlainText(status, text);", false)]
    [InlineData("return StudioResponse.OfProblem(404, \"Seat.NoRoute\", $\"No such route: {path}\");", false)]
    public void A_refusal_in_plain_text_is_found(string line, bool found) =>
        RefusesInText(line).ShouldBe(found);

    private static bool RefusesInText(string line) =>
        !line.Contains("StudioResponse PageRefused(", StringComparison.Ordinal) && PlainRefusal().IsMatch(line);

    [GeneratedRegex(@"StudioResponse\.OfPlainText\(|(?:new StudioResponse|StudioResponse\.OfText)\([45]\d\d,\s*StudioResponse\.Plain\b")]
    private static partial Regex PlainRefusal();
}
