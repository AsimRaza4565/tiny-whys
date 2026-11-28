/**
 * daily_sweeper.js - Self-Healing Outcome Sweeper for Tiny Whys
 * Modeled after Everstoke's sweeper.mjs.
 * Checks if today's 8:30 PM PKT (15:30 UTC) slot is already scheduled on YouTube;
 * if missing, triggers daily_autopilot.js to backfill before release time.
 *
 * Usage: node daily_sweeper.js [--dry-run]
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { getRecentChannelVideos } = require('./yt_uploader');

const STATE_PATH = path.join(__dirname, 'autopilot_state.json');
const RULES_PATH = path.join(__dirname, 'channel_rules.json');

function loadJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function runSweeper() {
  const DRY_RUN = process.argv.includes('--dry-run');
  const now = new Date();
  const todayUTC = now.toISOString().slice(0, 10);
  // Check strictly TODAY's 8:30 PM PKT (15:30 UTC) slot so late runs after 8:00 PM PKT
  // never roll forward and force-trigger tomorrow's slot early.
  const targetSlotISO = `${todayUTC}T15:30:00.000Z`;
  const targetSlotMs = Date.parse(targetSlotISO);
  const targetSlotDate = todayUTC;
  const targetDatePrefix = targetSlotISO.slice(0, 13);

  console.log('======================================================');
  console.log('🛠️ TINY WHYS DAILY SWEEPER');
  console.log(`Check Date : ${todayUTC} | Today Slot: ${targetSlotISO} (8:30 PM PKT)`);
  console.log(`Dry Run    : ${DRY_RUN ? 'YES' : 'NO'}`);
  console.log('======================================================\n');

  const state = loadJsonSafe(STATE_PATH, {});
  const rules = loadJsonSafe(RULES_PATH, { video_queue: [] });

  if (state.minScheduleDate && (todayUTC < state.minScheduleDate || targetSlotDate < state.minScheduleDate)) {
    console.log(`✅ COVERED: Scheduled buffer covers through 27 Nov (generation resumes ${state.minScheduleDate}). Skipping heal.`);
    return;
  }

  const videos = await getRecentChannelVideos(20);
  const match = videos.find((v) =>
    (v.publishAt || '').startsWith(targetDatePrefix) ||
    (v.privacyStatus === 'public' && (v.publishedAt || '').startsWith(todayUTC))
  );

  if (match) {
    console.log(`✅ HEALTHY: Today's slot already covered by "${match.title}" (${match.id}, ${match.privacyStatus}, publishAt=${match.publishAt || 'live'}).`);
    return;
  }

  const locallyScheduled = (rules.video_queue || []).find(
    (v) => v.status === 'scheduled' && String(v.scheduled_slot || '').startsWith(targetDatePrefix)
  );
  if (locallyScheduled || String(state.lastSlotUtc || '').startsWith(targetDatePrefix)) {
    console.log(`✅ COVERED: Local queue/state already records ${targetSlotISO} as scheduled. Skipping heal.`);
    return;
  }

  if (now.getTime() >= targetSlotMs - 20 * 60 * 1000) {
    console.log(`⏭️ Today's 8:30 PM PKT (${targetSlotISO}) slot has already passed or is <20m away. Skipping heal until tomorrow's autopilot.`);
    return;
  }

  console.warn(`⚠️ MISSING SLOT: No Short found on YouTube for ${targetSlotISO} (state.lastRunDate=${state.lastRunDate}).`);

  if (DRY_RUN) {
    console.log('Dry-run mode: would invoke `node daily_autopilot.js --heal` to backfill today.');
    return;
  }

  console.log('🚀 Healing missing slot via daily_autopilot.js --heal...');
  const res = spawnSync('node', ['daily_autopilot.js', '--heal'], {
    cwd: __dirname,
    stdio: 'inherit'
  });
  if (res.status !== 0) {
    throw new Error(`Heal run failed with exit code ${res.status}`);
  }
  console.log('✅ Heal complete!');
}

if (require.main === module) {
  runSweeper().catch((err) => {
    console.error('❌ Sweeper failed:', err.message);
    process.exit(1);
  });
}

module.exports = { runSweeper };
