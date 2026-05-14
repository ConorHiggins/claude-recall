export function upsertSession(db, session) {
  const upsert = db.prepare(`
    INSERT INTO sessions (id, title, first_message, project_path, cwd, git_branch,
      started_at, ended_at, duration_seconds, user_turn_count, tool_call_count, status)
    VALUES (:id, :title, :firstMessage, :projectPath, :cwd, :gitBranch,
      :startedAt, :endedAt, :durationSeconds, :userTurnCount, :toolCallCount, 'completed')
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      first_message = excluded.first_message,
      ended_at = excluded.ended_at,
      duration_seconds = excluded.duration_seconds,
      user_turn_count = excluded.user_turn_count,
      tool_call_count = excluded.tool_call_count,
      status = 'completed'
  `);

  const deletePrevPrs = db.prepare(`DELETE FROM pr_links WHERE session_id = ?`);
  const insertPr = db.prepare(`
    INSERT INTO pr_links (session_id, pr_number, pr_url, pr_repository, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const deletePrevSnippets = db.prepare(`DELETE FROM code_snippets WHERE session_id = ?`);
  const insertSnippet = db.prepare(`
    INSERT INTO code_snippets (session_id, language, content, context_before, turn_index)
    VALUES (?, ?, ?, ?, ?)
  `);

  const deletePrevChanges = db.prepare(`DELETE FROM file_changes WHERE session_id = ?`);
  const insertChange = db.prepare(`
    INSERT INTO file_changes (session_id, file_path, old_content, new_content, turn_index)
    VALUES (?, ?, ?, ?, ?)
  `);

  const deletePrevTurns = db.prepare(`DELETE FROM turns WHERE session_id = ?`);
  const insertTurn = db.prepare(`
    INSERT INTO turns (session_id, role, content, timestamp, turn_index)
    VALUES (?, ?, ?, ?, ?)
  `);

  const deleteFts = db.prepare(`DELETE FROM sessions_fts WHERE session_id = ?`);
  const insertFts = db.prepare(`
    INSERT INTO sessions_fts (session_id, title, summary, first_message)
    VALUES (?, ?, ?, ?)
  `);
  const deleteSnippetFts = db.prepare(`DELETE FROM snippets_fts WHERE session_id = ?`);
  const insertSnippetFts = db.prepare(`
    INSERT INTO snippets_fts (session_id, content, context_before)
    VALUES (?, ?, ?)
  `);

  const doInsert = () => {
    db.exec('BEGIN');
    upsert.run({
      id: session.id,
      title: session.title,
      firstMessage: session.firstMessage,
      projectPath: session.projectPath,
      cwd: session.cwd,
      gitBranch: session.gitBranch,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      durationSeconds: session.durationSeconds ?? 0,
      userTurnCount: session.userTurnCount,
      toolCallCount: session.toolCallCount,
    });

    deletePrevPrs.run(session.id);
    const seenPrUrls = new Set();
    for (const pr of session.prLinks) {
      if (!seenPrUrls.has(pr.prUrl)) {
        seenPrUrls.add(pr.prUrl);
        insertPr.run(session.id, pr.prNumber, pr.prUrl, pr.prRepository, pr.createdAt);
      }
    }

    deletePrevSnippets.run(session.id);
    for (const s of session.codeSnippets) {
      insertSnippet.run(session.id, s.language, s.content, s.contextBefore, s.turnIndex);
    }

    deletePrevChanges.run(session.id);
    for (const c of session.fileChanges) {
      insertChange.run(session.id, c.filePath, c.oldContent, c.newContent, c.turnIndex);
    }

    deletePrevTurns.run(session.id);
    for (const t of session.turns) {
      insertTurn.run(session.id, t.role, t.content, t.timestamp, t.turnIndex);
    }

    deleteFts.run(session.id);
    insertFts.run(session.id, session.title, null, session.firstMessage);

    deleteSnippetFts.run(session.id);
    for (const s of session.codeSnippets) {
      insertSnippetFts.run(session.id, s.content, s.contextBefore);
    }
    db.exec('COMMIT');
  };

  try {
    doInsert();
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
