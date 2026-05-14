import { watch } from 'chokidar';
import { join } from 'path';
import { homedir } from 'os';
import { parseSessionFile } from './parseSession.js';
import { upsertSession } from './upsertSession.js';

const CLAUDE_PROJECTS_DIR = join(homedir(), '.claude', 'projects');

export function startIndexer(db) {
  console.log(`[indexer] Watching ${CLAUDE_PROJECTS_DIR}`);

  const watcher = watch(`${CLAUDE_PROJECTS_DIR}/**/!(*.meta).jsonl`, {
    ignored: /subagents/,
    persistent: true,
    ignoreInitial: false,
    awaitWriteFinish: { stabilityThreshold: 2000, pollInterval: 500 },
  });

  watcher
    .on('add', filePath => indexFile(db, filePath))
    .on('change', filePath => indexFile(db, filePath))
    .on('error', err => console.error('[indexer] error:', err));
}

async function indexFile(db, filePath) {
  try {
    const session = await parseSessionFile(filePath);
    if (session.id) {
      upsertSession(db, session);
      console.log(`[indexer] Indexed ${session.id} (${session.userTurnCount} turns)`);
    }
  } catch (err) {
    console.error(`[indexer] Failed to index ${filePath}:`, err.message);
  }
}
