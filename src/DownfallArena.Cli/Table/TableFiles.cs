using System.Text;
using System.Text.RegularExpressions;
using DownfallArena.Cli.Studio;

namespace DownfallArena.Cli.Table;

/// <summary>
/// The static files the table serves, as a fixed route table. Nothing is derived from the request path, so the
/// host cannot be talked into reading a file the table does not ship.
/// </summary>
/// <remarks>
/// It answers with <see cref="StudioResponse" /> because the two hosts of this CLI give the same kind of
/// answer; the type is named after the first host that needed it rather than after the pair.
/// </remarks>
internal sealed partial class TableFiles
{
    private const string JavaScript = "text/javascript; charset=utf-8";

    private const string Css = "text/css; charset=utf-8";

    private const string Manifest = "application/manifest+json";

    private const string Svg = "image/svg+xml";

    private const string Png = "image/png";

    private const string Webp = "image/webp";

    private const string Woff2 = "font/woff2";

    // The battlefield's collapse tiles (battle/src/battle-horizon.ts), each loaded a round before the round that shows it.
    private static readonly string[] HorizonArt = ["fallen-ledge", "breach", "shattered-sky", "broken-floor"];

    // The evolution illustrations (table/battle-evolution-art.js, ADR 0151), named here one by one like every other
    // route: the page asks for the one a creature on the field resolves to, and nothing else is read.
    private static readonly string[] EvolutionArt =
    [
        "base-creature", "brute-base", "predator-base", "warped-base",
        "brute-stage2-oppressor", "brute-stage2-frenzied", "brute-stage2-ironhide",
        "predator-stage2-scythe", "predator-stage2-blighted", "predator-stage2-open-maw",
        "warped-stage2-stormborn", "warped-stage2-necrotic", "warped-stage2-ethereal",
        "brute-stage3-oppressor", "brute-stage3-colossus", "brute-stage3-ravager",
        "predator-stage3-soulreaver", "predator-stage3-blightweaver", "predator-stage3-deathstalker",
        "warped-stage3-cataclysm", "warped-stage3-revenant", "warped-stage3-transcendent",
        "hybrids/brute-oppressor-warped", "hybrids/brute-oppressor-predator", "hybrids/brute-oppressor-sibling", "hybrids/brute-oppressor-ultimate",
        "hybrids/brute-colossus-warped", "hybrids/brute-colossus-predator", "hybrids/brute-colossus-sibling", "hybrids/brute-colossus-ultimate",
        "hybrids/brute-ravager-warped", "hybrids/brute-ravager-predator", "hybrids/brute-ravager-sibling", "hybrids/brute-ravager-ultimate",
        "hybrids/predator-soulreaver-01", "hybrids/predator-soulreaver-02", "hybrids/predator-soulreaver-03", "hybrids/predator-soulreaver-04",
        "hybrids/predator-deathstalker-05", "hybrids/predator-deathstalker-06", "hybrids/predator-deathstalker-07", "hybrids/predator-deathstalker-08",
        "hybrids/predator-blightweaver-09", "hybrids/predator-blightweaver-10", "hybrids/predator-blightweaver-11", "hybrids/predator-blightweaver-12",
        "hybrids/warped-cataclysm-sibling", "hybrids/warped-cataclysm-predator", "hybrids/warped-cataclysm-brute", "hybrids/warped-cataclysm-ultimate",
        "hybrids/warped-revenant-sibling", "hybrids/warped-revenant-predator", "hybrids/warped-revenant-brute", "hybrids/warped-revenant-ultimate",
        "hybrids/warped-transcendent-sibling", "hybrids/warped-transcendent-predator", "hybrids/warped-transcendent-brute", "hybrids/warped-transcendent-ultimate",
    ];

    private readonly Dictionary<string, (string Path, string ContentType)> _routes;

    public TableFiles(string tableDirectory)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(tableDirectory);

