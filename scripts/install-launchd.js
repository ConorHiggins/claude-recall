#!/usr/bin/env node
/**
 * Installs the Claude Recall daemon as a login item and sets up port forwarding
 * so the app is reachable at http://claude-recall.localhost (no port number).
 *
 * Run: sudo npm run launchd:install
 *
 * What this does:
 *   1. Builds the UI (packages/ui/dist)
 *   2. Installs a LaunchAgent (~/.../LaunchAgents) that starts the daemon on login
 *   3. Writes a pfctl anchor rule to /etc/pf.anchors/claude-recall (port 80 → 3842)
 *   4. Adds the anchor to /etc/pf.conf (if not already present)
 *   5. Installs a LaunchDaemon (/Library/LaunchDaemons) that loads the rule on boot
 *
 * ANTHROPIC_API_KEY: if set in your current shell, it is embedded in the LaunchAgent
 * plist so the daemon can generate summaries. Re-run if you rotate the key.
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = join(__dirname, '..');

// ── Require root ──────────────────────────────────────────────────────────────
if (process.getuid() !== 0) {
  console.error('Error: this script must be run with sudo.');
  console.error('  sudo npm run launchd:install');
  process.exit(1);
}

// When running under sudo, the real user's home dir is available via SUDO_USER
const REAL_USER = process.env.SUDO_USER || process.env.USER;
const REAL_HOME = execSync(`eval echo ~${REAL_USER}`, { encoding: 'utf8' }).trim();
const NODE_PATH = process.execPath;
const DAEMON_ENTRY = join(PROJECT_DIR, 'packages', 'daemon', 'src', 'index.js');
const LOG_DIR = join(REAL_HOME, '.claude-recall');
const LAUNCH_AGENTS_DIR = join(REAL_HOME, 'Library', 'LaunchAgents');

// LaunchAgent (runs as the user, starts the Node.js daemon)
const AGENT_LABEL = 'com.claude-recall.daemon';
const AGENT_PLIST_PATH = join(LAUNCH_AGENTS_DIR, `${AGENT_LABEL}.plist`);

// LaunchDaemon (runs as root, loads pfctl rule on every boot)
const PORTFWD_LABEL = 'com.claude-recall.portforward';
const PORTFWD_PLIST_PATH = join('/Library', 'LaunchDaemons', `${PORTFWD_LABEL}.plist`);

// pfctl
const PF_ANCHOR_FILE = '/etc/pf.anchors/claude-recall';
const PF_CONF = '/etc/pf.conf';
const DAEMON_PORT = 3842;
const PUBLIC_PORT = 80;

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
const agentPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${AGENT_LABEL}</string>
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

if (existsSync(AGENT_PLIST_PATH)) {
  try { execSync(`launchctl unload "${AGENT_PLIST_PATH}"`, { stdio: 'ignore' }); } catch { /* ok */ }
}
writeFileSync(AGENT_PLIST_PATH, agentPlist, 'utf8');
// Load the agent as the real (non-root) user
execSync(`su "${REAL_USER}" -c 'launchctl load "${AGENT_PLIST_PATH}"'`);
console.log('✓ LaunchAgent installed (daemon starts on login).');

// ── pfctl anchor ──────────────────────────────────────────────────────────────
const anchorRule = [
  `# Claude Recall: forward port ${PUBLIC_PORT} → ${DAEMON_PORT}`,
  `rdr pass on lo0 proto tcp from any to 127.0.0.1 port ${PUBLIC_PORT} -> 127.0.0.1 port ${DAEMON_PORT}`,
  `rdr pass on en0 proto tcp from any to any port ${PUBLIC_PORT} -> 127.0.0.1 port ${DAEMON_PORT}`,
  '',
].join('\n');

writeFileSync(PF_ANCHOR_FILE, anchorRule, 'utf8');
console.log(`✓ pfctl anchor written to ${PF_ANCHOR_FILE}.`);

// Add anchor references to /etc/pf.conf if not already present
let pfConf = existsSync(PF_CONF) ? readFileSync(PF_CONF, 'utf8') : '';
if (!pfConf.includes('claude-recall')) {
  pfConf += `\n# Claude Recall port forwarding\nrdr-anchor "claude-recall"\nanchor "claude-recall"\n`;
  writeFileSync(PF_CONF, pfConf, 'utf8');
  console.log(`✓ Added anchor references to ${PF_CONF}.`);
} else {
  console.log(`  (pfctl anchor already present in ${PF_CONF})`);
}

// Activate now so the rule is live immediately without a reboot
try {
  execSync(`pfctl -a "claude-recall" -f "${PF_ANCHOR_FILE}"`, { stdio: 'ignore' });
  execSync('pfctl -e', { stdio: 'ignore' });
  console.log('✓ pfctl rules loaded (port forwarding active now).');
} catch {
  console.log('  (pfctl activation skipped — will take effect on next boot)');
}

// ── LaunchDaemon to persist port forwarding across reboots ───────────────────
const portfwdPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${PORTFWD_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/sbin/pfctl</string>
    <string>-a</string>
    <string>claude-recall</string>
    <string>-f</string>
    <string>${PF_ANCHOR_FILE}</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>StandardErrorPath</key>
  <string>${LOG_DIR}/portforward.error.log</string>
</dict>
</plist>`;

if (existsSync(PORTFWD_PLIST_PATH)) {
  try { execSync(`launchctl unload "${PORTFWD_PLIST_PATH}"`, { stdio: 'ignore' }); } catch { /* ok */ }
}
writeFileSync(PORTFWD_PLIST_PATH, portfwdPlist, 'utf8');
execSync(`launchctl load "${PORTFWD_PLIST_PATH}"`);
console.log('✓ LaunchDaemon installed (port forwarding persists across reboots).');

// ── Done ──────────────────────────────────────────────────────────────────────
console.log('');
console.log('Claude Recall is running. Open http://claude-recall.localhost in your browser.');
console.log(`  Logs:   ${LOG_DIR}/daemon.log`);
console.log(`  Errors: ${LOG_DIR}/daemon.error.log`);
if (!apiKey) {
  console.log('');
  console.log('⚠  ANTHROPIC_API_KEY was not set — summary generation will be disabled.');
  console.log('   Set the key in your shell, then re-run: sudo npm run launchd:install');
}
