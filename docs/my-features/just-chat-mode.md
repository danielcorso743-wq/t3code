# Just-chat mode: skipped

Feature 11. Researched, then skipped. The roadmap says: "if it can't be done well, write down why and skip it."

## What it would need

A thread type where the agent's coding tools (editing files, running commands) are off, so each message is cheaper.

## What each provider allows

| Provider                                      | Can tools be turned off? | How                                                                                                                          |
| --------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Claude                                        | **Yes**                  | The Claude Agent SDK accepts `tools: []` (T3 Code's commit-message generator already runs Claude with no tools).             |
| Codex                                         | Partly                   | A read-only sandbox with approvals set to "never" makes commands fail, but the tools stay in the prompt, so little is saved. |
| Cursor, Grok, OpenCode, Antigravity, Kiro, fx | Partly                   | They can be made to refuse tool use, but the tools are still sent with every message.                                        |
| Pi                                            | No (today)               | Its `--no-tools` flag is reserved by T3 Code.                                                                                |
| Muse Code                                     | No                       | It only has "ask me" and "unrestricted".                                                                                     |

Also:

- No permission mode in T3 Code denies tools automatically, and `docs/internals/03_providers.md` forbids faking one by auto-answering approvals.
- T3 Code has no chat-only interaction mode. The interaction mode is only `default` or `plan`, and sends reset it.

## Why skip

- **It's only real for Claude.** For everyone else, "off" means "refuse", which saves almost no usage, and that's the point of the feature.
- **Doing it for Claude means changing T3 Code's core.** It needs a new per-thread flag in the contracts, the orchestration runtime policy (`RuntimePolicy.ts`), and the Claude adapter's session options (`ClaudeAdapterV2.ts`, a very large file). These are the riskiest official files to carry in a fork, and every upstream sync would touch them.
- **The cheap alternative isn't chat.** T3 Code's text-generation path (one prompt in, one answer out) has no streaming, no history and no interrupt. Building chat on it would feel broken.

## If you want it later (Claude only)

1. Add a `toolsDisabled` field to `ProviderAdapterV2RuntimePolicy` and set it from a new thread flag in `RuntimePolicy.layerFromProjectStore`.
2. In `ClaudeAdapterV2.makeQueryOptions`, when it's set: pass `tools: []`, `permissionMode: "dontAsk"`, and no T3 MCP servers.
3. Show the toggle only for Claude threads, behind a My Features switch.
4. First measure the real saving (compare a normal Claude prompt with `--tools ""`).