        var index = (Path.Combine(tableDirectory, "index.html"), StudioResponse.Html);
        _routes = new Dictionary<string, (string, string)>(StringComparer.Ordinal)
        {
            ["/"] = index,
            ["/index.html"] = index,
            ["/play"] = index,
            ["/lobby"] = (Path.Combine(tableDirectory, "lobby.html"), StudioResponse.Html),
            ["/battle-preferences.js"] = (Path.Combine(tableDirectory, "battle-preferences.js"), JavaScript),
            ["/lobby.js"] = (Path.Combine(tableDirectory, "lobby.js"), JavaScript),
            // Where Discord returns a sign-in (sign-in methods plan, P3): the address the app lists as its redirect.
            // Where Microsoft returns one (P6), the same page.
            ["/signin/discord"] = (Path.Combine(tableDirectory, "signin.html"), StudioResponse.Html),
            ["/signin/microsoft"] = (Path.Combine(tableDirectory, "signin.html"), StudioResponse.Html),
            ["/signin.js"] = (Path.Combine(tableDirectory, "signin.js"), JavaScript),
            ["/codeflow.js"] = (Path.Combine(tableDirectory, "codeflow.js"), JavaScript),
            // Settings' ways to sign in (sign-in methods plan, P4), which the navigation and the return page import.
            ["/ways.js"] = (Path.Combine(tableDirectory, "ways.js"), JavaScript),
            ["/lobby-practice.js"] = (Path.Combine(tableDirectory, "lobby-practice.js"), JavaScript),
            ["/lobby-tutorials.js"] = (Path.Combine(tableDirectory, "lobby-tutorials.js"), JavaScript),
            ["/lobby-featured.js"] = (Path.Combine(tableDirectory, "lobby-featured.js"), JavaScript),
            ["/arrival.js"] = (Path.Combine(tableDirectory, "arrival.js"), JavaScript),
            ["/door.js"] = (Path.Combine(tableDirectory, "door.js"), JavaScript),
            ["/navigation.js"] = (Path.Combine(tableDirectory, "navigation.js"), JavaScript),
            ["/site-origins.js"] = (Path.Combine(tableDirectory, "site-origins.js"), JavaScript),
            ["/account.js"] = (Path.Combine(tableDirectory, "account.js"), JavaScript),
            ["/devices.js"] = (Path.Combine(tableDirectory, "devices.js"), JavaScript),
            ["/game-preferences.js"] = (Path.Combine(tableDirectory, "game-preferences.js"), JavaScript),
            ["/motion.js"] = (Path.Combine(tableDirectory, "motion.js"), JavaScript),
            // The picture kit (ADR 0198): the form, the sizes a script derived (every page's, and the battle's own,
            // which its bundle imports instead, #1016), and the icon set.
            ["/picture.js"] = (Path.Combine(tableDirectory, "picture.js"), JavaScript),
            ["/picture-form.js"] = (Path.Combine(tableDirectory, "picture-form.js"), JavaScript),
            ["/battle-page-art.js"] = (Path.Combine(tableDirectory, "battle-page-art.js"), JavaScript),
            ["/picture-focus.js"] = (Path.Combine(tableDirectory, "picture-focus.js"), JavaScript),
            ["/page-art.js"] = (Path.Combine(tableDirectory, "page-art.js"), JavaScript),
            ["/icons.js"] = (Path.Combine(tableDirectory, "icons.js"), JavaScript),
            ["/friends.js"] = (Path.Combine(tableDirectory, "friends.js"), JavaScript),
            ["/inbox.js"] = (Path.Combine(tableDirectory, "inbox.js"), JavaScript),
            ["/changes.js"] = (Path.Combine(tableDirectory, "changes.js"), JavaScript),
            ["/players.js"] = (Path.Combine(tableDirectory, "players.js"), JavaScript),
            ["/leaderboard"] = (Path.Combine(tableDirectory, "leaderboard.html"), StudioResponse.Html),
            ["/leaderboard.js"] = (Path.Combine(tableDirectory, "leaderboard.js"), JavaScript),
            ["/leaderboard.css"] = (Path.Combine(tableDirectory, "leaderboard.css"), Css),
            ["/stats"] = (Path.Combine(tableDirectory, "stats.html"), StudioResponse.Html),
            ["/stats.js"] = (Path.Combine(tableDirectory, "stats.js"), JavaScript),
            ["/stats.css"] = (Path.Combine(tableDirectory, "stats.css"), Css),

            // The official rulebook (ADR 0188), open to anyone: the page, and the book built from rules/ it reads, in English and in French.
            ["/rules"] = (Path.Combine(tableDirectory, "rules.html"), StudioResponse.Html),
            ["/rules.js"] = (Path.Combine(tableDirectory, "rules.js"), JavaScript),
            ["/rules.css"] = (Path.Combine(tableDirectory, "rules.css"), Css),
            ["/rules.json"] = (Path.Combine(tableDirectory, "rules.json"), StudioResponse.Json),
            ["/rules.fr.json"] = (Path.Combine(tableDirectory, "rules.fr.json"), StudioResponse.Json),
            ["/lobby.css"] = (Path.Combine(tableDirectory, "lobby.css"), Css),
            ["/table.css"] = (Path.Combine(tableDirectory, "table.css"), Css),
            ["/identity.css"] = (Path.Combine(tableDirectory, "identity.css"), Css),
            ["/table.js"] = (Path.Combine(tableDirectory, "table.js"), JavaScript),
            ["/transport.js"] = (Path.Combine(tableDirectory, "transport.js"), JavaScript),
            ["/seats.js"] = (Path.Combine(tableDirectory, "seats.js"), JavaScript),
            ["/session.js"] = (Path.Combine(tableDirectory, "session.js"), JavaScript),
            ["/invitation.js"] = (Path.Combine(tableDirectory, "invitation.js"), JavaScript),
            ["/outcome.js"] = (Path.Combine(tableDirectory, "outcome.js"), JavaScript),
            ["/push.js"] = (Path.Combine(tableDirectory, "push.js"), JavaScript),
            ["/reach.js"] = (Path.Combine(tableDirectory, "reach.js"), JavaScript),
            ["/push-offer.js"] = (Path.Combine(tableDirectory, "push-offer.js"), JavaScript),

            // The service worker, at the root so its scope is the whole table (ADR 0118), and what an installed
            // page and a notification show: the manifest and the icon, as a vector and as the two bitmaps
            // Android asks for.
            ["/sw.js"] = (Path.Combine(tableDirectory, "sw.js"), JavaScript),
            ["/offline.html"] = (Path.Combine(tableDirectory, "offline.html"), StudioResponse.Html),
            ["/offline.js"] = (Path.Combine(tableDirectory, "offline.js"), JavaScript),
            ["/manifest.webmanifest"] = (Path.Combine(tableDirectory, "manifest.webmanifest"), Manifest),
            ["/icon.svg"] = (Path.Combine(tableDirectory, "icon.svg"), Svg),
            ["/brand-mark.svg"] = (Path.Combine(tableDirectory, "brand-mark.svg"), Svg),

            // The display face of the brand (ADR 0158), served here so no page asks another site for a font.
            ["/fonts/marcellus-latin-400.woff2"] = (Path.Combine(tableDirectory, "fonts", "marcellus-latin-400.woff2"), Woff2),
            ["/icon-192.png"] = (Path.Combine(tableDirectory, "icon-192.png"), Png),
            ["/icon-512.png"] = (Path.Combine(tableDirectory, "icon-512.png"), Png),
            ["/icon-maskable-192.png"] = (Path.Combine(tableDirectory, "icon-maskable-192.png"), Png),
            ["/icon-maskable-512.png"] = (Path.Combine(tableDirectory, "icon-maskable-512.png"), Png),
            ["/notification-badge.png"] = (Path.Combine(tableDirectory, "notification-badge.png"), Png),
            ["/card.js"] = (Path.Combine(tableDirectory, "card.js"), JavaScript),
            ["/board.js"] = (Path.Combine(tableDirectory, "board.js"), JavaScript),
            ["/timeline.js"] = (Path.Combine(tableDirectory, "timeline.js"), JavaScript),
            ["/ties.js"] = (Path.Combine(tableDirectory, "ties.js"), JavaScript),
            ["/mat.js"] = (Path.Combine(tableDirectory, "mat.js"), JavaScript),
            ["/hand.js"] = (Path.Combine(tableDirectory, "hand.js"), JavaScript),
            ["/guidance.js"] = (Path.Combine(tableDirectory, "guidance.js"), JavaScript),
            ["/practice.js"] = (Path.Combine(tableDirectory, "practice.js"), JavaScript),
            ["/startup.js"] = (Path.Combine(tableDirectory, "startup.js"), JavaScript),
            ["/feed.js"] = (Path.Combine(tableDirectory, "feed.js"), JavaScript),
            ["/replay.js"] = (Path.Combine(tableDirectory, "replay.js"), JavaScript),
            ["/notes.js"] = (Path.Combine(tableDirectory, "notes.js"), JavaScript),
            ["/waiting.js"] = (Path.Combine(tableDirectory, "waiting.js"), JavaScript),
            ["/slot.js"] = (Path.Combine(tableDirectory, "slot.js"), JavaScript),
            ["/presentation.js"] = (Path.Combine(tableDirectory, "presentation.js"), JavaScript),
            ["/terms.js"] = (Path.Combine(tableDirectory, "terms.js"), JavaScript),
            ["/combat-fx.js"] = (Path.Combine(tableDirectory, "combat-fx.js"), JavaScript),
            ["/feedback.js"] = (Path.Combine(tableDirectory, "feedback.js"), JavaScript),
            ["/feedback-sheet.js"] = (Path.Combine(tableDirectory, "feedback-sheet.js"), JavaScript),

            // An isolated design study with authored sample frames (ADR 0123); it never opens a seat or posts a
            // decision. Its renderer is a bundle built from battle/ into battle-build/, which is not committed: the
            // route is here, the file is there once `npm --prefix battle run build` has run. The bundle's legal
            // notices ship beside it, as esbuild links them.
            ["/battle-lab"] = (Path.Combine(tableDirectory, "battle-lab.html"), StudioResponse.Html),
            ["/battle-lab.css"] = (Path.Combine(tableDirectory, "battle-lab.css"), Css),
            ["/battle-build/game.js"] = (Path.Combine(tableDirectory, "battle-build", "game.js"), JavaScript),
            ["/battle-build/game.js.LEGAL.txt"] = (Path.Combine(tableDirectory, "battle-build", "game.js.LEGAL.txt"), StudioResponse.Plain),
            ["/battle-build/PHASER-LICENSE.txt"] = (Path.Combine(tableDirectory, "battle-build", "PHASER-LICENSE.txt"), StudioResponse.Plain),
            // The effects kit (ADR 0196): a bundle of its own, which the laboratory's and the live one fetch after
            // their first frame, by a name stamped with its own hash when they were built.
            ["/battle-build/fx.js"] = (Path.Combine(tableDirectory, "battle-build", "fx.js"), JavaScript),
            ["/battle-art/eclipse-battle.webp"] = (Path.Combine(tableDirectory, "battle-art", "eclipse-battle.webp"), Webp),
            ["/battle-art/creatures.webp"] = (Path.Combine(tableDirectory, "battle-art", "creatures.webp"), Webp),
            ["/battle-art/base-creature.webp"] = (Path.Combine(tableDirectory, "battle-art", "base-creature.webp"), Webp),
            ["/battle-art/brute.webp"] = (Path.Combine(tableDirectory, "battle-art", "brute.webp"), Webp),
            ["/battle-art/predator.webp"] = (Path.Combine(tableDirectory, "battle-art", "predator.webp"), Webp),
            ["/battle-art/warped.webp"] = (Path.Combine(tableDirectory, "battle-art", "warped.webp"), Webp),
            ["/battle-lab-state.js"] = (Path.Combine(tableDirectory, "battle-lab-state.js"), JavaScript),
            ["/battle-lab-fixture.js"] = (Path.Combine(tableDirectory, "battle-lab-fixture.js"), JavaScript),
            ["/battle-bench.js"] = (Path.Combine(tableDirectory, "battle-bench.js"), JavaScript),

            // The opt-in live renderer completes the game loop for one seat (ADRs 0125–0128). Its modules bundle into
            // live.js and the page loads none of them by name; they are served because every module beside the page
            // is (TableFilesTests), and the laboratory's browser test imports the layout to check its hit targets.
            ["/battle"] = (Path.Combine(tableDirectory, "battle.html"), StudioResponse.Html),
            ["/battle.css"] = (Path.Combine(tableDirectory, "battle.css"), Css),
            ["/battle-combat.js"] = (Path.Combine(tableDirectory, "battle-combat.js"), JavaScript),
            ["/battle-services.js"] = (Path.Combine(tableDirectory, "battle-services.js"), JavaScript),
            ["/battle-reactions.js"] = (Path.Combine(tableDirectory, "battle-reactions.js"), JavaScript),
            ["/battle-inspection.js"] = (Path.Combine(tableDirectory, "battle-inspection.js"), JavaScript),
            ["/battle-growth.js"] = (Path.Combine(tableDirectory, "battle-growth.js"), JavaScript),
            ["/battle-mutations.js"] = (Path.Combine(tableDirectory, "battle-mutations.js"), JavaScript),
            ["/battle-scenes.js"] = (Path.Combine(tableDirectory, "battle-scenes.js"), JavaScript),
            ["/battle-targets.js"] = (Path.Combine(tableDirectory, "battle-targets.js"), JavaScript),
            ["/battle-spellbook.js"] = (Path.Combine(tableDirectory, "battle-spellbook.js"), JavaScript),
            ["/battle-planning.js"] = (Path.Combine(tableDirectory, "battle-planning.js"), JavaScript),
            ["/battle-order.js"] = (Path.Combine(tableDirectory, "battle-order.js"), JavaScript),
            ["/battle-tempo.js"] = (Path.Combine(tableDirectory, "battle-tempo.js"), JavaScript),
            ["/battle-match.js"] = (Path.Combine(tableDirectory, "battle-match.js"), JavaScript),
            ["/scoreboard.js"] = (Path.Combine(tableDirectory, "scoreboard.js"), JavaScript),
            ["/battle-guidance.js"] = (Path.Combine(tableDirectory, "battle-guidance.js"), JavaScript),
            ["/battle-seen.js"] = (Path.Combine(tableDirectory, "battle-seen.js"), JavaScript),
            ["/battle-opponent.js"] = (Path.Combine(tableDirectory, "battle-opponent.js"), JavaScript),
            ["/battle-loading.js"] = (Path.Combine(tableDirectory, "battle-loading.js"), JavaScript),
            ["/battle-upkeep.js"] = (Path.Combine(tableDirectory, "battle-upkeep.js"), JavaScript),
            ["/effect-chips.js"] = (Path.Combine(tableDirectory, "effect-chips.js"), JavaScript),
            ["/battle-history.js"] = (Path.Combine(tableDirectory, "battle-history.js"), JavaScript),
            ["/battle-recap.js"] = (Path.Combine(tableDirectory, "battle-recap.js"), JavaScript),
            ["/battle-playback.js"] = (Path.Combine(tableDirectory, "battle-playback.js"), JavaScript),
            ["/battle-live.js"] = (Path.Combine(tableDirectory, "battle-live.js"), JavaScript),
            ["/battle-seats.js"] = (Path.Combine(tableDirectory, "battle-seats.js"), JavaScript),
            ["/battle-art.js"] = (Path.Combine(tableDirectory, "battle-art.js"), JavaScript),
            ["/battle-evolution-art.js"] = (Path.Combine(tableDirectory, "battle-evolution-art.js"), JavaScript),
            ["/battle-brute-hybrid-art.js"] = (Path.Combine(tableDirectory, "battle-brute-hybrid-art.js"), JavaScript),
            ["/battle-predator-hybrid-art.js"] = (Path.Combine(tableDirectory, "battle-predator-hybrid-art.js"), JavaScript),
            ["/battle-warped-hybrid-art.js"] = (Path.Combine(tableDirectory, "battle-warped-hybrid-art.js"), JavaScript),
            ["/battle-evolution.js"] = (Path.Combine(tableDirectory, "battle-evolution.js"), JavaScript),
            ["/battle-chronology.js"] = (Path.Combine(tableDirectory, "battle-chronology.js"), JavaScript),
            ["/battle-auras.js"] = (Path.Combine(tableDirectory, "battle-auras.js"), JavaScript),
            ["/battle-practice.js"] = (Path.Combine(tableDirectory, "battle-practice.js"), JavaScript),
            ["/battle-tutorial.js"] = (Path.Combine(tableDirectory, "battle-tutorial.js"), JavaScript),
            ["/concepts.js"] = (Path.Combine(tableDirectory, "concepts.js"), JavaScript),
            ["/battle-layout.js"] = (Path.Combine(tableDirectory, "battle-layout.js"), JavaScript),
            ["/battle-timing.js"] = (Path.Combine(tableDirectory, "battle-timing.js"), JavaScript),
            ["/battle-staging.js"] = (Path.Combine(tableDirectory, "battle-staging.js"), JavaScript),
            ["/battle-motion.js"] = (Path.Combine(tableDirectory, "battle-motion.js"), JavaScript),
            ["/battle-ground.js"] = (Path.Combine(tableDirectory, "battle-ground.js"), JavaScript),
            ["/battle-build/live.js"] = (Path.Combine(tableDirectory, "battle-build", "live.js"), JavaScript),
            ["/battle-build/live.js.LEGAL.txt"] = (Path.Combine(tableDirectory, "battle-build", "live.js.LEGAL.txt"), StudioResponse.Plain),

            // The pilot's own page. It is a route of this host rather than a second one, because it reads the
            // same session -- and it is reached only by somebody holding the pilot token, which the console
            // prints and no player's link carries.
            ["/pilot"] = (Path.Combine(tableDirectory, "pilot.html"), StudioResponse.Html),
            ["/pilot.css"] = (Path.Combine(tableDirectory, "pilot.css"), Css),
            ["/pilot.js"] = (Path.Combine(tableDirectory, "pilot.js"), JavaScript),

            // The operator's admin panel: the tables this host is playing, the form that opens one, and the
            // sessions its store holds (ADR 0081). A route of this host for the same reason the pilot is, and
            // fenced the same way: by what the request carries, not by the page being secret.
            ["/admin"] = (Path.Combine(tableDirectory, "admin.html"), StudioResponse.Html),
            ["/admin.css"] = (Path.Combine(tableDirectory, "admin.css"), Css),
            ["/admin.js"] = (Path.Combine(tableDirectory, "admin.js"), JavaScript),
            ["/admin-players.js"] = (Path.Combine(tableDirectory, "admin-players.js"), JavaScript),
            ["/admin-jobs.js"] = (Path.Combine(tableDirectory, "admin-jobs.js"), JavaScript),
            ["/admin-turns.js"] = (Path.Combine(tableDirectory, "admin-turns.js"), JavaScript),
            ["/admin-notices.js"] = (Path.Combine(tableDirectory, "admin-notices.js"), JavaScript),
            ["/admin-void.js"] = (Path.Combine(tableDirectory, "admin-void.js"), JavaScript),
            ["/admin-settings.js"] = (Path.Combine(tableDirectory, "admin-settings.js"), JavaScript),
            ["/admin-overview.js"] = (Path.Combine(tableDirectory, "admin-overview.js"), JavaScript),
            ["/admin-activity.js"] = (Path.Combine(tableDirectory, "admin-activity.js"), JavaScript),
            ["/admin-feedback.js"] = (Path.Combine(tableDirectory, "admin-feedback.js"), JavaScript),
            ["/admin-scenarios.js"] = (Path.Combine(tableDirectory, "admin-scenarios.js"), JavaScript),
            ["/admin-diagnosis.js"] = (Path.Combine(tableDirectory, "admin-diagnosis.js"), JavaScript),
        };

