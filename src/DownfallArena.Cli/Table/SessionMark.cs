namespace DownfallArena.Cli.Table;

/// <summary>
/// Who the lobby's page says is signed in, stamped by the host into its <c>&lt;html&gt;</c> element before any script
/// runs (docs/tabletop/slow-network-invitation-plan.md, G1). Read from the session cookie's signature and age alone,
/// with no store read: a session refused only for its account's raised generation reads <see cref="In" /> for one load,
/// and <c>/api/me</c> stays the last word.
/// </summary>
internal enum SessionMark
{
    /// <summary>No session, a forged one, or one past its lifetime.</summary>
    Out,

    /// <summary>A session this host signed, not past its lifetime: a member's or a guest's alike.</summary>
    In,
}
