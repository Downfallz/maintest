namespace DownfallArena.Application.Accounts.Friends;

/// <summary>
/// An account's list as it was read, and the version it was read at (#1286): the hourly job takes a gone account's
/// links off the others' lists while the API writes them, and the job's write may not lose the API's.
/// </summary>
public sealed record FriendListRead(FriendList List, string? Version);
