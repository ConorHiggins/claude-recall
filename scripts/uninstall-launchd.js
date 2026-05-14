#!/usr/bin/env node
import { existsSync, rmSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { execSync } from 'child_process';

if (process.getuid() !== 0) {
  console.error('Error: this script must be run with sudo.');
  console.error('  sudo npm run launchd:uninstall');
  process.exit(1);
}

const REAL_USER = process.env.SUDO_USER || process.env.USER;
const REAL_HOME = execSync(`eval echo ~${REAL_USER}`, { encoding: 'utf8' }).trim();

const AGENT_PLIST = join(REAL_HOME, 'Library', 'LaunchAgents', 'com.claude-recall.daemon.plist');
const PORTFWD_PLIST = join('/Library', 'LaunchDaemons', 'com.claude-recall.portforward.plist');
const PF_ANCHOR_FILE = '/etc/pf.anchors/claude-recall';
const PF_CONF = '/etc/pf.conf';

let removed = 0;

if (existsSync(AGENT_PLIST)) {
  try { execSync(`launchctl unload "${AGENT_PLIST}"`, { stdio: 'ignore' }); } catch { /* ok */ }
  rmSync(AGENT_PLIST);
  console.log('✓ LaunchAgent removed.');
  removed++;
} else {
  console.log('  LaunchAgent not found — skipping.');
}

if (existsSync(PORTFWD_PLIST)) {
  try { execSync(`launchctl unload "${PORTFWD_PLIST}"`, { stdio: 'ignore' }); } catch { /* ok */ }
  rmSync(PORTFWD_PLIST);
  console.log('✓ Port-forwarding LaunchDaemon removed.');
  removed++;
} else {
  console.log('  Port-forwarding LaunchDaemon not found — skipping.');
}

// Flush the pfctl anchor
try {
  execSync('pfctl -a "claude-recall" -F all', { stdio: 'ignore' });
  console.log('✓ pfctl anchor rules flushed.');
} catch { /* pf may not be enabled */ }

if (existsSync(PF_ANCHOR_FILE)) {
  rmSync(PF_ANCHOR_FILE);
  console.log(`✓ Removed ${PF_ANCHOR_FILE}.`);
}

// Remove the two lines we added to /etc/pf.conf
if (existsSync(PF_CONF)) {
  const original = readFileSync(PF_CONF, 'utf8');
  const cleaned = original
    .replace(/\n# Claude Recall port forwarding\nrdr-anchor "claude-recall"\nanchor "claude-recall"\n/, '');
  if (cleaned !== original) {
    writeFileSync(PF_CONF, cleaned, 'utf8');
    console.log(`✓ Removed anchor references from ${PF_CONF}.`);
  }
}

if (removed === 0) {
  console.log('Nothing to remove.');
}
