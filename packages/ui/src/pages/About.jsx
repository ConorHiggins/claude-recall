import './About.css';

export default function About() {
  return (
    <div className="about-page">
      <h1 className="about-title">About Claude Recall</h1>
      <p className="about-subtitle">A local session browser for Claude Code</p>

      <section className="about-section">
        <h2>What is this?</h2>
        <p>
          Claude Recall indexes your Claude Code conversation history and makes it browsable,
          searchable, and resumable from a web UI. It runs entirely on your machine — no data
          leaves your device except for optional AI-generated summaries, which use the Anthropic API.
        </p>
      </section>

      <section className="about-section">
        <h2>How it works</h2>
        <div className="about-steps">
          <div className="about-step">
            <div className="step-number">1</div>
            <div>
              <strong>File watching</strong>
              <p>A background daemon watches <code>~/.claude/projects/</code> for new and updated session files. Every Claude Code session is stored there as a <code>.jsonl</code> file.</p>
            </div>
          </div>
          <div className="about-step">
            <div className="step-number">2</div>
            <div>
              <strong>Indexing</strong>
              <p>Each session file is parsed to extract conversation turns, code snippets, file changes, PR links, and metadata. This is stored in a local SQLite database at <code>~/.claude-recall/recall.db</code>.</p>
            </div>
          </div>
          <div className="about-step">
            <div className="step-number">3</div>
            <div>
              <strong>Hooks</strong>
              <p>Claude Code hooks fire when a session ends (<code>SessionEnd</code>) or is compacted (<code>PostCompact</code>). These trigger re-indexing and optional summary generation.</p>
            </div>
          </div>
          <div className="about-step">
            <div className="step-number">4</div>
            <div>
              <strong>Summaries</strong>
              <p>Sessions that meet a threshold (duration &gt; 5 min and turns ≥ 5, tool calls ≥ 10, or a PR was created) are eligible for AI-generated summaries. Requires <code>ANTHROPIC_API_KEY</code> to be set.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="about-section">
        <h2>Data sources</h2>
        <div className="about-table">
          <div className="about-row">
            <code>~/.claude/projects/**/*.jsonl</code>
            <span>Full session transcripts — turns, tool calls, file edits</span>
          </div>
          <div className="about-row">
            <code>~/.claude/history.jsonl</code>
            <span>Opening prompt of every session ever run (used for stubs of older sessions)</span>
          </div>
          <div className="about-row">
            <code>~/.claude/settings.json</code>
            <span>Where Claude Recall writes its <code>SessionEnd</code> and <code>PostCompact</code> hooks on first run</span>
          </div>
          <div className="about-row">
            <code>~/.claude-recall/recall.db</code>
            <span>Local SQLite database — all indexed session data</span>
          </div>
        </div>
      </section>

      <section className="about-section">
        <h2>Resuming a session</h2>
        <p>
          On any session detail page, click <strong>Copy resume command</strong> to copy a command like:
        </p>
        <pre className="about-code">cd /path/to/project && claude --resume &lt;session-id&gt;</pre>
        <p>Paste it into your terminal to resume the conversation exactly where you left off.</p>
      </section>

      <section className="about-section">
        <h2>Debugging</h2>
        <div className="about-steps">
          <div className="about-step">
            <div className="step-icon">🔍</div>
            <div>
              <strong>Sessions not appearing?</strong>
              <p>Run the backfill script manually: <code>cd /path/to/claude-recall && node packages/daemon/src/backfill.js</code></p>
            </div>
          </div>
          <div className="about-step">
            <div className="step-icon">🔍</div>
            <div>
              <strong>Hooks not firing?</strong>
              <p>Check that <code>~/.claude/settings.json</code> contains <code>SessionEnd</code> and <code>PostCompact</code> entries. Restart the daemon to re-install them if missing.</p>
            </div>
          </div>
          <div className="about-step">
            <div className="step-icon">🔍</div>
            <div>
              <strong>Summaries not generating?</strong>
              <p>Ensure <code>ANTHROPIC_API_KEY</code> is set in your shell profile and the daemon was restarted after adding it. Check <code>/health</code> — <code>summaryEnabled</code> should be <code>true</code>.</p>
            </div>
          </div>
          <div className="about-step">
            <div className="step-icon">🔍</div>
            <div>
              <strong>Daemon not starting?</strong>
              <p>Run <code>npm run dev</code> from the claude-recall directory. Check that port 3842 is not in use: <code>lsof -i :3842</code></p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
