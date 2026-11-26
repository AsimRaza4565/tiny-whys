/**
 * render_video.js - Procedural 2D Shorts Video Generator
 * Renders all 8 scenes for Video 2 ("Why is the Sky Blue?"), animated captions,
 * and streams raw frames directly to FFmpeg.
 */

const { createCanvas } = require('@napi-rs/canvas');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const { CANVAS_WIDTH, CANVAS_HEIGHT, BRAND_PALETTE, SAFE_ZONES } = require('./channel_config');
const { drawRoundedRect, drawOllie, drawSam, PALETTE } = require('./mascots');

const FFMPEG_PATH = 'C:\\Users\\Asim\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffmpeg.exe';
const AUDIO_PATH = path.join(__dirname, 'master_audio.m4a');
const OUTPUT_PATH = path.join(__dirname, 'video_output.mp4');

const FPS = 30;

// Load timings, captions & script
const timings = JSON.parse(fs.readFileSync(path.join(__dirname, 'scene_timings.json'), 'utf8'));
const captions = JSON.parse(fs.readFileSync(path.join(__dirname, 'global_captions.json'), 'utf8'));
const scriptData = JSON.parse(fs.readFileSync(path.join(__dirname, 'current_script.json'), 'utf8'));

const TOTAL_DURATION = timings[timings.length - 1].start + timings[timings.length - 1].duration;
const TOTAL_FRAMES = Math.round(TOTAL_DURATION * FPS);

const bounds = SAFE_ZONES.getBounds(CANVAS_WIDTH, CANVAS_HEIGHT);

function getActiveScene(t) {
  for (let i = 0; i < timings.length; i++) {
    const sc = timings[i];
    if (t >= sc.start && t < sc.start + sc.duration) {
      return { ...sc, localT: t - sc.start, index: i };
    }
  }
  return { ...timings[timings.length - 1], localT: t - timings[timings.length - 1].start, index: timings.length - 1 };
}

function getActiveCaption(t) {
  for (const c of captions) {
    if (t >= c.start && t <= c.end + 0.15) {
      return c;
    }
  }
  return null;
}

