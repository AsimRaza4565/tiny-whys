/**
 * render_full_video_3.js - Streams procedural frames into FFmpeg for Video #3
 * Video: "Why Does Ice Float on Water? 🧊"
 * Duration: 58.19 seconds (Strictly within Shorts shelf limits)
 * Output: ice_float_explainer_shorts_58s.mp4
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { WIDTH, HEIGHT, renderFrame } = require('./render_engine_video_3');

const FFMPEG_PATH = 'C:\\Users\\Asim\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffmpeg.exe';
const AUDIO_PATH = path.join(__dirname, 'master_audio.m4a');
const OUTPUT_PATH = path.join(__dirname, 'ice_float_explainer_shorts_58s.mp4');

const FPS = 30;
const DURATION = 58.19;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 1746 frames

console.log('======================================================');
console.log('🎬 STARTING PRODUCTION RENDER: VIDEO #3');
console.log('Topic     : Why Does Ice Float on Water? 🧊');
console.log(`Resolution: ${WIDTH}x${HEIGHT} (9:16 vertical)`);
console.log(`FPS       : ${FPS}, Total frames: ${TOTAL_FRAMES}`);
console.log(`Duration  : ${DURATION}s`);
console.log(`Audio     : ${AUDIO_PATH}`);
console.log(`Output    : ${OUTPUT_PATH}`);
console.log('======================================================\n');

if (!fs.existsSync(AUDIO_PATH)) {
  console.error(`Audio file not found: ${AUDIO_PATH}`);
  process.exit(1);
}

const ffmpegArgs = [
  '-y',
  '-f', 'rawvideo',
  '-vcodec', 'rawvideo',
  '-s', `${WIDTH}x${HEIGHT}`,
  '-pix_fmt', 'rgba',
  '-r', `${FPS}`,
  '-i', '-',
  '-i', AUDIO_PATH,
  '-c:v', 'libx264',
  '-pix_fmt', 'yuv420p',
  '-preset', 'medium',
  '-crf', '17',
  '-movflags', '+faststart',
  '-c:a', 'copy',
  '-shortest',
  OUTPUT_PATH
];

const ffmpeg = spawn(FFMPEG_PATH, ffmpegArgs);

ffmpeg.stderr.on('data', data => {
  // Silence ffmpeg info noise
});

ffmpeg.on('error', err => {
  console.error('FFmpeg process error:', err);
});

let frameIndex = 0;
const startTime = Date.now();

function renderNextBatch() {
  while (frameIndex < TOTAL_FRAMES) {
    const t = frameIndex / FPS;
    const canvas = renderFrame(t);
    const rawData = canvas.getContext('2d').getImageData(0, 0, WIDTH, HEIGHT).data;

    const canContinue = ffmpeg.stdin.write(rawData);
    frameIndex++;

    if (frameIndex % 150 === 0 || frameIndex === TOTAL_FRAMES) {
      const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
      const percent = ((frameIndex / TOTAL_FRAMES) * 100).toFixed(1);
      const fps = (frameIndex / (Date.now() - startTime) * 1000).toFixed(1);
      console.log(`Progress: ${frameIndex}/${TOTAL_FRAMES} frames (${percent}%) - Video time: ${t.toFixed(1)}s - Elapsed: ${elapsedSec}s (${fps} fps)`);
    }

    if (!canContinue) {
      ffmpeg.stdin.once('drain', renderNextBatch);
      return;
    }
  }

  ffmpeg.stdin.end();
}

ffmpeg.on('close', code => {
  const totalElapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n========================================`);
  console.log(`FFmpeg exited with code ${code}`);
  console.log(`Total render time: ${totalElapsed}s`);
  if (code === 0 && fs.existsSync(OUTPUT_PATH)) {
    const stats = fs.statSync(OUTPUT_PATH);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
    console.log(`SUCCESS! Final Video #3 saved to:`);
    console.log(`${OUTPUT_PATH}`);
    console.log(`File size: ${sizeMB} MB`);
  }
  console.log(`========================================\n`);
  process.exit(code);
});

renderNextBatch();
