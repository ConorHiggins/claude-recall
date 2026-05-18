#!/usr/bin/env node
/**
 * Installs the Claude Recall daemon as a login item so it starts automatically on login.
 *
 * Run: npm run launchd:install
 *
 * ANTHROPIC_API_KEY: if set in your current shell, it is embedded in the plist so the
 * daemon can generate summaries. Re-run if you rotate the key.
 */
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = join(__dirname, '..');
const NODE_PATH = process.execPath;
const DAEMON_ENTRY = join(PROJECT_DIR, 'packages', 'daemon', 'src', 'index.js');
const LOG_DIR = join(homedir(), '.claude-recall');
const LAUNCH_AGENTS_DIR = join(homedir(), 'Library', 'LaunchAgents');
const PLIST_LABEL = 'com.claude-recall.daemon';
const PLIST_PATH = join(LAUNCH_AGENTS_DIR, `${PLIST_LABEL}.plist`);

const apiKey = process.env.ANTHROPIC_API_KEY || '';

// ── Build UI ──────────────────────────────────────────────────────────────────
console.log('Building UI…');
try {
  execSync('npm run build:ui', { cwd: PROJECT_DIR, stdio: 'inherit' });
} catch {
  console.error('UI build failed. Fix build errors and re-run.');
  process.exit(1);
}

// ── LaunchAgent plist ─────────────────────────────────────────────────────────
const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${PLIST_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${NODE_PATH}</string>
    <string>${DAEMON_ENTRY}</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${PROJECT_DIR}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>ANTHROPIC_API_KEY</key>
    <string>${apiKey}</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${LOG_DIR}/daemon.log</string>
  <key>StandardErrorPath</key>
  <string>${LOG_DIR}/daemon.error.log</string>
</dict>
</plist>`;

mkdirSync(LOG_DIR, { recursive: true });
mkdirSync(LAUNCH_AGENTS_DIR, { recursive: true });

if (existsSync(PLIST_PATH)) {
  try { execSync(`launchctl unload "${PLIST_PATH}"`, { stdio: 'ignore' }); } catch { /* ok */ }
}
writeFileSync(PLIST_PATH, plist, 'utf8');
execSync(`launchctl load "${PLIST_PATH}"`);

console.log('✓ Claude Recall daemon registered as a login item.');
console.log(`  Logs:   ${LOG_DIR}/daemon.log`);
console.log(`  Errors: ${LOG_DIR}/daemon.error.log`);
if (!apiKey) {
  console.log('');
  console.log('⚠  ANTHROPIC_API_KEY was not set — summary generation will be disabled.');
  console.log('   Set the key in your shell, then re-run: npm run launchd:install');
}
console.log('');
console.log('Claude Recall is running. Open http://localhost:3842 in your browser.');
