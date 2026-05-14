#!/usr/bin/env node
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { getDb } from './db/index.js';
import { parseSessionFile } from './indexer/parseSession.js';
import { upsertSession } from './indexer/upsertSession.js';
import { backfillHistory } from './indexer/backfillHistory.js';

const CLAUDE_PROJECTS_DIR = join(homedir(), '.claude', 'projects');

function findSessionFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'subagents' && entry.name !== 'memory') {
        results.push(...findSessionFiles(fullPath));
      }
    } else if (entry.isFile() && entry.name.endsWith('.jsonl') && !entry.name.endsWith('.meta.jsonl')) {
      results.push(fullPath);
    }
  }
  return results;
}

async function run() {
  const db = getDb();
  const files = findSessionFiles(CLAUDE_PROJECTS_DIR);

  console.log(`Found ${files.length} session file(s) to backfill.\n`);

  let success = 0;
  let skipped = 0;
  let failed = 0;

  for (const [i, filePath] of files.entries()) {
    const label = `[${i + 1}/${files.length}]`;
    try {
      const session = await parseSessionFile(filePath);
      if (!session.id) {
        console.log(`${label} ⚠ Skipped (no session ID): ${filePath}`);
        skipped++;
        continue;
      }
      upsertSession(db, session);
      console.log(
        `${label} ✓ ${session.id.slice(0, 8)} | ${session.title || '(no title)'} | ` +
        `${session.userTurnCount} turns, ${session.toolCallCount} tool calls, ` +
        `${session.prLinks.length} PRs, ${session.codeSnippets.length} snippets`
      );
      success++;
    } catch (err) {
      console.error(`${label} ✗ Failed: ${filePath}\n  ${err.message}`);
      failed++;
    }
  }

  console.log(`\nFull sessions: ${success} indexed, ${skipped} skipped, ${failed} failed.`);

  console.log('\nBackfilling history stubs from ~/.claude/history.jsonl...');
  try {
    const { added, skipped: histSkipped } = await backfillHistory(db);
    console.log(`History stubs: ${added} added, ${histSkipped} already indexed.`);
  } catch (err) {
    console.error('History backfill failed:', err.message);
  }
}

run();
