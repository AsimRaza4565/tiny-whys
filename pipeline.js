/**
 * pipeline.js - Master Automation Pipeline for Tiny Whys
 * Single-command orchestration: Script -> Audio -> Render -> Quality Check -> YouTube Schedule.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const { prepareScript } = require('./script_engine');
const { uploadScheduledShort, getNextPublishSlotISO } = require('./yt_uploader');
const { generate_posting_package } = require('./channel_config');

const PYTHON_PATH = 'C:\\Users\\Asim\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';
const FFPROBE_PATH = 'C:\\Users\\Asim\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffprobe.exe';
const RULES_FILE = path.join(__dirname, 'channel_rules.json');
const VIDEO_OUTPUT = path.join(__dirname, 'video_output.mp4');

function getNextQueueVideo() {
  const rules = JSON.parse(fs.readFileSync(RULES_FILE, 'utf8'));
  const next = rules.video_queue.find(v => v.status !== 'completed' && v.status !== 'scheduled');
  return next || rules.video_queue[1]; // default to #2
}

function verifyRenderQuality(videoPath) {
  console.log(`\n🔍 RUNNING PRE-FLIGHT QUALITY CHECK ON: ${videoPath}`);
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file does not exist: ${videoPath}`);
  }

  const probeCmd = `"${FFPROBE_PATH}" -v error -show_entries format=duration:stream=width,height,codec_type -of json "${videoPath}"`;
  const raw = execSync(probeCmd, { encoding: 'utf8' });
  const info = JSON.parse(raw);

  const duration = parseFloat(info.format.duration);
  const videoStream = info.streams.find(s => s.codec_type === 'video');
  const width = videoStream?.width;
  const height = videoStream?.height;

  console.log(`  • Duration   : ${duration.toFixed(2)}s`);
  console.log(`  • Resolution : ${width}x${height} (Expected 1080x1920)`);

  if (duration >= 60.0) {
    throw new Error(`QUALITY GATE FAILED: Video duration is ${duration.toFixed(2)}s (Must be strictly < 60.0s for Shorts shelf)`);
  }
  if (width !== 1080 || height !== 1920) {
    throw new Error(`QUALITY GATE FAILED: Resolution is ${width}x${height} (Must be 1080x1920 vertical)`);
  }

  console.log(`✅ QUALITY GATE PASSED: Video is eligible for YouTube Shorts shelf.\n`);
  return { duration, width, height };
}

async function runMasterPipeline(options = {}) {
  const { videoId = null, dryRun = false, forceAudio = false } = options;

  console.log(`\n==================================================================`);
  console.log(`🚀 STARTING TINY WHYS AUTOMATION PIPELINE`);
  console.log(`==================================================================`);

  // 1. Select Video
  const video = videoId ? JSON.parse(fs.readFileSync(RULES_FILE, 'utf8')).video_queue.find(v => v.id === Number(videoId)) : getNextQueueVideo();
  if (!video) {
    throw new Error(`No eligible video found for ID: ${videoId}`);
  }

  console.log(`Selected Topic: Video #${video.id} - ${video.topic}`);

  // 2. Prepare Script
  console.log(`\n--- STAGE 1: SCRIPT & SCENE SETUP ---`);
  prepareScript(video.id);

  // 3. Audio & Caption Generation
  console.log(`\n--- STAGE 2: AUDIO SYNTHESIS & CAPTION MAPPING ---`);
  const audioCmd = `"${PYTHON_PATH}" "${path.join(__dirname, 'audio_engine.py')}" ${forceAudio ? '--force' : ''}`;
  execSync(audioCmd, { stdio: 'inherit' });

  // 4. Video Rendering
  console.log(`\n--- STAGE 3: PROCEDURAL 2D RENDERING ---`);
  const renderCmd = `node "${path.join(__dirname, 'render_video.js')}"`;
  execSync(renderCmd, { stdio: 'inherit' });

  // 5. Pre-flight Quality Gate
  console.log(`\n--- STAGE 4: PRE-FLIGHT VERIFICATION ---`);
  verifyRenderQuality(VIDEO_OUTPUT);

  // 6. YouTube Upload & Schedule
  console.log(`\n--- STAGE 5: YOUTUBE SCHEDULE & PUBLISH ---`);
  if (dryRun) {
    console.log(`[DRY RUN] Skipping YouTube upload. Video is ready at: ${VIDEO_OUTPUT}`);
    return;
  }

  const slotISO = getNextPublishSlotISO(21); // 9:00 PM PKT
  const uploadResult = await uploadScheduledShort({
    videoPath: VIDEO_OUTPUT,
    title: video.title,
    description: video.description,
    tags: video.tags,
    pinnedComment: video.pinned_comment,
    publishAt: slotISO
  });

  // 7. Update Channel Registry
  const rules = JSON.parse(fs.readFileSync(RULES_FILE, 'utf8'));
  const queueItem = rules.video_queue.find(v => v.id === video.id);
  if (queueItem) {
    queueItem.status = 'scheduled';
    queueItem.youtube_id = uploadResult.videoId;
    queueItem.youtube_url = uploadResult.shortUrl;
    queueItem.scheduled_for = slotISO;
    fs.writeFileSync(RULES_FILE, JSON.stringify(rules, null, 2), 'utf8');
    console.log(`\nUpdated ${RULES_FILE}: marked Video #${video.id} as 'scheduled'.`);
  }

  console.log(`\n==================================================================`);
  console.log(`🎉 PIPELINE COMPLETE!`);
  console.log(`Video #${video.id}: ${video.topic}`);
  console.log(`YouTube Link: ${uploadResult.shortUrl}`);
  console.log(`Status: Private (Scheduled for 9:00 PM PKT)`);
  console.log(`==================================================================\n`);
}

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  const vidArg = args.find(a => a.startsWith('--video='))?.split('=')[1] || (args[0] && !args[0].startsWith('-') ? args[0] : null);
  const dryRun = args.includes('--dry-run') || args.includes('--no-upload');
  const forceAudio = args.includes('--force');

  runMasterPipeline({
    videoId: vidArg || 2,
    dryRun,
    forceAudio
  }).catch(err => {
    console.error('\n❌ Pipeline Error:', err.message);
    process.exit(1);
  });
}

module.exports = { runMasterPipeline };