function drawBackground(ctx, scene) {
  const id = scene.scene_id;
  if (id === 1) {
    // Split space / blue sky
    ctx.fillStyle = '#0B132B';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = '#48CAE4';
    ctx.fillRect(CANVAS_WIDTH / 2, 0, CANVAS_WIDTH / 2, CANVAS_HEIGHT);

    // Stars in space half
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 30; i++) {
      const sx = (i * 37) % (CANVAS_WIDTH / 2 - 20) + 10;
      const sy = (i * 73) % (CANVAS_HEIGHT - 40) + 20;
      const r = (i % 3) + 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 7) {
    // Sunset gradient
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    grad.addColorStop(0, '#5A189A');
    grad.addColorStop(0.35, '#E85D04');
    grad.addColorStop(0.7, '#FAA307');
    grad.addColorStop(1, '#FFDDD2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  } else {
    // Warm clean cream background
    ctx.fillStyle = BRAND_PALETTE.creamBg;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
}

function renderSceneContent(ctx, scene, t) {
  const { scene_id, localT } = scene;
  const cx = CANVAS_WIDTH / 2;

  if (scene_id === 1) {
    // Ollie in space, Sam on ground looking at sky
    drawOllie(ctx, cx - 250, 750, 0.95, { glovePose: 'ready', bob: Math.sin(t * 3) * 15, eyeState: 'smug' });
    drawSam(ctx, cx + 250, 800, 0.95, { headBob: Math.sin(t * 2.5) * 8 });

    // Center divider
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, 150);
    ctx.lineTo(cx, 1200);
    ctx.stroke();

  } else if (scene_id === 2) {
    // Sunlight hitting prism & rainbow
    drawSam(ctx, cx - 280, 850, 0.9, { headBob: Math.sin(t * 2) * 5 });

    // Flashlight
    drawRoundedRect(ctx, cx - 220, 680, 110, 45, 12, '#4A5568', true);
    // White light beam
    ctx.beginPath();
    ctx.moveTo(cx - 110, 702);
    ctx.lineTo(cx - 10, 690);
    ctx.lineTo(cx - 10, 720);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();

    // Triangular glass prism
    ctx.beginPath();
    ctx.moveTo(cx + 40, 620);
    ctx.lineTo(cx + 140, 780);
    ctx.lineTo(cx - 60, 780);
    ctx.closePath();
    ctx.fillStyle = 'rgba(202, 240, 248, 0.75)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 7;
    ctx.stroke();

    // Rainbow fan out
    const colors = ['#E63946', '#F77F00', '#FCBF49', '#588157', '#0077B6', '#7209B7'];
    colors.forEach((col, idx) => {
      ctx.beginPath();
      ctx.moveTo(cx + 90, 710 + idx * 8);
      ctx.lineTo(cx + 420, 560 + idx * 55);
      ctx.lineTo(cx + 420, 595 + idx * 55);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
    });

  } else if (scene_id === 3) {
    // Long Red wave vs Choppy Blue wave
    ctx.fillStyle = PALETTE.outline;
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText('LONG RED WAVE', cx - 180, 420);

    // Red Wave
    ctx.beginPath();
    ctx.strokeStyle = '#E63946';
    ctx.lineWidth = 14;
    for (let x = 100; x < CANVAS_WIDTH - 100; x += 10) {
      const y = 520 + Math.sin((x / 90) - t * 4) * 45;
      if (x === 100) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = PALETTE.outline;
    ctx.fillText('SHORT CHOPPY BLUE WAVE', cx - 260, 750);

    // Blue Wave
    ctx.beginPath();
    ctx.strokeStyle = '#0077B6';
    ctx.lineWidth = 14;
    for (let x = 100; x < CANVAS_WIDTH - 100; x += 8) {
      const y = 870 + Math.sin((x / 30) - t * 8) * 35;
      if (x === 100) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Ollie surfing the blue wave
    const ollieY = 820 + Math.sin((cx / 30) - t * 8) * 35;
    drawOllie(ctx, cx, ollieY, 0.75, { glovePose: 'wave', gloveBob: t * 6 });

  } else if (scene_id === 4) {
    // Atmospheric gas molecules (Nitrogen N2 & Oxygen O2)
    ctx.fillStyle = PALETTE.outline;
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText("EARTH'S ATMOSPHERE", cx - 220, 380);

    // Molecules floating
    for (let i = 0; i < 8; i++) {
      const mx = 200 + (i * 110) % 700 + Math.sin(t * 2 + i) * 20;
      const my = 500 + ((i * 120) % 500) + Math.cos(t * 1.8 + i) * 20;
      const isO2 = i % 2 === 0;

      // Draw bonded molecule
      drawRoundedRect(ctx, mx - 35, my - 20, 70, 40, 20, isO2 ? '#2BB3A3' : '#FF6F59', true);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(isO2 ? 'O₂' : 'N₂', mx - 15, my + 8);
    }

    drawSam(ctx, cx, 1050, 0.8, { headBob: Math.sin(t * 2) * 6 });

  } else if (scene_id === 5) {
    // Rayleigh scattering pinball!
    // Passing red straight beam
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(230, 57, 70, 0.7)';
    ctx.lineWidth = 18;
    ctx.moveTo(80, 500);
    ctx.lineTo(CANVAS_WIDTH - 80, 500);
    ctx.stroke();

    // Air molecule in center
    drawRoundedRect(ctx, cx - 60, 680, 120, 60, 30, '#2BB3A3', true);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('N₂', cx - 18, 722);

    // Blue rays bouncing in all directions
    for (let i = 0; i < 8; i++) {
      const angle = (i * (Math.PI / 4)) + t * 2;
      const len = 120 + ((t * 150 + i * 30) % 180);
      ctx.beginPath();
      ctx.strokeStyle = '#0096C7';
      ctx.lineWidth = 9;
      ctx.moveTo(cx, 710);
      ctx.lineTo(cx + Math.cos(angle) * len, 710 + Math.sin(angle) * len);
      ctx.stroke();

      // Sparkle photon
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * len, 710 + Math.sin(angle) * len, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#90E0EF';
      ctx.fill();
    }

    drawOllie(ctx, cx + 280, 950, 0.85, { glovePose: 'ready', bob: Math.sin(t * 4) * 12 });

  } else if (scene_id === 6) {
    // Human eye & color sensitivity
    drawSam(ctx, cx - 220, 850, 0.85, { headBob: Math.sin(t * 2) * 5 });

    // Eye cone sensitivity card
    drawRoundedRect(ctx, cx - 20, 540, 420, 380, 24, '#FFFFFF', true);
    ctx.fillStyle = PALETTE.outline;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('EYE CONE SENSITIVITY', cx + 25, 590);

    // Blue cone peak
    drawRoundedRect(ctx, cx + 20, 820, 80, -160, 14, '#0077B6', true);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('BLUE', cx + 35, 780);

    // Violet cone small
    drawRoundedRect(ctx, cx + 130, 820, 80, -80, 14, '#7209B7', true);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('VIOLET', cx + 135, 800);

    // Red cone
    drawRoundedRect(ctx, cx + 240, 820, 80, -120, 14, '#E63946', true);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('RED', cx + 260, 790);

  } else if (scene_id === 7) {
    // Sunset horizon with Sam & Ollie
    // Giant glowing sun
    ctx.beginPath();
    ctx.arc(cx, 750, 140, 0, Math.PI * 2);
    ctx.fillStyle = '#FFDD00';
    ctx.fill();
    ctx.strokeStyle = '#FF8800';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Horizon hill
    ctx.beginPath();
    ctx.arc(cx, 1650, 750, Math.PI, 0);
    ctx.fillStyle = '#264653';
    ctx.fill();

    // Characters watching sunset
    drawSam(ctx, cx - 140, 860, 0.75, { headBob: Math.sin(t) * 4 });
    drawOllie(ctx, cx + 120, 920, 0.75, { glovePose: 'wave', gloveBob: t * 3 });

  } else if (scene_id === 8) {
    // Subscribe Outro & Loop Hook
    drawOllie(ctx, cx, 660, 1.15, { glovePose: 'ready', smirkAngle: 5, bob: Math.sin(t * 4) * 16 });

    // YouTube Subscribe Button Pill
    drawRoundedRect(ctx, cx - 220, 960, 440, 110, 55, '#FF0000', true);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('SUBSCRIBE 🔔', cx - 150, 1032);
  }
}

function drawCaptions(ctx, t) {
  const cap = getActiveCaption(t);
  if (!cap) return;

  const cardY = bounds.bottom - 130;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = cap.lines;
  const lineHeight = 65;
  const startY = cardY - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((lineText, idx) => {
    const y = startY + idx * lineHeight;
    ctx.font = '900 52px system-ui, -apple-system, sans-serif';

    // Black / Navy outline
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeText(lineText, CANVAS_WIDTH / 2, y);

    // Bright White text
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(lineText, CANVAS_WIDTH / 2, y);
  });

  ctx.restore();
}

function renderFrame(t) {
  const canvas = createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
  const ctx = canvas.getContext('2d');

  const scene = getActiveScene(t);
  drawBackground(ctx, scene);
  renderSceneContent(ctx, scene, t);
  drawCaptions(ctx, t);

  return canvas;
}

function runRenderPipeline() {
  console.log(`\n======================================================`);
  console.log(`🎬 RENDERING VIDEO: ${scriptData.topic}`);
  console.log(`======================================================`);
  console.log(`Dimensions: ${CANVAS_WIDTH}x${CANVAS_HEIGHT} (9:16 Vertical)`);
  console.log(`FPS       : ${FPS}`);
  console.log(`Duration  : ${TOTAL_DURATION.toFixed(2)}s (${TOTAL_FRAMES} frames)`);
  console.log(`Audio     : ${AUDIO_PATH}`);
  console.log(`Output    : ${OUTPUT_PATH}`);

  const ffmpegArgs = [
    '-y',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${CANVAS_WIDTH}x${CANVAS_HEIGHT}`,
    '-r', `${FPS}`,
    '-i', '-',
    '-i', AUDIO_PATH,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '18',
    '-movflags', '+faststart',
    '-c:a', 'copy',
    '-shortest',
    OUTPUT_PATH
  ];

  const ffmpeg = spawn(FFMPEG_PATH, ffmpegArgs);
  let frameIndex = 0;
  const startTime = Date.now();

  ffmpeg.on('error', err => console.error('FFmpeg process error:', err));

  function nextBatch() {
    while (frameIndex < TOTAL_FRAMES) {
      const t = frameIndex / FPS;
      const canvas = renderFrame(t);
      const rawData = canvas.getContext('2d').getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
      const canContinue = ffmpeg.stdin.write(rawData);
      frameIndex++;

      if (frameIndex % 150 === 0 || frameIndex === TOTAL_FRAMES) {
        const pct = ((frameIndex / TOTAL_FRAMES) * 100).toFixed(1);
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const fps = (frameIndex / (Date.now() - startTime) * 1000).toFixed(1);
        process.stdout.write(`Progress: ${frameIndex}/${TOTAL_FRAMES} frames (${pct}%) - Video: ${t.toFixed(1)}s - ${fps} fps\r`);
      }

      if (!canContinue) {
        ffmpeg.stdin.once('drain', nextBatch);
        return;
      }
    }
    ffmpeg.stdin.end();
  }

  ffmpeg.on('close', code => {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\n======================================================`);
    if (code === 0) {
      const stats = fs.statSync(OUTPUT_PATH);
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
      console.log(`✅ VIDEO RENDER COMPLETE!`);
      console.log(`Saved File : ${OUTPUT_PATH}`);
      console.log(`File Size  : ${sizeMB} MB`);
      console.log(`Render Time: ${elapsed}s`);
    } else {
      console.error(`❌ Render failed with exit code: ${code}`);
    }
    console.log(`======================================================\n`);
  });

  nextBatch();
}

if (require.main === module) {
  runRenderPipeline();
}

module.exports = {
  renderFrame,
  runRenderPipeline
};
