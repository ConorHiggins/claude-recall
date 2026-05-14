import { Router } from 'express';
import { parseSessionFile } from '../../indexer/parseSession.js';
import { upsertSession } from '../../indexer/upsertSession.js';
import { meetsSummaryThreshold } from '../../summariser/threshold.js';
import { generateSummary } from '../../summariser/index.js';

export function hooksRouter(db) {
  const router = Router();

  router.post('/session-end', async (req, res) => {
    const { session_id, transcript_path } = req.body;
    if (!session_id || !transcript_path) {
      return res.status(400).json({ error: 'Missing session_id or transcript_path' });
    }

    console.log(`[hooks] SessionEnd received for ${session_id}`);
    res.json({ ok: true });

    // Re-index the session from the final transcript
    try {
      const session = await parseSessionFile(transcript_path);
      if (session.id) {
        upsertSession(db, session);

        // Check if we should auto-generate a summary
        const stored = db.prepare(`
          SELECT s.*, COUNT(DISTINCT p.id) as pr_count
          FROM sessions s
          LEFT JOIN pr_links p ON p.session_id = s.id
          WHERE s.id = ?
          GROUP BY s.id
        `).get(session_id);

        if (stored && !stored.summary && meetsSummaryThreshold(stored)) {
          generateSummary(db, session_id).catch(err =>
            console.error('[hooks] Summary generation failed:', err.message)
          );
        }
      }
    } catch (err) {
      console.error('[hooks] Error processing SessionEnd:', err.message);
    }
  });

  router.post('/post-compact', (req, res) => {
    const { session_id, compact_summary, trigger } = req.body;
    if (!session_id) return res.status(400).json({ error: 'Missing session_id' });

    console.log(`[hooks] PostCompact received for ${session_id} (${trigger})`);

    if (compact_summary) {
      db.prepare(`
        INSERT INTO compaction_summaries (session_id, triggered_at, summary_text)
        VALUES (?, ?, ?)
      `).run(session_id, new Date().toISOString(), compact_summary);
      console.log(`[hooks] Compaction summary stored for ${session_id}`);
    }

    res.json({ ok: true });
  });

  return router;
}
