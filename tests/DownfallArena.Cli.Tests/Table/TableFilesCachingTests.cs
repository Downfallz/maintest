using System.IO.Compression;
using System.Text;
using DownfallArena.Cli.Table;

namespace DownfallArena.Cli.Tests.Table;

/// <summary>
/// How the table's files reach a phone (ADR 0166): tagged, answered 304 when the phone's copy is current, compressed
/// when it takes Brotli or gzip, kept a day when they are pictures, asked again on every load when they are not, and
/// read again when they changed on disk.
/// </summary>
public sealed class TableFilesCachingTests : IDisposable
{
    private static readonly string Shipped = Path.Combine(AppContext.BaseDirectory, "table");

    private readonly string _copy = Path.Combine(Path.GetTempPath(), $"table-files-{Guid.CreateVersion7():N}");

    public void Dispose()
    {
        if (Directory.Exists(_copy))
        {
            Directory.Delete(_copy, recursive: true);
        }
    }

    private static TableFiles Files => new(Shipped);

    private static string Header(DownfallArena.Cli.Studio.StudioResponse response, string name) =>
        response.Headers!.Single(header => header.Key == name).Value;

    [Fact]
    public void A_file_the_phone_already_holds_is_answered_304_with_no_body()
    {
        var files = Files;
        var tag = Header(files.Get("/lobby.js"), "ETag");

        var again = files.Get("/lobby.js", tag, acceptEncoding: null);

        again.Status.ShouldBe(304);
        again.Body.ShouldBeEmpty();
    }

    [Fact]
    public void A_copy_held_compressed_is_current_too()
    {
        var files = Files;
        var tag = Header(files.Get("/lobby.js", null, "gzip, deflate, br"), "ETag");

        files.Get("/lobby.js", tag, "gzip, deflate, br").Status.ShouldBe(304);
        files.Get("/lobby.js", tag, null).Status.ShouldBe(304, "the bytes are the same file, whatever they were sent in");
    }

    [Fact]
    public void Another_tag_is_answered_with_the_file()
    {
        Files.Get("/lobby.js", "\"0000\"", null).Status.ShouldBe(200);
    }

    [Theory]
    [InlineData("gzip, deflate, br", "br")]
    [InlineData("gzip", "gzip")]
    public void A_script_is_sent_compressed_to_a_browser_that_takes_it_and_reads_back_as_the_file(string accepted, string encoding)
    {
        var raw = File.ReadAllBytes(Path.Combine(Shipped, "motion.js"));

        var answer = Files.Get("/motion.js", null, accepted);

        Header(answer, "Content-Encoding").ShouldBe(encoding);
        answer.Body.Length.ShouldBeLessThan(raw.Length);
        Decompressed(answer.Body, encoding).ShouldBe(raw);
    }

    [Theory]
    [InlineData("gzip, br;q=0", "gzip")]
    [InlineData("br;q=0, gzip;q=0.5", "gzip")]
    [InlineData("gzip;q=0", null)]
    [InlineData("br;q=0, gzip;q=0", null)]
    public void An_encoding_the_browser_refuses_with_a_zero_quality_is_never_sent(string accepted, string? encoding)
    {
        var answer = Files.Get("/lobby.js", null, accepted);

        answer.Headers!.SingleOrDefault(header => header.Key == "Content-Encoding").Value.ShouldBe(encoding);
    }

    [Fact]
    public void A_browser_that_takes_no_compression_is_sent_the_file_as_it_is()
    {
        var answer = Files.Get("/motion.js", null, null);

        answer.Headers!.ShouldNotContain(header => header.Key == "Content-Encoding");
        answer.Body.ShouldBe(File.ReadAllBytes(Path.Combine(Shipped, "motion.js")));
    }

    [Fact]
    public void Pages_and_scripts_are_asked_again_on_every_load_and_pictures_kept_a_day()
    {
        var files = Files;

        Header(files.Get("/lobby"), "Cache-Control").ShouldBe(TableFiles.RevalidatedCache);
        Header(files.Get("/sw.js"), "Cache-Control").ShouldBe(TableFiles.RevalidatedCache);
        Header(files.Get("/icon-192.png"), "Cache-Control").ShouldBe(TableFiles.LastingCache);
        Header(files.Get("/fonts/marcellus-latin-400.woff2"), "Cache-Control").ShouldBe(TableFiles.LastingCache);
    }

    [Fact]
    public void A_picture_is_never_compressed_again()
    {
        Files.Get("/icon-192.png", null, "br").Headers!.ShouldNotContain(header => header.Key == "Content-Encoding");
    }

