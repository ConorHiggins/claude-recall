#!/usr/bin/env node
import { getDb } from './db/index.js';
import { startIndexer } from './indexer/index.js';
import { startServer } from './server/index.js';
import { installHooks } from './hooks/install.js';
import { backfillHistory } from './indexer/backfillHistory.js';

const db = getDb();
startServer(db);
startIndexer(db);
installHooks();

// Sync history.jsonl stubs on every startup to catch sessions that occurred while offline
backfillHistory(db)
  .then(({ added }) => {
    if (added > 0) console.log(`[startup] Imported ${added} history stub(s) from ~/.claude/history.jsonl`);
  })
  .catch(err => console.warn('[startup] History backfill skipped:', err.message));
