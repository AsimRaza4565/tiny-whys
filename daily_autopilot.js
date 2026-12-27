/**
 * daily_autopilot.js - Makes one Short per day and schedules it on YouTube.
 *
 * Usage:
 *   node daily_autopilot.js                 produce and schedule today's Short
 *   node daily_autopilot.js --dry-run       produce into preview/ only, nothing is uploaded or saved
 *   Options: --video=13 (specific queue item), --force (ignore the daily guard), --heal (used by the sweeper)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const { PUBLISH_LABEL, getNextPublishSlotISO } = require('./schedule_config');
const { getRecentChannelVideos, uploadScheduledShort, postFirstComments, cleanVideoTitle } = require('./yt_uploader');
const { generateNextTopic, writeScript, rewriteBeat, isDuplicateTopic } = require('./story_engine');
const { collectFootage } = require('./footage_engine');
const { renderVideo } = require('./video_renderer');
const { checkVideo } = require('./quality_gate');
const { notifyScheduled, notifyRunError } = require('./slack_notify');
const { isExternalPaused } = require('./usage_ledger');

const RULES_PATH = path.join(__dirname, 'channel_rules.json');
const STATE_PATH = path.join(__dirname, 'autopilot_state.json');
const MAX_TRIES = 4;
// An idea that fails this many whole runs (e.g. the main run and the sweep) is dropped for the next one
const MAX_FAILED_RUNS = 2;
const isTransientError = (e) => Boolean(e?.transient || /Pixabay|AI unavailable/i.test(e?.message || ''));

const MUSIC = [
  { file: 'assets/music/investigations.mp3', title: 'Investigations' },
  { file: 'assets/music/hidden_agenda.mp3', title: 'Hidden Agenda' },
  { file: 'assets/music/deep_haze.mp3', title: 'Deep Haze' }
];

const loadJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const saveJson = (file, data) => fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');

function resolvePython() {
  for (const cmd of [process.env.PYTHON_PATH, 'python3', 'python'].filter(Boolean)) {
    const r = spawnSync(cmd, ['-c', 'import edge_tts, numpy; print("ok")'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.includes('ok')) return cmd;
  }
  throw new Error('No Python with edge-tts and numpy found');
}

function buildDescription(video, music) {
  const intro = String(video.description || '').replace(/#\w+/g, '').trim();
  return `${intro}\n\nA new everyday mystery every day on Tiny Whys.\n\n#TinyWhys #Science #Shorts\n\n` +
    `Music: "${music.title}" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0\nhttps://creativecommons.org/licenses/by/4.0/`;
}

/** Script -> narration -> matching footage -> render -> checks. */
async function produce(video, outDir, usedClips, cache = {}) {
  const workDir = path.join(__dirname, 'work', `video_${video.id}`);
  if (!cache.initialized) {
    fs.rmSync(workDir, { recursive: true, force: true });
    fs.mkdirSync(workDir, { recursive: true });
    cache.initialized = true;
  }
  fs.mkdirSync(outDir, { recursive: true });
  const music = MUSIC[video.id % MUSIC.length];

  if (!cache.beats) {
    console.log('\n1. Writing the script');
    cache.beats = await writeScript(video, cache.scriptFeedback || '', { usedClips });
    cache.beats.forEach((b, i) => console.log(`  ${i + 1}. ${b.text}`));
  }
  const beats = cache.beats;

  if (!cache.timing || !fs.existsSync(path.join(workDir, 'audio.m4a'))) {
    console.log('\n2. Recording the narration');
    const scriptPath = path.join(workDir, 'script.json');
    saveJson(scriptPath, { beats, music: music.file });
    const py = spawnSync(resolvePython(), [path.join(__dirname, 'audio_engine.py'), scriptPath, workDir], { stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } });
    if (py.status !== 0) throw new Error('Narration failed');
    cache.timing = loadJson(path.join(workDir, 'timing.json'));
  }
  const timing = cache.timing;

  console.log('\n3. Making a picture for each line');
  const clips = await collectFootage(video.id, beats, timing, workDir, usedClips, cache);

  console.log('\n4. Rendering');
  const videoPath = path.join(outDir, `short_video_${video.id}.mp4`);
  const thumbPath = path.join(outDir, `thumbnail_video_${video.id}.jpg`);
  const title = cleanVideoTitle(video.title);
  const thumbKeywords = Array.isArray(video.thumb_keywords)
    ? video.thumb_keywords
    : (Array.isArray(video.thumbKeywords) ? video.thumbKeywords : []);
  const out = await renderVideo({ timing, clips, workDir, outputPath: videoPath, thumbPath, title, thumbKeywords });

  console.log('\n5. Checking the finished video');
  const check = await checkVideo(videoPath, beats, timing);
  console.log(`  ${out.duration}s, ${out.sizeMB} MB, ${check.measured.lufs} LUFS`);
  if (check.errors.length) {
    const err = new Error(`Quality check failed: ${check.errors.join('; ')}`);
    const badBeats = [];
    const badReasons = {};
    for (const msg of check.errors) {
      const m = /^beat (\d+):\s*(.+)/.exec(msg);
      if (!m) continue;
      const idx = Number(m[1]) - 1;
      if (Number.isInteger(idx) && idx >= 0) {
        if (!badBeats.includes(idx)) badBeats.push(idx);
        badReasons[idx] = badReasons[idx] ? `${badReasons[idx]}; ${m[2]}` : m[2];
      }
    }
    // Searches are cached, so a retry rules out bad clip IDs AND routes failed stock beats straight to AI
    err.badClips = badBeats.map((idx) => clips[idx]?.id).filter(Boolean);
    err.badBeats = badBeats;
    err.badReasons = badReasons;
    err.badWasStock = badBeats.filter((idx) => !clips[idx]?.drawn);
    err.badTiming = check.errors.some((e) => /^length .+ is outside/.test(e));
    err.badAudio = check.errors.some((e) => /loudness|stereo/i.test(e));
    err.badRender = !badBeats.length && !err.badTiming && !err.badAudio;
    throw err;
  }
  return { videoPath, thumbPath, title, description: buildDescription(video, music), clipIds: clips.map((c) => c.id).filter(Boolean) };
}

