import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { PORT } from '../config.js';

const CLAUDE_SETTINGS_PATH = join(homedir(), '.claude', 'settings.json');

const SESSION_END_CMD =
  `cat | curl -s -X POST http://localhost:${PORT}/api/hooks/session-end -H 'Content-Type: application/json' -d @-`;
const POST_COMPACT_CMD =
  `cat | curl -s -X POST http://localhost:${PORT}/api/hooks/post-compact -H 'Content-Type: application/json' -d @-`;

function hasHook(hooks, eventName, command) {
  const entries = hooks?.[eventName] || [];
  return entries.some(entry =>
    (entry.hooks || []).some(h => h.command === command)
  );
}

export function installHooks() {
  let settings = {};
  if (existsSync(CLAUDE_SETTINGS_PATH)) {
    try {
      settings = JSON.parse(readFileSync(CLAUDE_SETTINGS_PATH, 'utf8'));
    } catch {
      console.warn('[hooks] Could not parse ~/.claude/settings.json — skipping hook install');
      return;
    }
  }

  if (!settings.hooks) settings.hooks = {};
  let changed = false;

  if (!hasHook(settings.hooks, 'SessionEnd', SESSION_END_CMD)) {
    settings.hooks.SessionEnd = settings.hooks.SessionEnd || [];
    settings.hooks.SessionEnd.push({
      hooks: [{ type: 'command', command: SESSION_END_CMD }],
    });
    changed = true;
    console.log('[hooks] Registered SessionEnd hook');
  }

  if (!hasHook(settings.hooks, 'PostCompact', POST_COMPACT_CMD)) {
    settings.hooks.PostCompact = settings.hooks.PostCompact || [];
    settings.hooks.PostCompact.push({
      hooks: [{ type: 'command', command: POST_COMPACT_CMD }],
    });
    changed = true;
    console.log('[hooks] Registered PostCompact hook');
  }

  if (changed) {
    writeFileSync(CLAUDE_SETTINGS_PATH, JSON.stringify(settings, null, 2), 'utf8');
    console.log('[hooks] Updated ~/.claude/settings.json');
  } else {
    console.log('[hooks] Hooks already installed, skipping');
  }
}
