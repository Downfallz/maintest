using System.Text.Json;
using DownfallArena.Cli.Studio;
using Shouldly;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>
/// A refusal as a player page reads it: JSON, <c>{ "error", "message" }</c>. A page shows nothing else as the game's own
/// sentence (#1357), so reading one here fails on any other body.
/// </summary>
internal sealed record Refusal(string Error, string Message)
{
    public static Refusal Of(StudioResponse response)
    {
        response.ContentType.ShouldBe(StudioResponse.Json);
        using var body = JsonDocument.Parse(response.Body);
        return new(body.RootElement.GetProperty("error").GetString()!, body.RootElement.GetProperty("message").GetString()!);
    }
}
