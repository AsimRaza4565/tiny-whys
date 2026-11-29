/**
 * daily_autopilot.js - Unified Daily Producer & YouTube Scheduler for Tiny Whys
 * Modeled after Everstoke's yt-daily.mjs & channel-pipeline.mjs.
 *
 * Schedule: Everyday (7 days/week) at 8:30 PM PKT (15:30 UTC).
 * Usage:
 *   node daily_autopilot.js [--dry-run] [--no-upload] [--force] [--video=6]
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const {
  getNextPublishSlotISO,
  getRecentChannelVideos,
  uploadScheduledShort,
  stackTags,
  cleanVideoTitle,
  cleanVideoDescription
} = require('./yt_uploader');
const {
  generateNextTopic,
  generateScriptAndStoryboard,
  isDuplicateTopic
} = require('./ai_story_generator');
const { renderFullVideo } = require('./auto_render_full');
const { runStaticVisualGate, runVideoStoryboardGate } = require('./visual_quality_gate');

const RULES_PATH = path.join(__dirname, 'channel_rules.json');
const STATE_PATH = path.join(__dirname, 'autopilot_state.json');

function resolvePython() {
  const candidates = [
    process.env.PYTHON_PATH,
    'python3',
    'python',
    'C:\\Users\\Asim\\AppData\\Local\\Programs\\Python\\Python312\\python.exe'
  ].filter(Boolean);

  for (const cmd of candidates) {
    const res = spawnSync(cmd, ['-c', 'import edge_tts, numpy; print("ok")'], { encoding: 'utf8' });
    if (res.status === 0 && String(res.stdout).includes('ok')) {
      return cmd;
    }
  }
  throw new Error('No Python interpreter with edge-tts & numpy found.');
}

function loadJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function saveJson(filePath, obj) {
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

async function runAutopilot() {
  const args = process.argv.slice(2);
  const DRY_RUN = args.includes('--dry-run');
  const NO_UPLOAD = args.includes('--no-upload') || DRY_RUN;
  const FORCE = args.includes('--force');
  const HEAL = args.includes('--heal');
  const videoArg = args.find((a) => a.startsWith('--video='));
  const EXPLICIT_ID = videoArg ? Number(videoArg.split('=')[1]) : null;

  const todayUTC = new Date().toISOString().slice(0, 10);
  const state = loadJson(STATE_PATH, {
    channel: 'Tiny Whys',
    lastRunDate: null,
    nextAiVideoId: 10,
    titleHistory: [],
    lastVideos: []
  });
  const rules = loadJson(RULES_PATH, null);
  if (!rules) throw new Error('channel_rules.json not found');

  const gateRes = runStaticVisualGate();
  console.log(`✓ Visual & Prop Gate ready (${gateRes.propCount} verified props + Sam face checks passed).\n`);

  console.log('======================================================');
  console.log('🚀 TINY WHYS DAILY AUTOPILOT');
  console.log(`Date (UTC) : ${todayUTC}`);
  console.log(`Target Slot: 8:30 PM PKT (15:30 UTC) — Everyday`);
  console.log(`Mode       : ${DRY_RUN ? 'DRY RUN' : NO_UPLOAD ? 'RENDER ONLY (NO UPLOAD)' : HEAL ? 'SWEEPER HEAL + SCHEDULE' : 'LIVE PRODUCTION + SCHEDULE'}`);
  console.log('======================================================\n');

  if (!FORCE && !DRY_RUN && !EXPLICIT_ID && state.minScheduleDate && todayUTC < state.minScheduleDate) {
    console.log(`✓ Scheduled buffer covers until ${state.minScheduleDate} (today=${todayUTC}). Production resumes on ${state.minScheduleDate}.`);
    return;
  }

  if (!FORCE && !HEAL && !DRY_RUN && !EXPLICIT_ID && state.lastRunDate && state.lastRunDate >= todayUTC) {
    console.log(`✓ Already produced & scheduled through ${state.lastRunDate} (today=${todayUTC}). Skipping (use --force to override).`);
    return;
  }

  // 1. Fetch live channel uploads for strict duplicate protection (Everstoke dup-gate pattern)
  let liveVideos = [];
  try {
    liveVideos = await getRecentChannelVideos(35);
    console.log(`[YouTube] Loaded ${liveVideos.length} recent channel video(s) for dup-gate.`);
  } catch (e) {
    console.warn(`[YouTube] Could not fetch live list (${e.message}) — falling back to local titleHistory.`);
  }

  const queueKnownTitles = (rules.video_queue || [])
    .filter((v) => v.id <= 6 || v.status === 'scheduled' || v.status === 'completed')
    .flatMap((v) => [v.topic, v.title])
    .filter(Boolean);

  const knownTitles = [
    ...liveVideos.map((v) => v.title),
    ...(state.titleHistory || []).map((h) => h.title || h.t || h),
    ...queueKnownTitles
  ].filter(Boolean);

  // Check if target 15:30 UTC slot already has a video scheduled on YouTube or locally
  const targetSlotISO = getNextPublishSlotISO(20, 30, 45);
  const targetSlotDate = targetSlotISO.slice(0, 10);
  const targetDatePrefix = targetSlotISO.slice(0, 13); // YYYY-MM-DDTHH
  if (!FORCE && !DRY_RUN && !EXPLICIT_ID && state.minScheduleDate && targetSlotDate < state.minScheduleDate) {
    console.log(`✓ Target slot ${targetSlotISO} is before resume date ${state.minScheduleDate}. Skipping.`);
    return;
  }
  const locallyScheduledForSlot = (rules.video_queue || []).find(
    (v) => v.status === 'scheduled' && String(v.scheduled_slot || '').startsWith(targetDatePrefix)
  );
  const stateScheduledForSlot = String(state.lastSlotUtc || '').startsWith(targetDatePrefix);
  const alreadyScheduledForSlot = liveVideos.find((v) => (v.publishAt || '').startsWith(targetDatePrefix));
  if (!FORCE && !DRY_RUN && !EXPLICIT_ID && (alreadyScheduledForSlot || locallyScheduledForSlot || stateScheduledForSlot)) {
    const label = alreadyScheduledForSlot
      ? `"${alreadyScheduledForSlot.title}" (${alreadyScheduledForSlot.id})`
      : locallyScheduledForSlot
        ? `"${locallyScheduledForSlot.title}" (${locallyScheduledForSlot.video_id || 'local'})`
        : state.lastSlotUtc;
    console.log(`✓ Slot ${targetSlotISO} already occupied by ${label}. Updating state and exiting.`);
    state.lastRunDate = todayUTC;
    saveJson(STATE_PATH, state);
    return;
  }

  // 2. Pick next topic from queue (starting >= 7 unless explicit --video=N) or generate fresh AI topic
  let targetVideo = null;
  if (EXPLICIT_ID) {
    targetVideo = rules.video_queue.find((v) => v.id === EXPLICIT_ID);
    if (!targetVideo) throw new Error(`Video #${EXPLICIT_ID} not found in channel_rules.json`);
  } else {
    targetVideo = rules.video_queue.find((v) => {
      if (v.id <= 6) return false; // #1-#6 already completed/scheduled
      if (v.status === 'scheduled' || v.status === 'completed') return false;
      if (isDuplicateTopic(v.topic, knownTitles) || isDuplicateTopic(v.title, knownTitles)) {
        return false;
      }
      return true;
    });

    if (!targetVideo) {
      const maxQueueId = rules.video_queue.reduce((m, v) => Math.max(m, Number(v.id || 0)), 9);
      const nextId = Math.max(Number(state.nextAiVideoId || 10), maxQueueId + 1);
      console.log(`[Topic] Queue complete — generating fresh AI science topic #${nextId}...`);
      targetVideo = await generateNextTopic(nextId, knownTitles);
      rules.video_queue.push(targetVideo);
      state.nextAiVideoId = nextId + 1;
      if (!DRY_RUN) saveJson(RULES_PATH, rules);
    }
  }

  const nextQueueItem = rules.video_queue.find((v) => v.id === targetVideo.id + 1);
  const nextTopicHint = nextQueueItem ? nextQueueItem.topic : 'another everyday mystery';

  console.log(`\n📌 Selected Video #${targetVideo.id}: "${targetVideo.topic}"`);

  // 3. Generate & validate 8-scene Inverted-Pyramid script + storyboard (Rules 27-29)
  const { scriptData, storyboardData, hookAudit, totalWords } = await generateScriptAndStoryboard(targetVideo, nextTopicHint);
  console.log(`✓ Script & Storyboard ready (${totalWords} words | Opening hook: ${hookAudit.firstCardWords} words)`);

  const scriptPath = path.join(__dirname, 'current_script.json');
  const sbPath = path.join(__dirname, `storyboard_video_${targetVideo.id}.json`);
  saveJson(scriptPath, scriptData);
  saveJson(sbPath, storyboardData);

  // 4. Synthesize TTS + Word Captions + Ducked Lo-Fi Audio
  const pyBin = resolvePython();
  console.log(`\n🔊 Running audio_engine.py with ${pyBin}...`);
  const audioArgs = ['audio_engine.py'];
  if (FORCE) audioArgs.push('--force');
  const audioRes = spawnSync(pyBin, audioArgs, { cwd: __dirname, stdio: 'inherit' });
  if (audioRes.status !== 0) {
    throw new Error(`audio_engine.py failed with exit code ${audioRes.status}`);
  }

  // 5. Verify generated storyboard, props & key frames before encoding & uploading
  runVideoStoryboardGate(targetVideo.id);

  // 6. Render 1080x1920 30fps MP4 + Thumbnail + Verification Frame
  const renderOut = await renderFullVideo(targetVideo.id);
  console.log(`✓ Verified render: ${renderOut.outputPath} (${renderOut.duration}s, ${renderOut.sizeMB} MB)`);

  const cleanTitle = cleanVideoTitle(targetVideo.title);
  const cleanDesc = cleanVideoDescription(targetVideo.description);

  // 6. Final Duplicate Gate + Upload & Schedule at 8:30 PM PKT (15:30 UTC)
  if (isDuplicateTopic(cleanTitle, knownTitles) && !EXPLICIT_ID && !FORCE) {
    throw new Error(`Duplicate title gate blocked upload: "${cleanTitle}"`);
  }

  if (NO_UPLOAD) {
    console.log('\n======================================================');
    console.log(`✅ PIPELINE TEST COMPLETE (Upload Skipped)`);
    console.log(`Video     : ${renderOut.outputPath}`);
    console.log(`Thumbnail : ${renderOut.thumbJpg}`);
    console.log(`Title     : ${cleanTitle}`);
    console.log(`Tags      : ${stackTags(targetVideo.tags).join(', ')}`);
    console.log(`TargetSlot: ${targetSlotISO} (8:30 PM PKT)`);
    console.log('======================================================\n');
    return;
  }

  const uploadRes = await uploadScheduledShort({
    videoPath: renderOut.outputPath,
    thumbnailPath: renderOut.thumbJpg,
    title: cleanTitle,
    description: cleanDesc,
    tags: targetVideo.tags || [],
    pinnedComment: targetVideo.pinned_comment,
    publishAt: targetSlotISO
  });

  // 7. Persist State & Update Queue Status
  state.lastRunDate = todayUTC;
  state.lastSlotUtc = targetSlotISO;
  delete state.minScheduleDate;
  state.titleHistory = [
    ...(state.titleHistory || []),
    { id: targetVideo.id, title: uploadRes.title, publishAt: uploadRes.publishAt, videoId: uploadRes.videoId }
  ].slice(-60);
  state.lastVideos = [
    { id: targetVideo.id, videoId: uploadRes.videoId, title: uploadRes.title, publishAt: uploadRes.publishAt, url: uploadRes.shortUrl }
  ];
  saveJson(STATE_PATH, state);

  const qIdx = rules.video_queue.findIndex((v) => v.id === targetVideo.id);
  if (qIdx >= 0) {
    rules.video_queue[qIdx].status = 'scheduled';
    rules.video_queue[qIdx].video_id = uploadRes.videoId;
    rules.video_queue[qIdx].scheduled_slot = `${uploadRes.publishAt} (8:30 PM PKT)`;
    saveJson(RULES_PATH, rules);
  }

  console.log('\n======================================================');
  console.log(`🎉 DAILY AUTOPILOT COMPLETE!`);
  console.log(`Video URL : ${uploadRes.shortUrl}`);
  console.log(`Release   : ${uploadRes.publishAt} (8:30 PM PKT)`);
  console.log('======================================================\n');
}

if (require.main === module) {
  runAutopilot().catch((err) => {
    console.error('\n❌ DAILY AUTOPILOT FAILED:', err.message);
    process.exit(1);
  });
}

module.exports = { runAutopilot };
