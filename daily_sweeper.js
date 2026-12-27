/**
 * daily_sweeper.js - Checks that today has a Short and makes one if it is missing.
 * Also posts the first comment on a Short that has just gone public.
 * Usage: node daily_sweeper.js [--dry-run]
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { getNextPublishSlotISO } = require('./schedule_config');
const { getRecentChannelVideos, postFirstComments } = require('./yt_uploader');
const { checkPublishWatch, notifyRunError } = require('./slack_notify');
const { isExternalPaused } = require('./usage_ledger');

const STATE_PATH = path.join(__dirname, 'autopilot_state.json');

async function runSweeper() {
  const dryRun = process.argv.includes('--dry-run');
  if (!dryRun) {
    await postFirstComments(require('./channel_rules.json').video_queue)
      .catch((e) => console.warn(`First comment not posted: ${e.message}`));
  }
  const today = new Date().toISOString().slice(0, 10);
  const live = await getRecentChannelVideos(20);
  try {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    const watch = await checkPublishWatch({ state, live, dryRun });
    if (watch.changed && !dryRun) {
      fs.writeFileSync(STATE_PATH, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
    }
  } catch (e) {
    console.warn(`Slack publish watch skipped: ${e.message}`);
  }
  const match = live.find((v) => (v.publishAt || v.publishedAt || '').startsWith(today));
  if (match) {
    console.log(`OK: today has "${match.title}" (${match.id}).`);
    return;
  }
  try {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    const ext = await isExternalPaused('tiny-whys', today);
    if (state.paused || ((state.pausedUntil || '') >= today) || ext.paused) {
      console.log(`Tiny Whys is paused${ext.paused ? ' (via Studio)' : ''} — skipping sweeper heal.`);
      return;
    }
  } catch { /* ignore */ }
  if (!getNextPublishSlotISO().startsWith(today)) {
    console.log("Too late for today's slot. Tomorrow's run will continue as normal.");
    return;
  }
  console.log("Today's Short is missing. Making it now.");
  if (dryRun) return;
  const runKey = process.env.TINYWHYS_SLACK_KEY || process.env.GITHUB_RUN_ID || String(process.pid);
  process.env.TINYWHYS_SLACK_KEY = runKey;
  const r = spawnSync('node', ['daily_autopilot.js', '--heal'], {
    cwd: __dirname,
    stdio: 'inherit',
    env: { ...process.env, TINYWHYS_SLACK_KEY: runKey }
  });
  if (r.status !== 0) throw new Error(`Heal run failed with exit code ${r.status}`);
}

if (require.main === module) {
  runSweeper().catch(async (err) => {
    console.error('Sweeper failed:', err.message);
    if (!process.argv.includes('--dry-run')) await notifyRunError(err);
    process.exit(1);
  });
}

module.exports = { runSweeper };
