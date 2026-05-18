#!/usr/bin/env node
import { existsSync, rmSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { execSync } from 'child_process';

const PLIST_LABEL = 'com.claude-recall.daemon';
const PLIST_PATH = join(homedir(), 'Library', 'LaunchAgents', `${PLIST_LABEL}.plist`);

if (!existsSync(PLIST_PATH)) {
  console.log('Claude Recall login item not found — nothing to remove.');
  process.exit(0);
}

try {
  execSync(`launchctl unload "${PLIST_PATH}"`, { stdio: 'ignore' });
} catch { /* already unloaded */ }

rmSync(PLIST_PATH);
console.log('✓ Claude Recall login item removed.');
