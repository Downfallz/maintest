# code-reviewer lessons (branch claude/fix-issues-1241-1426-1422-qkw8wx)

- A scanner widened with a second trigger that writes the same state variable (`assigned = open.length` for an object's `value:` key) overwrites the first trigger's open state: `el.title = fn({ value: v }) + 'Tier'` went from flagged on main to silent. Probe the new trigger nested inside the old one, against the `origin/main` copy (#1426, bf0f086).
- A source list widened to two inputs with a "was read" assertion on only one: breaking the second's field name (`post.words.fr` to `.frr`) stayed green. Ask for one "was read" per input (#1241, bf0f086).
