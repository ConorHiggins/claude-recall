import { createReadStream } from 'fs';
import { createInterface } from 'readline';
import { join } from 'path';
import { homedir } from 'os';

const HISTORY_PATH = join(homedir(), '.claude', 'history.jsonl');

function projectPathFromRaw(raw) {
  if (!raw) return null;
  // Normalise home dir
  return raw.replace(/^~/, homedir());
}

function projectNameFromPath(path) {
  if (!path) return null;
  return path.split('/').filter(Boolean).pop() || null;
}

export async function backfillHistory(db) {
  // Get all session IDs already indexed so we don't double-count
  const indexed = new Set(
    db.prepare('SELECT id FROM sessions').all().map(r => r.id)
  );

  const insertStub = db.prepare(`
    INSERT OR IGNORE INTO sessions
      (id, title, first_message, project_path, cwd, started_at, status)
    VALUES (?, ?, ?, ?, ?, ?, 'stub')
  `);

  const insertFts = db.prepare(`
    INSERT OR IGNORE INTO sessions_fts (session_id, title, summary, first_message)
    VALUES (?, ?, ?, ?)
  `);

  let added = 0;
  let skipped = 0;

  const rl = createInterface({
    input: createReadStream(HISTORY_PATH),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }

    const { display, timestamp, project, sessionId } = entry;
    if (!display) continue;

    // Skip if we already have a full session for this ID
    if (sessionId && indexed.has(sessionId)) {
      skipped++;
      continue;
    }

    // Generate a deterministic stub ID from timestamp + project if no sessionId
    const id = sessionId || `stub-${timestamp}-${(project || '').replace(/\W/g, '')}`;

    if (indexed.has(id)) { skipped++; continue; }

    const projectPath = projectPathFromRaw(project);
    const title = display.length > 80 ? `${display.slice(0, 80)}…` : display;
    const startedAt = timestamp ? new Date(timestamp).toISOString() : null;

    insertStub.run(id, title, display.slice(0, 300), projectPath, projectPath, startedAt);
    insertFts.run(id, title, null, display.slice(0, 300));

    indexed.add(id);
    added++;
  }

  return { added, skipped };
}