    [Fact]
    public async Task A_file_changed_on_disk_is_read_again_under_a_new_tag()
    {
        Directory.CreateDirectory(_copy);
        var page = Path.Combine(_copy, "lobby.html");
        await File.WriteAllTextAsync(page, "<title>before</title>", TestContext.Current.CancellationToken);
        var files = new TableFiles(_copy);
        var before = files.Get("/lobby");

        await File.WriteAllTextAsync(page, "<title>after</title>", TestContext.Current.CancellationToken);
        File.SetLastWriteTimeUtc(page, DateTime.UtcNow.AddMinutes(1));
        var after = files.Get("/lobby", Header(before, "ETag"), null);

        after.Status.ShouldBe(200);
        Encoding.UTF8.GetString(after.Body).ShouldContain("after");
        Header(after, "ETag").ShouldNotBe(Header(before, "ETag"));
    }

    [Fact]
    public void The_lobby_is_stamped_with_who_is_signed_in_in_its_html_element()
    {
        var files = Files;

        Text(files.Get("/lobby", null, null, SessionMark.In)).ShouldContain("<html data-session=\"in\"");
        Text(files.Get("/lobby", null, null, SessionMark.Out)).ShouldContain("<html data-session=\"out\"");
    }

    [Fact]
    public void A_lobby_asked_without_a_mark_is_the_one_copy_of_today()
    {
        var answer = Files.Get("/lobby", null, null);

        Text(answer).ShouldNotContain("data-session");
        Header(answer, "Vary").ShouldBe("Accept-Encoding");
        Header(answer, "Cache-Control").ShouldBe(TableFiles.RevalidatedCache);
    }

    [Fact]
    public void Each_mark_has_its_own_tag_and_a_304_never_crosses_them()
    {
        var files = Files;
        var signedIn = files.Get("/lobby", null, "br", SessionMark.In);
        var signedOut = files.Get("/lobby", null, "br", SessionMark.Out);

        Header(signedIn, "ETag").ShouldNotBe(Header(signedOut, "ETag"));
        files.Get("/lobby", Header(signedIn, "ETag"), "br", SessionMark.Out).Status.ShouldBe(200);
        files.Get("/lobby", Header(signedOut, "ETag"), "br", SessionMark.In).Status.ShouldBe(200);
        files.Get("/lobby", Header(signedOut, "ETag"), "br", SessionMark.Out).Status.ShouldBe(304);
        files.Get("/lobby", Header(signedOut, "ETag"), null, SessionMark.Out).Status.ShouldBe(304, "the same copy, whatever it was sent in");
    }

    [Theory]
    [InlineData(SessionMark.In)]
    [InlineData(SessionMark.Out)]
    internal void A_marked_lobby_varies_by_cookie_and_is_kept_by_the_browser_alone(SessionMark mark)
    {
        var answer = Files.Get("/lobby", null, null, mark);

        Header(answer, "Vary").ShouldBe("Accept-Encoding, Cookie");
        Header(answer, "Cache-Control").ShouldBe(TableFiles.PrivateRevalidatedCache);
    }

    [Theory]
    [InlineData(SessionMark.In)]
    [InlineData(SessionMark.Out)]
    internal void A_304_of_a_marked_lobby_says_it_varies_by_cookie_too(SessionMark mark)
    {
        var files = Files;
        var tag = Header(files.Get("/lobby", null, null, mark), "ETag");

        var again = files.Get("/lobby", tag, null, mark);

        again.Status.ShouldBe(304);
        Header(again, "Vary").ShouldBe("Accept-Encoding, Cookie");
        Header(again, "Cache-Control").ShouldBe(TableFiles.PrivateRevalidatedCache);
    }

    [Theory]
    [InlineData("/rules", SessionMark.In)]
    [InlineData("/rules", SessionMark.Out)]
    [InlineData("/battle", SessionMark.In)]
    [InlineData("/lobby.js", SessionMark.In)]
    [InlineData("/icon-192.png", SessionMark.Out)]
    internal void Every_other_file_keeps_its_one_copy_whatever_the_mark(string route, SessionMark mark)
    {
        var files = Files;
        var plain = files.Get(route, null, null);

        var marked = files.Get(route, null, null, mark);

        marked.Body.ShouldBe(plain.Body);
        Header(marked, "ETag").ShouldBe(Header(plain, "ETag"));
        Header(marked, "Vary").ShouldBe("Accept-Encoding");
        Header(marked, "Cache-Control").ShouldBe(Header(plain, "Cache-Control"));
    }

    private static string Text(DownfallArena.Cli.Studio.StudioResponse response) => Encoding.UTF8.GetString(response.Body);

    private static byte[] Decompressed(byte[] body, string encoding)
    {
        using var input = new MemoryStream(body);
        using Stream reading = encoding == "br" ? new BrotliStream(input, CompressionMode.Decompress) : new GZipStream(input, CompressionMode.Decompress);
        using var output = new MemoryStream();
        reading.CopyTo(output);
        return output.ToArray();
    }
}
