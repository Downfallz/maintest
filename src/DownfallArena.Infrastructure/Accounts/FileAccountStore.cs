using System.Security.Cryptography;
using System.Text;
using DownfallArena.Application.Accounts;
using DownfallArena.Application.Accounts.Ports;
using DownfallArena.SharedKernel.Identifiers;

namespace DownfallArena.Infrastructure.Accounts;

/// <summary>
/// Accounts as files under one root, for a laptop's table. A record is written beside its place and moved onto
/// it, so a reader never sees half of one; an index entry is moved without overwriting, which is the
/// create-if-absent the registry relies on. A conditional removal reads then deletes, so it and every index write
/// take one lock: otherwise a name reserved between the read and the delete would be the one deleted. The lock is
/// the process's, which is what a laptop's table is: one host over one directory. The version is the hash of the record
/// as read. A conditional write or removal compares it with the file under the same lock.
/// </summary>
public sealed class FileAccountStore : IAccountStore
{
    private static readonly SemaphoreSlim Indexes = new(1, 1);

    public FileAccountStore(string rootDirectory)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(rootDirectory);
        RootDirectory = Path.GetFullPath(rootDirectory);
    }

    public string RootDirectory { get; }

    public async Task<Account?> FindAsync(AccountId id, CancellationToken cancellationToken = default) =>
        await ReadAsync(AccountDocuments.AccountPath(id), cancellationToken) is { } json ? AccountDocuments.ReadAccount(json) : null;

    public async Task<AccountRead?> ReadAsync(AccountId id, CancellationToken cancellationToken = default) =>
        await ReadAsync(AccountDocuments.AccountPath(id), cancellationToken) is { } json ? new AccountRead(AccountDocuments.ReadAccount(json), VersionOf(json)) : null;

    private static string VersionOf(string json) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(json)));

    public async Task<IReadOnlyList<Account>> ListAsync(CancellationToken cancellationToken = default)
    {
        var directory = FullPath(AccountDocuments.AccountsPrefix);
        if (!Directory.Exists(directory))
        {
            return [];
        }

        var accounts = new List<Account>();
        // A staged write ends in .tmp, and an account deleted while the directory is read is not listed.
        foreach (var path in Directory.EnumerateFiles(directory, "*.json").Where(path => path.EndsWith(".json", StringComparison.Ordinal)))
        {
            if (await ReadAsync(Path.GetRelativePath(RootDirectory, path), cancellationToken) is { } json)
            {
                accounts.Add(AccountDocuments.ReadAccount(json));
            }
        }

        return accounts;
    }

    public Task<IReadOnlyList<AccountId>> ListIdsAsync(CancellationToken cancellationToken = default)
    {
        var directory = FullPath(AccountDocuments.AccountsPrefix);
        IReadOnlyList<AccountId> ids = Directory.Exists(directory)
            ? [.. Directory.EnumerateFiles(directory, "*.json")
                .Select(path => AccountDocuments.AccountOf(AccountDocuments.AccountsPrefix + Path.GetFileName(path)))
                .OfType<AccountId>()]
            : [];
        return Task.FromResult(ids);
    }

    public async Task SaveAsync(Account account, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(account);
        await WriteAsync(AccountDocuments.AccountPath(account.Id), AccountDocuments.Write(account), overwrite: true, cancellationToken);
    }

    public Task<bool> SaveIfUnchangedAsync(Account account, string version, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(account);
        ArgumentException.ThrowIfNullOrWhiteSpace(version);
        var path = AccountDocuments.AccountPath(account.Id);
        return ExclusivelyAsync(
            async () => await IsVersionAsync(path, version, cancellationToken)
                && await WriteAsync(path, AccountDocuments.Write(account), overwrite: true, cancellationToken),
            cancellationToken);
    }

    public Task<bool> DeleteAsync(AccountId id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Delete(AccountDocuments.AccountPath(id)));

    public Task<bool> DeleteIfUnchangedAsync(AccountId id, string version, CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(version);
        var path = AccountDocuments.AccountPath(id);
        return ExclusivelyAsync(async () => await IsVersionAsync(path, version, cancellationToken) && Delete(path), cancellationToken);
    }

    private async Task<bool> IsVersionAsync(string relative, string version, CancellationToken cancellationToken) =>
        await ReadAsync(relative, cancellationToken) is { } json && string.Equals(VersionOf(json), version, StringComparison.Ordinal);

    public async Task<AccountId?> FindBySubjectAsync(ExternalIdentity identity, CancellationToken cancellationToken = default) =>
        await ReadAsync(AccountDocuments.SubjectPath(identity), cancellationToken) is { } json ? AccountDocuments.ReadSubject(json) : null;

    public async Task<SubjectRead?> ReadSubjectAsync(ExternalIdentity identity, CancellationToken cancellationToken = default) =>
        await ReadAsync(AccountDocuments.SubjectPath(identity), cancellationToken) is { } json ? new SubjectRead(AccountDocuments.ReadSubject(json), VersionOf(json)) : null;

    public async Task<bool> TryBindSubjectAsync(ExternalIdentity identity, AccountId account, CancellationToken cancellationToken = default) =>
        await BindSubjectAsync(identity, account, over: null, cancellationToken) is not null;

    /// <summary>The binding written carries a mark of its own, so even one naming the same account hashes to a new version (#1261).</summary>
    public async Task<string?> BindSubjectAsync(ExternalIdentity identity, AccountId account, string? over, CancellationToken cancellationToken = default)
    {
        var path = AccountDocuments.SubjectPath(identity);
        var json = AccountDocuments.WriteSubject(account);
        var written = await ExclusivelyAsync(
            async () => over is null
                ? await WriteAsync(path, json, overwrite: false, cancellationToken)
                : await IsVersionAsync(path, over, cancellationToken) && await WriteAsync(path, json, overwrite: true, cancellationToken),
            cancellationToken);
        return written ? VersionOf(json) : null;
    }

    public Task<bool> UnbindSubjectAsync(ExternalIdentity identity, AccountId account, CancellationToken cancellationToken = default) =>
        ExclusivelyAsync(async () => await FindBySubjectAsync(identity, cancellationToken) == account && Delete(AccountDocuments.SubjectPath(identity)), cancellationToken);

    public Task<bool> UnbindSubjectIfUnchangedAsync(ExternalIdentity identity, string version, CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(version);
        var path = AccountDocuments.SubjectPath(identity);
        return ExclusivelyAsync(async () => await IsVersionAsync(path, version, cancellationToken) && Delete(path), cancellationToken);
    }

    public async Task<UsernameReservation?> FindUsernameAsync(Username username, CancellationToken cancellationToken = default) =>
        await ReadAsync(AccountDocuments.NamePath(username), cancellationToken) is { } json ? AccountDocuments.ReadName(json) : null;

    public Task<bool> TryReserveUsernameAsync(UsernameReservation reservation, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(reservation);
        return ExclusivelyAsync(() => WriteAsync(AccountDocuments.NamePath(reservation.Username), AccountDocuments.Write(reservation), overwrite: false, cancellationToken), cancellationToken);
    }

    public Task<bool> ReleaseUsernameAsync(UsernameReservation reservation, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(reservation);
        return ExclusivelyAsync(
            async () => await FindUsernameAsync(reservation.Username, cancellationToken) is { } held
                && held.Account == reservation.Account
                && held.ReservedAt == reservation.ReservedAt
                && Delete(AccountDocuments.NamePath(reservation.Username)),
            cancellationToken);
    }

    public async Task<byte[]> SessionKeyAsync(CancellationToken cancellationToken = default)
    {
        await ExclusivelyAsync(async () => await ReadAsync(AccountDocuments.SessionKeyPath, cancellationToken) is null
            && await WriteAsync(AccountDocuments.SessionKeyPath, AccountDocuments.NewSessionKey(), overwrite: false, cancellationToken), cancellationToken);
        return AccountDocuments.ReadSessionKey((await ReadAsync(AccountDocuments.SessionKeyPath, cancellationToken))!);
    }

    private static async Task<bool> ExclusivelyAsync(Func<Task<bool>> change, CancellationToken cancellationToken)
    {
        await Indexes.WaitAsync(cancellationToken);
        try
        {
            return await change();
        }
        finally
        {
            Indexes.Release();
        }
    }

    private string FullPath(string relative) => Path.Combine(RootDirectory, relative);

    private async Task<string?> ReadAsync(string relative, CancellationToken cancellationToken)
    {
        try
        {
            return await File.ReadAllTextAsync(FullPath(relative), cancellationToken);
        }
        catch (Exception exception) when (exception is FileNotFoundException or DirectoryNotFoundException)
        {
            return null;
        }
    }

    private async Task<bool> WriteAsync(string relative, string json, bool overwrite, CancellationToken cancellationToken)
    {
        var path = FullPath(relative);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var staged = $"{path}.{Guid.NewGuid():N}.tmp";
        await File.WriteAllTextAsync(staged, json, cancellationToken);
        try
        {
            if (!overwrite && File.Exists(path))
            {
                return false;
            }

            File.Move(staged, path, overwrite);
            return true;
        }
        catch (IOException) when (!overwrite && File.Exists(path))
        {
            return false;
        }
        finally
        {
            File.Delete(staged);
        }
    }

    private bool Delete(string relative)
    {
        var path = FullPath(relative);
        if (!File.Exists(path))
        {
            return false;
        }

        File.Delete(path);
        return true;
    }
}
