# code-reviewer lessons (branch claude/issues-1427-1428-lobby-agnamf)

- A "reads no store" test over an empty substitute store: mutate the code to read through the store and see which assertion goes red; the substitute's null answer trips the result assertion first, so the `ReceivedCalls()` one is never the message that explains why (#1428, 846ac7e).
