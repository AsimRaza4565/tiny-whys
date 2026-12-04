/**
 * daily_sweeper.js - Checks that today has a Short and makes one if it is missing.
 * Also posts the first comment on a Short that has just gone public.
 * Usage: node daily_sweeper.js [--dry-run]
 */

const { spawnSync } = require('child_process');
const { everstokeWindow, getNextPublishSlotISO } = require('./schedule_config');
const { getRecentChannelVideos, postFirstComments } = require('./yt_uploader');

async function runSweeper() {
  if (!process.argv.includes('--dry-run')) {
    await postFirstComments(require('./channel_rules.json').video_queue)
      .catch((e) => console.warn(`First comment not posted: ${e.message}`));
  }
  const today = new Date().toISOString().slice(0, 10);
  const match = (await getRecentChannelVideos(20)).find((v) => (v.publishAt || v.publishedAt || '').startsWith(today));
  if (match) {
    console.log(`OK: today has "${match.title}" (${match.id}).`);
    return;
  }
  if (!getNextPublishSlotISO().startsWith(today)) {
    console.log("Too late for today's slot. Tomorrow's run will continue as normal.");
    return;
  }
  if (everstokeWindow()) {
    console.log(`Today's Short is missing, but Everstoke may be running (${everstokeWindow()}). The next sweep will handle it.`);
    return;
  }
  console.log("Today's Short is missing. Making it now.");
  if (process.argv.includes('--dry-run')) return;
  const r = spawnSync('node', ['daily_autopilot.js', '--heal'], { cwd: __dirname, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`Heal run failed with exit code ${r.status}`);
}

if (require.main === module) {
  runSweeper().catch((err) => {
    console.error('Sweeper failed:', err.message);
    process.exit(1);
  });
}

module.exports = { runSweeper };