async function runAutopilot() {
  const args = process.argv.slice(2);
  const DRY_RUN = args.includes('--dry-run');
  const FORCE = args.includes('--force');
  const HEAL = args.includes('--heal');
  const explicitId = Number(args.find((a) => a.startsWith('--video='))?.split('=')[1]) || null;
  const manual = FORCE || DRY_RUN || explicitId;

  // Backup for the sweeper: every run also posts a missing first comment
  if (!DRY_RUN) await postFirstComments(loadJson(RULES_PATH).video_queue).catch((e) => console.warn(`First comment not posted: ${e.message}`));

  const today = new Date().toISOString().slice(0, 10);
  const state = loadJson(STATE_PATH);
  const rules = loadJson(RULES_PATH);
  if (!FORCE && !DRY_RUN && !explicitId) {
    const ext = await isExternalPaused('tiny-whys', today);
    const localPaused = Boolean(state.paused || ((state.pausedUntil || '') >= today));
    if (localPaused || ext.paused) {
      console.log(`Tiny Whys autopilot is paused${ext.paused ? ' (via Studio)' : ''} — skipping run.`);
      return;
    }
  }
  if (!manual && !HEAL && state.lastRunDate >= today) {
    console.log(`Today's Short is already done (${state.lastRunDate}).`);
    return;
  }

  let live = [];
  try {
    live = await getRecentChannelVideos(50);
  } catch (e) {
    if (!DRY_RUN) throw new Error(`Cannot read the channel, so duplicates cannot be ruled out: ${e.message}`);
  }
  const slot = getNextPublishSlotISO();
  const day = slot.slice(0, 10);
  const taken = live.find((v) => (v.publishAt || v.publishedAt || '').startsWith(day));
  if (!manual && taken) {
    console.log(`${day} already has "${taken.title}".`);
    state.lastRunDate = today;
    saveJson(STATE_PATH, state);
    return;
  }

  const known = [
    ...live.map((v) => v.title),
    ...(state.titleHistory || []).map((h) => h.title),
    ...rules.video_queue.filter((v) => v.status !== 'planned').flatMap((v) => [v.topic, v.title])
  ].filter(Boolean);

  let video = explicitId
    ? rules.video_queue.find((v) => v.id === explicitId)
    : rules.video_queue.find((v) => v.status === 'planned' && (v.remake || (!isDuplicateTopic(v.topic, known) && !isDuplicateTopic(v.title, known))));
  if (explicitId && !video) throw new Error(`Video #${explicitId} is not in the queue`);
  if (!video) {
    video = await generateNextTopic(Math.max(0, ...rules.video_queue.map((v) => v.id)) + 1, known);
    rules.video_queue.push(video);
  }
  console.log(`Video #${video.id}: ${video.topic}`);

  const outDir = path.join(__dirname, DRY_RUN ? 'preview' : 'work');
  let result = null;
  const rejected = [];
  const cache = {};
  const rewrittenBeats = new Set();
  for (let attempt = 1; !result; attempt++) {
    cache.finalRescue = attempt >= MAX_TRIES;
    try {
      result = await produce(video, outDir, [...(state.usedClips || []), ...rejected], cache);
    } catch (e) {
      console.warn(`\nAttempt ${attempt} failed: ${e.message}`);
      if (attempt >= MAX_TRIES) {
        if (!DRY_RUN) recordFailedRun(rules, video, e);
        throw e;
      }
      rejected.push(...(e.badClips || []));
      cache.forceAi = cache.forceAi || new Set();
      cache.beatFeedback = cache.beatFeedback || {};
      (e.badBeats || []).forEach((idx) => {
        if (cache.clips) cache.clips[idx] = null;
        cache.drawTried?.delete(idx + 1);
        if (e.badReasons?.[idx]) cache.beatFeedback[idx + 1] = e.badReasons[idx];
      });
      // Any Pixabay clip rejected by quality_gate switches straight to AI instead of retrying Pixabay
      (e.badWasStock || []).forEach((idx) => cache.forceAi.add(idx + 1));
      if (e.badAudio) cache.timing = null;
      if (e.badRender) Object.assign(cache, { clips: null, drawTried: null });
      if ((e.noFootage || e.aiFailed) && !video.beats) {
        const idx = e.beatIndex;
        const canSwapSingle = cache.beats && Number.isInteger(idx) && !rewrittenBeats.has(idx);
        const swapped = canSwapSingle ? await rewriteBeat(video, cache.beats, idx, e.message, { usedClips: [...(state.usedClips || []), ...rejected] }).catch(() => null) : null;
        if (swapped) {
          rewrittenBeats.add(idx);
          cache.beats = swapped;
          cache.timing = null;
          if (cache.clips) cache.clips[idx] = null;
          cache.forceAi.delete(idx + 1);
          delete cache.beatFeedback[idx + 1];
          cache.drawTried?.delete(idx + 1);
          if (cache.drawingPlan) delete cache.drawingPlan[idx + 1];
          console.log(`  Rewrote beat ${idx + 1} only; keeping the other ${swapped.length - 1} beats/clips.`);
        } else if (e.noFootage) {
          cache.scriptFeedback = `Line "${e.beatText}" could not find stock footage; rewrite it with a simple everyday human/body shot or an inside-the-body mechanism that can be illustrated (avoid off-topic object puns).`;
          Object.assign(cache, { beats: null, timing: null, drawingPlan: null, drawTried: null, clips: null, forceAi: new Set(), beatFeedback: {}, initialized: false });
          rewrittenBeats.clear();
        } else {
          // Beat already rewritten once or rewrite failed: clear drawTried so the next attempt can retry AI cleanly
          if (cache.clips) cache.clips[idx] = null;
          cache.drawTried?.delete(idx + 1);
        }
      } else if (e.badTiming && !video.beats) {
        cache.scriptFeedback = 'Previous script duration was outside 25-59s; adjust total word count to fit 35-50s.';
        Object.assign(cache, { beats: null, timing: null, drawingPlan: null, drawTried: null, clips: null, initialized: false });
        rewrittenBeats.clear();
      } else if (isTransientError(e)) {
        await new Promise((r) => setTimeout(r, 15000));
      }
    }
  }

  if (DRY_RUN) {
    console.log(`\nPreview ready (nothing uploaded)\n  ${result.videoPath}\n  Title: ${result.title}`);
    return;
  }

  const up = await uploadScheduledShort({
    videoPath: result.videoPath,
    thumbnailPath: result.thumbPath,
    title: result.title,
    description: result.description,
    tags: video.tags || [],
    publishAt: slot
  });

  state.lastRunDate = today;
  state.lastSlotUtc = slot;
  state.usedClips = [...(state.usedClips || []), ...result.clipIds].slice(-300);
  state.titleHistory = [...(state.titleHistory || []), { id: video.id, title: up.title, publishAt: slot, videoId: up.videoId }].slice(-60);
  state.lastVideos = [{ id: video.id, videoId: up.videoId, title: up.title, publishAt: slot, url: up.shortUrl }];
  saveJson(STATE_PATH, state);
  Object.assign(video, { status: 'scheduled', video_id: up.videoId, scheduled_slot: `${slot} (${PUBLISH_LABEL})` });
  saveJson(RULES_PATH, rules);
  console.log(`\nScheduled ${up.shortUrl} for ${slot} (${PUBLISH_LABEL})`);
  await notifyScheduled();
}

/** Counts a failed run on this idea; after MAX_FAILED_RUNS it is marked failed so the next run takes the next idea. */
function recordFailedRun(rules, video, err) {
  video.failedRuns = (video.failedRuns || 0) + 1;
  video.lastError = err.message.slice(0, 300);
  if (video.failedRuns >= MAX_FAILED_RUNS) {
    video.status = 'failed';
    console.warn(`Video #${video.id} has failed ${video.failedRuns} runs. The next run will take the next idea (set its status back to "planned" to retry it).`);
  }
  saveJson(RULES_PATH, rules);
}

if (require.main === module) {
  runAutopilot().catch(async (err) => {
    console.error(`\nDAILY AUTOPILOT FAILED: ${err.message}`);
    if (!process.argv.includes('--dry-run')) await notifyRunError(err);
    process.exit(1);
  });
}

module.exports = { runAutopilot };
