export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      title TEXT,
      first_message TEXT,
      project_path TEXT,
      cwd TEXT,
      git_branch TEXT,
      started_at TEXT,
      ended_at TEXT,
      duration_seconds INTEGER,
      user_turn_count INTEGER DEFAULT 0,
      tool_call_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'completed',
      summary TEXT,
      summary_generated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS compaction_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      triggered_at TEXT,
      summary_text TEXT,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS pr_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      pr_number INTEGER,
      pr_url TEXT,
      pr_repository TEXT,
      created_at TEXT,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS code_snippets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      language TEXT,
      content TEXT,
      context_before TEXT,
      context_after TEXT,
      turn_index INTEGER,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS file_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      file_path TEXT,
      old_content TEXT,
      new_content TEXT,
      turn_index INTEGER,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS turns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT,
      timestamp TEXT,
      turn_index INTEGER,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS sessions_fts USING fts5(
      session_id UNINDEXED,
      title,
      summary,
      first_message,
      tokenize='porter unicode61'
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS snippets_fts USING fts5(
      session_id UNINDEXED,
      content,
      context_before,
      tokenize='porter unicode61'
    );
  `);

  // One-time fix: stubs that were later fully indexed but whose status was never updated
  db.exec(`
    UPDATE sessions SET status = 'completed'
    WHERE status = 'stub' AND user_turn_count > 0
  `);
}
