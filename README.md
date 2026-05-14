# Claude Recall

A local session browser for [Claude Code](https://claude.ai/code). Browse, search, and resume your Claude Code conversations from a web UI — everything stays on your machine.

## What it does

- **Indexes** all your Claude Code sessions from `~/.claude/projects/` into a local SQLite database
- **Browsable UI** — view sessions by project, read full conversation transcripts, see file changes and code snippets
- **Search** across all sessions and code snippets with full-text search
- **Starred projects** — pin your most-visited projects in the sidebar
- **AI summaries** — optionally generate a one-paragraph summary for each session (requires an Anthropic API key)
- **Resume** any session with a one-click command: `claude --resume <session-id>`

## Requirements

- macOS (the install script uses launchd and pfctl)
- [Node.js](https://nodejs.org) 18 or later
- [Claude Code](https://claude.ai/code)

## Installation

```bash
git clone https://github.com/ConorHiggins/claude-recall.git
cd claude-recall
npm run install:all
sudo npm run launchd:install
```

This will:
1. Build the UI
2. Install a LaunchAgent so the daemon starts automatically on login
3. Set up port forwarding (port 80 → 3842) so the app is available at **http://claude-recall.localhost**

If you have an Anthropic API key and want AI-generated summaries, set it before running the install:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
sudo npm run launchd:install
```

## Uninstall

```bash
sudo npm run launchd:uninstall
```

This removes the LaunchAgent, the port-forwarding LaunchDaemon, and cleans up the pfctl rules. Your session database at `~/.claude-recall/recall.db` is left in place.

## Development

```bash
npm run dev
```

Starts the daemon with `--watch` and the Vite dev server concurrently. The production LaunchAgent is automatically paused while dev is running and restored on exit.

Open **http://localhost:5173** in your browser during development.

## How it works

The daemon watches `~/.claude/projects/` for `.jsonl` session files and indexes them into `~/.claude-recall/recall.db`. It also registers two Claude Code hooks on first run:

- `SessionEnd` — re-indexes the session and optionally generates a summary when a conversation ends
- `PostCompact` — stores the compaction summary when Claude compresses a long context

Session data never leaves your machine except for optional summary generation, which calls the Anthropic API.

## License

[MIT](LICENSE)
