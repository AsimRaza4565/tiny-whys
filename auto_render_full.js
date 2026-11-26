/**
 * auto_render_full.js - Cross-Platform Production Renderer for Any Video ID
 * Streams raw RGBA frames from auto_render_engine.js into FFmpeg, renders thumbnail + verify frame.
 * Usage: node auto_render_full.js <videoId>
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { createVideoRenderer } = require('./auto_render_engine');

function resolveFFmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  try {
    const ffStatic = require('ffmpeg-static');
    if (ffStatic && fs.existsSync(ffStatic)) return ffStatic;
  } catch { /* ignore */ }
  const winFallback = 'C:\\Users\\Asim\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffmpeg.exe';
  if (fs.existsSync(winFallback)) return winFallback;
  return 'ffmpeg';
}

async function renderFullVideo(videoId) {
  const { WIDTH, HEIGHT, duration, storyboard, renderFrame } = createVideoRenderer(videoId);
  const ffmpegBin = resolveFFmpeg();
  const audioPath = path.join(__dirname, `master_audio_video_${videoId}.m4a`);
  const outputPath = path.join(__dirname, `short_video_${videoId}.mp4`);
  const thumbJpg = path.join(__dirname, `thumbnail_video_${videoId}.jpg`);
  const verifyPng = path.join(__dirname, `verify_s1_video_${videoId}.png`);

  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file missing: ${audioPath}`);
  }
  if (duration < 20 || duration >= 59.8) {
    throw new Error(`Duration gate rejected Video #${videoId}: ${duration}s (must be 20s..59.8s for Shorts)`);
  }

  // Generate thumbnail & Frame-1 verification snapshot (Rule 18)
  const thumbCanvas = renderFrame(0.8);
  fs.writeFileSync(thumbJpg, thumbCanvas.toBuffer('image/jpeg'));
  fs.writeFileSync(verifyPng, thumbCanvas.toBuffer('image/png'));
  console.log(`✓ Saved thumbnail: ${thumbJpg}`);

  const FPS = 30;
  const TOTAL_FRAMES = Math.round(duration * FPS);

  console.log(`\n🎬 RENDERING VIDEO #${videoId}: ${storyboard.topic}`);
  console.log(`Duration: ${duration}s (${TOTAL_FRAMES} frames @ ${FPS} FPS) | FFmpeg: ${ffmpegBin}`);

  return new Promise((resolve, reject) => {
    const ffmpegArgs = [
      '-y',
      '-f', 'rawvideo',
      '-vcodec', 'rawvideo',
      '-s', `${WIDTH}x${HEIGHT}`,
      '-pix_fmt', 'rgba',
      '-r', `${FPS}`,
      '-i', '-',
      '-i', audioPath,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-preset', 'medium',
      '-crf', '18',
      '-movflags', '+faststart',
      '-c:a', 'copy',
      '-shortest',
      outputPath
    ];

    const ffmpeg = spawn(ffmpegBin, ffmpegArgs);
    let stderrBuf = '';
    ffmpeg.stderr.on('data', (d) => { stderrBuf += d.toString(); });
    ffmpeg.on('error', reject);

    let frameIndex = 0;
    const startTime = Date.now();

    function renderNextBatch() {
      while (frameIndex < TOTAL_FRAMES) {
        const t = frameIndex / FPS;
        const canvas = renderFrame(t);
        const rawData = canvas.getContext('2d').getImageData(0, 0, WIDTH, HEIGHT).data;
        const canContinue = ffmpeg.stdin.write(rawData);
        frameIndex++;

        if (frameIndex % 300 === 0 || frameIndex === TOTAL_FRAMES) {
          const pct = ((frameIndex / TOTAL_FRAMES) * 100).toFixed(0);
          const fps = (frameIndex / Math.max(1, Date.now() - startTime) * 1000).toFixed(1);
          console.log(`  Progress: ${frameIndex}/${TOTAL_FRAMES} (${pct}%) @ ${fps} fps`);
        }

        if (!canContinue) {
          ffmpeg.stdin.once('drain', renderNextBatch);
          return;
        }
      }
      ffmpeg.stdin.end();
    }

    ffmpeg.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath)) {
        const sizeMB = (fs.statSync(outputPath).size / (1024 * 1024)).toFixed(2);
        console.log(`✅ Render complete: ${outputPath} (${sizeMB} MB, ${duration}s)\n`);
        resolve({ outputPath, thumbJpg, verifyPng, duration, sizeMB });
      } else {
        reject(new Error(`FFmpeg failed (code ${code}): ${stderrBuf.slice(-400)}`));
      }
    });

    renderNextBatch();
  });
}

if (require.main === module) {
  const vidId = Number(process.argv[2] || 6);
  renderFullVideo(vidId).catch((err) => {
    console.error('❌ Render failed:', err.message);
    process.exit(1);
  });
}

module.exports = { renderFullVideo, resolveFFmpeg };
