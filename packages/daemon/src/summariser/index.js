import Anthropic from '@anthropic-ai/sdk';

const SUMMARY_PROMPT = `You are summarising a Claude Code session for a developer's personal session log.

Given the conversation turns below, write a concise summary covering:
- What was accomplished (1–3 sentences)
- Key decisions made or approaches taken
- Any open questions or next steps left unresolved

Write in plain prose, 150–250 words. Do not use bullet points. Do not address the user directly.`;

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ apiKey });
}

function buildTranscript(turns) {
  // Limit to avoid exceeding context — take first 40 turns, truncate each to 1000 chars
  return turns
    .slice(0, 40)
    .map(t => `${t.role === 'user' ? 'User' : 'Claude'}: ${t.content.slice(0, 1000)}`)
    .join('\n\n');
}

export async function generateSummary(db, sessionId) {
  const client = getClient();
  if (!client) {
    console.warn('[summariser] ANTHROPIC_API_KEY not set — skipping summary for', sessionId);
    return null;
  }

  const turns = db
    .prepare('SELECT role, content FROM turns WHERE session_id = ? ORDER BY turn_index, id')
    .all(sessionId);

  if (turns.length === 0) {
    console.warn('[summariser] No turns found for', sessionId);
    return null;
  }

  const transcript = buildTranscript(turns);

  try {
    console.log(`[summariser] Generating summary for ${sessionId}...`);
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      messages: [
        { role: 'user', content: `${SUMMARY_PROMPT}\n\n---\n\n${transcript}` },
      ],
    });

    const summary = response.content[0]?.text?.trim() || null;
    if (summary) {
      const now = new Date().toISOString();
      db.prepare(`
        UPDATE sessions SET summary = ?, summary_generated_at = ? WHERE id = ?
      `).run(summary, now, sessionId);
      db.prepare(`
        UPDATE sessions_fts SET summary = ? WHERE session_id = ?
      `).run(summary, sessionId);
      console.log(`[summariser] Summary saved for ${sessionId}`);
    }
    return summary;
  } catch (err) {
    console.error(`[summariser] Failed to generate summary for ${sessionId}:`, err.message);
    return null;
  }
}