        foreach (var (route, (path, contentType)) in _routes)
        {
            if (contentType == JavaScript && route != "/sw.js" && !route.StartsWith("/battle-build/", StringComparison.Ordinal))
            {
                _modules.Add(path);
            }
        }

        foreach (var art in HorizonArt)
        {
            _routes[$"/battle-art/horizon/{art}.webp"] = (Path.Combine(tableDirectory, "battle-art", "horizon", $"{art}.webp"), Webp);
        }

        foreach (var art in EvolutionArt)
        {
            _routes[$"/battle-art/evolutions/{art}.webp"] = (Path.Combine([tableDirectory, "battle-art", "evolutions", .. $"{art}.webp".Split('/')]), Webp);
        }

        // A page's pictures at the size they are drawn (ADR 0198). Each file is named by its own bytes and derived
        // again when its painting changes, so the folder is read rather than listed here: a list would go stale at
        // every derivation. `page-art.js` and `battle-page-art.js` name the same files, and a test holds them together. The folder is
        // read once: a host running from a checkout is started again after a picture is derived.
        var pageArt = Path.Combine(tableDirectory, "page-art");
        if (Directory.Exists(pageArt))
        {
            foreach (var file in Directory.EnumerateFiles(pageArt, "*.webp"))
            {
                _routes[$"/page-art/{Path.GetFileName(file)}"] = (file, Webp);
            }
        }
    }

    /// <summary>The routes this host serves, so a test can hold them against what the page actually imports.</summary>
    public IReadOnlyCollection<string> Routes => _routes.Keys;

    public StudioResponse Get(string path) => Get(path, ifNoneMatch: null, acceptEncoding: null);

    /// <summary>
    /// A file as the page's browser asks for it: unchanged since its copy (<paramref name="ifNoneMatch" />) is a 304 and
    /// no body; otherwise the bytes, compressed when the browser takes Brotli or gzip, with the tag that names them.
    /// </summary>
    /// <param name="session">
    /// Who is signed in, read by the host from the request's cookie. Only the lobby's page reads it: it is then served
    /// in the copy of that mark, its own tag, <c>Vary: Cookie</c> and kept by the browser alone. Null, or any other file,
    /// is the one copy everyone gets.
    /// </param>
    public StudioResponse Get(string path, string? ifNoneMatch, string? acceptEncoding, SessionMark? session = null)
    {
        if (path == "/favicon.ico")
        {
            return new StudioResponse(204, "image/x-icon", []);
        }

        if (!_routes.TryGetValue(path, out var route))
        {
            return StudioResponse.OfPlainText(404, $"No such page: {path}");
        }

        if (!File.Exists(route.Path))
        {
            return StudioResponse.OfPlainText(500, $"'{route.Path}' is missing. Run the table from the repository root.");
        }

        var marked = session is { } mark && SessionPages.Contains(path) ? mark : (SessionMark?)null;
        var served = marked is { } stamp ? Page(route.Path, stamp) : Served(route.Path, route.ContentType);
        var (encoding, body) = served.For(acceptEncoding);
        var tag = encoding is null ? served.Tag : $"{served.Tag[..^1]}-{encoding}\"";
        var cache = Lasting(route.ContentType) ? LastingCache : RevalidatedCache;
        List<KeyValuePair<string, string>> headers =
        [
            new("ETag", tag),
            new("Cache-Control", marked is null ? cache : PrivateRevalidatedCache),
            new("Vary", marked is null ? "Accept-Encoding" : "Accept-Encoding, Cookie"),
        ];
        if (Matches(ifNoneMatch, served.Tag))
        {
            return new StudioResponse(304, route.ContentType, [], headers);
        }

        if (encoding is not null)
        {
            headers.Add(new("Content-Encoding", encoding));
        }

        return new StudioResponse(200, route.ContentType, body, headers);
    }

    /// <summary>
    /// Images and the font: kept a day by the browser and used while it asks again for a week, since a deploy changes
    /// them rarely and a stale one is only a picture. Everything else -- pages, scripts, styles, the worker -- is asked
    /// again on every load, so a deploy reaches every page at its next load (ADR 0118), and answered 304 when it did
    /// not change (ADR 0166).
    /// </summary>
    public const string LastingCache = "public, max-age=86400, stale-while-revalidate=604800";

    public const string RevalidatedCache = "no-cache";

    /// <summary>
    /// A page stamped with who is signed in: asked again on every load like every page, and kept by the browser alone,
    /// so nothing between the host and the phone hands one person's copy to another.
    /// </summary>
    public const string PrivateRevalidatedCache = "no-cache, private";

    // The pages served in one copy for each session mark (ADR 0209): the lobby alone, where the sign-in panel holds its
    // room from the first paint. `/` serves the lobby by that route.
    private static readonly HashSet<string> SessionPages = new(StringComparer.Ordinal) { "/lobby" };

    private static bool Lasting(string contentType) => contentType is Png or Webp or Woff2;

    // Whether the browser's copy is this one, in whichever encoding it was given.
    private static bool Matches(string? ifNoneMatch, string tag)
    {
        if (string.IsNullOrWhiteSpace(ifNoneMatch))
        {
            return false;
        }

        var bare = tag[..^1];
        return ifNoneMatch.Split(',').Select(one => one.Trim().Replace("W/", string.Empty, StringComparison.Ordinal))
            .Any(one => one == "*" || one == tag || (one.StartsWith(bare + "-", StringComparison.Ordinal) && one.EndsWith('"')));
    }

    // Each file is read once, hashed once and compressed once, and read again only when it changed on disk: what a
    // developer editing the pages while the host runs expects, and nothing a deployed image ever does.
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, ServedFile> _served = new(StringComparer.Ordinal);

    private ServedFile Served(string path, string contentType)
    {
        if (contentType == StudioResponse.Html)
        {
            return Page(path);
        }

        if (_modules.Contains(path))
        {
            return Module(path);
        }

        return Unchanged(path, contentType);
    }

    // A file's bytes as they are on disk.
    private ServedFile Unchanged(string path, string contentType)
    {
        var written = File.GetLastWriteTimeUtc(path);
        if (_served.TryGetValue(path, out var held) && held.Written == written)
        {
            return held;
        }

        var made = ServedFile.Read(path, written, compress: !Lasting(contentType));
        _served[path] = made;
        return made;
    }

    // The page's own modules: every one of them, and every name one gives another, carries the release's tag, so
    // a page of one deploy cannot run a module of another. Each module is named by the one tag of them all, not by its
    // own: `./account.js?v=<release>` is the same address in the page and in every module that imports it, so the
    // browser runs it once. `ways.js` of one deploy importing `account.js` of the one before refused to load, and the
    // return from Discord stayed on "Checking your sign-in…". The worker keeps its bare name, since a worker is
    // registered at one address, and the bundles are named by their own tags below. A module loaded later by
    // `import('./picture.js')` is named the same way, or it would be a second copy of one the page already runs.
    private readonly HashSet<string> _modules = new(StringComparer.Ordinal);

    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, (string Release, ServedFile File)> _stampedModules = new(StringComparer.Ordinal);

    [GeneratedRegex("(?<lead>\\b(?:from|import)\\s*\\(?\\s*)(?<quote>['\"])(?<name>\\./[^'\"?#:/]+\\.js)\\k<quote>")]
    private static partial Regex ImportedModule();

    private ServedFile Module(string path)
    {
        var release = Release();
        var raw = Unchanged(path, JavaScript);
        if (_stampedModules.TryGetValue(path, out var held) && held.Release == release && held.File.Written == raw.Written)
        {
            return held.File;
        }

        var stamped = ImportedModule().Replace(Encoding.UTF8.GetString(raw.Raw), match =>
            _routes.ContainsKey(match.Groups["name"].Value[1..])
                ? $"{match.Groups["lead"].Value}{match.Groups["quote"].Value}{match.Groups["name"].Value}?v={release}{match.Groups["quote"].Value}"
                : match.Value);
        var made = ServedFile.Of(Encoding.UTF8.GetBytes(stamped), raw.Written, compress: true);
        _stampedModules[path] = (release, made);
        return made;
    }

    // The release's tag: the hash of every module's bytes as they are on disk, so it changes with any one of them.
    private string Release()
    {
        var tags = _modules.Order(StringComparer.Ordinal).Select(path => File.Exists(path) ? Unchanged(path, JavaScript).Tag : "-");
        return Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(string.Join('\n', tags))))[..12];
    }

    // A page names its stylesheets and the battle's bundles with the tag of the file it names
    // (`battle-build/live.js?v=<tag>`), so the page and what it runs are the same deploy's. Every one of them is answered
    // no-cache, but a cache between the host and the phone may keep a script longer than it was told, and a page of one
    // deploy running the bundle of another dies at its first missing element: renaming `coach-continue` to `coach-again`
    // left every battle on "Connecting…". The page's own modules are named by the release's tag, as every module
    // that imports one names it (above). The bundles import no module beside the page by name. They do fetch the effects kit, `battle-build/fx.js`,
    // by a name that carries the hash of the kit they were built with (ADR 0196). The host does not read that
    // `?v`: it serves the kit it has, and the hash keeps a cache keyed by address from mixing two deploys.
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, StampedPage> _pages = new(StringComparer.Ordinal);

    [GeneratedRegex("(?<lead>\\b(?:src|href)=\")(?<name>[^\"?#:]+\\.(?:js|css))\"")]
    private static partial Regex NamedAsset();

    // A page in the copy of a session mark: `<html data-session="in">` or `"out"`, each stamped, tagged and compressed
    // once, and kept apart, so a tag of one copy is never answered 304 for the other.
    [GeneratedRegex("<html\\b", RegexOptions.IgnoreCase)]
    private static partial Regex HtmlElement();

    private ServedFile Page(string path, SessionMark? session = null)
    {
        var written = File.GetLastWriteTimeUtc(path);
        var release = Release();
        var key = session is { } mark ? $"{path}#{Mark(mark)}" : path;
        if (_pages.TryGetValue(key, out var held) && held.Written == written && held.Release == release && held.Names.All(one => TagOf(one.Route) == one.Tag))
        {
            return held.File;
        }

        var names = new List<(string Route, string? Tag)>();
        var stamped = NamedAsset().Replace(File.ReadAllText(path), match =>
        {
            var route = "/" + match.Groups["name"].Value.TrimStart('/');
            if (!_routes.TryGetValue(route, out var named))
            {
                return match.Value;
            }

            if (_modules.Contains(named.Path))
            {
                return $"{match.Groups["lead"].Value}{match.Groups["name"].Value}?v={release}\"";
            }

            var tag = TagOf(route);
            names.Add((route, tag));
            return tag is null ? match.Value : $"{match.Groups["lead"].Value}{match.Groups["name"].Value}?v={tag[1..13]}\"";
        });

        if (session is { } said)
        {
            stamped = HtmlElement().Replace(stamped, $"<html data-session=\"{Mark(said)}\"", 1);
        }

        var made = new StampedPage(written, release, [.. names], ServedFile.Of(Encoding.UTF8.GetBytes(stamped), written, compress: true));
        _pages[key] = made;
        return made.File;
    }

    private static string Mark(SessionMark mark) => mark == SessionMark.In ? "in" : "out";

    // The tag of the file a route serves, or none while it is missing (the battle's bundle before it is built).
    private string? TagOf(string route)
    {
        var (path, contentType) = _routes[route];
        return File.Exists(path) ? Served(path, contentType).Tag : null;
    }

    private sealed record StampedPage(DateTime Written, string Release, IReadOnlyList<(string Route, string? Tag)> Names, ServedFile File);
}
