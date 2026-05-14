import { Router } from 'express';

export function sessionsRouter(db) {
  const router = Router();

  // List all sessions, grouped by project
  router.get('/', (req, res) => {
    const { project, search, hasPr, hasSnippets } = req.query;

    let query = `
      SELECT s.*,
        COUNT(DISTINCT p.id) as pr_count,
        COUNT(DISTINCT c.id) as snippet_count,
        COUNT(DISTINCT f.id) as file_change_count
      FROM sessions s
      LEFT JOIN pr_links p ON p.session_id = s.id
      LEFT JOIN code_snippets c ON c.session_id = s.id
      LEFT JOIN file_changes f ON f.session_id = s.id
    `;
    const conditions = [];
    const params = [];

    if (project) { conditions.push('s.project_path = ?'); params.push(project); }
    if (hasPr === 'true') { conditions.push('pr_count > 0'); }
    if (hasSnippets === 'true') { conditions.push('snippet_count > 0'); }

    if (search) {
      // Escape FTS special characters and wrap in quotes for phrase safety
      const ftsQuery = `"${search.replace(/"/g, ' ')}"`;
      conditions.push(`s.id IN (
        SELECT session_id FROM sessions_fts WHERE sessions_fts MATCH ?
        UNION
        SELECT session_id FROM snippets_fts WHERE snippets_fts MATCH ?
      )`);
      params.push(ftsQuery, ftsQuery);
    }

    if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
    query += ' GROUP BY s.id ORDER BY s.started_at DESC';

    res.json(db.prepare(query).all(...params));
  });

  // List distinct projects
  router.get('/projects', (req, res) => {
    const rows = db.prepare(`
      SELECT project_path, COUNT(*) as session_count,
        MAX(started_at) as last_active
      FROM sessions
      WHERE project_path IS NOT NULL
      GROUP BY project_path
      ORDER BY last_active DESC
    `).all();
    res.json(rows);
  });

  // On-demand summary generation
  router.post('/:id/summarise', async (req, res) => {
    const { generateSummary } = await import('../../summariser/index.js');
    const session = db.prepare('SELECT id FROM sessions WHERE id = ?').get(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(400).json({ error: 'ANTHROPIC_API_KEY not set. Add it to your shell profile and restart the daemon.' });
    }

    const summary = await generateSummary(db, req.params.id);
    if (!summary) return res.status(500).json({ error: 'Summary generation failed' });
    res.json({ summary });
  });

  // Get a single session with all related data
  router.get('/:id', (req, res) => {
    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });

    session.prLinks = db.prepare(`
      SELECT pr_number, pr_url, pr_repository, MIN(created_at) as created_at
      FROM pr_links WHERE session_id = ?
      GROUP BY pr_url ORDER BY created_at
    `).all(req.params.id);
    session.codeSnippets = db.prepare('SELECT * FROM code_snippets WHERE session_id = ? ORDER BY turn_index').all(req.params.id);
    session.fileChanges = db.prepare('SELECT * FROM file_changes WHERE session_id = ? ORDER BY turn_index').all(req.params.id);
    session.compactionSummaries = db.prepare('SELECT * FROM compaction_summaries WHERE session_id = ? ORDER BY triggered_at').all(req.params.id);
    session.turns = db.prepare('SELECT * FROM turns WHERE session_id = ? ORDER BY turn_index, id').all(req.params.id);

    res.json(session);
  });

  return router;
}
