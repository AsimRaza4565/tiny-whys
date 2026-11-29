/**
 * visual_quality_gate.js - Automated Pre-Flight Prop, Anatomy & Frame Regression Gate
 * Runs fast (<200ms) deterministic @napi-rs/canvas checks before FFmpeg rendering
 * and YouTube uploads, and via `npm test` / GitHub Actions CI.
 */

const fs = require('fs');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');
const {
  ALLOWED_PROPS,
  PROP_ALIASES,
  drawVectorProp,
  resolvePropName
} = require('./prop_library');
const { drawSam, createVideoRenderer } = require('./auto_render_engine');

function getPixel(ctx, x, y) {
  const data = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
  return { r: data[0], g: data[1], b: data[2], a: data[3] };
}

function countPaintedPixels(ctx, width, height) {
  const data = ctx.getImageData(0, 0, width, height).data;
  let painted = 0;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] > 20) painted++;
  }
  return painted;
}

/**
 * Verify all ALLOWED_PROPS resolve cleanly, never collide with aliases,
 * and render non-empty crisp graphics + check Sam's eye/cheek anatomy.
 */
function runStaticVisualGate() {
  const errors = [];

  if (!Array.isArray(ALLOWED_PROPS) || ALLOWED_PROPS.length < 30) {
    errors.push(`ALLOWED_PROPS unexpected length: ${ALLOWED_PROPS?.length || 0}`);
  }

  // 1. Prop registry & zero silent fallback parity check
  const seen = new Set();
  const canvas = createCanvas(220, 220);
  const ctx = canvas.getContext('2d');

  for (const prop of ALLOWED_PROPS) {
    if (seen.has(prop)) {
      errors.push(`Duplicate prop registered in ALLOWED_PROPS: "${prop}"`);
    }
    seen.add(prop);

    if (PROP_ALIASES[prop]) {
      errors.push(`Prop "${prop}" conflicts with PROP_ALIASES key`);
    }

    const resolved = resolvePropName(prop, null);
    if (resolved !== prop) {
      errors.push(`Prop "${prop}" failed round-trip resolvePropName (got "${resolved}")`);
    }

    try {
      ctx.clearRect(0, 0, 220, 220);
      drawVectorProp(ctx, prop, 110, 110, 180, 0.25);
      const painted = countPaintedPixels(ctx, 220, 220);
      if (painted < 30) {
        errors.push(`Prop "${prop}" rendered nearly blank frame (${painted} sampled pixels)`);
      }
    } catch (err) {
      errors.push(`Prop "${prop}" threw during render: ${err.message}`);
    }
  }

  // 2. Boundary-safe alias regression assertions (prevent substring bugs like heartbeat->ear or juice->ice)
  const aliasAssertions = [
    ['heartbeat', 'heart'],
    ['apple_juice', 'apple'],
    ['voice_wave', 'wave'],
    ['ripening_banana', 'banana_brown'],
    ['inner_ear', 'ear_spiral'],
    ['c2h4', 'ethylene_gas'],
    ['completely_unknown_prop_xyz', 'question_spark']
  ];
  for (const [input, expected] of aliasAssertions) {
    const got = resolvePropName(input, 'question_spark');
    if (got !== expected) {
      errors.push(`Alias assertion failed: "${input}" -> "${got}" (expected "${expected}")`);
    }
  }

  // 3. Sam facial anatomy & cheek-eye spacing pixel verification (Rule 33)
  const samCanvas = createCanvas(400, 420);
  const samCtx = samCanvas.getContext('2d');
  const cx = 200;
  const cy = 180;

  for (const eyeState of ['shocked', 'happy', 'normal']) {
    for (const wardrobe of ['casual', 'cook']) {
      try {
        samCtx.clearRect(0, 0, 400, 420);
        drawSam(samCtx, cx, cy, 1.0, { eyeState, wardrobe, handsUp: eyeState === 'shocked' });
      } catch (err) {
        errors.push(`drawSam(${eyeState}, ${wardrobe}) threw: ${err.message}`);
      }
    }
  }

  // Re-render shocked state to inspect exact sclera, skin gap, and cheek pixels
  samCtx.clearRect(0, 0, 400, 420);
  drawSam(samCtx, cx, cy, 1.0, { eyeState: 'shocked', wardrobe: 'casual', handsUp: true });

  for (const sx of [-1, 1]) {
    const sclera = getPixel(samCtx, cx + sx * 42, cy + 38);
    if (sclera.r < 235 || sclera.g < 235 || sclera.b < 235) {
      errors.push(`Sam shocked lower sclera contaminated (${sx < 0 ? 'left' : 'right'} rgb=${sclera.r},${sclera.g},${sclera.b})`);
    }

    const skinGap = getPixel(samCtx, cx + sx * 54, cy + 50);
    if (skinGap.r < 230 || skinGap.g < 190 || (skinGap.r - skinGap.g) >= 52) {
      errors.push(`Sam cheek too close to eye (${sx < 0 ? 'left' : 'right'} gap rgb=${skinGap.r},${skinGap.g},${skinGap.b})`);
    }

    const cheek = getPixel(samCtx, cx + sx * 76, cy + 68);
    if (cheek.r < 215 || (cheek.r - cheek.g) < 55) {
      errors.push(`Sam rosy blush missing at cheekbone (${sx < 0 ? 'left' : 'right'} rgb=${cheek.r},${cheek.g},${cheek.b})`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Visual quality gate failed:\n - ${errors.join('\n - ')}`);
  }

  return { propCount: ALLOWED_PROPS.length, status: 'ok' };
}

/**
 * Verify a specific generated video's storyboard, props, key frames, and poster
 * render cleanly before FFmpeg encoding or YouTube upload.
 */
function runVideoStoryboardGate(videoId) {
  const sbPath = path.join(__dirname, `storyboard_video_${videoId}.json`);
  if (!fs.existsSync(sbPath)) {
    throw new Error(`Missing storyboard for Video #${videoId}: ${sbPath}`);
  }

  const renderer = createVideoRenderer(videoId);
  const { storyboard, duration, renderFrame, renderThumbnailPoster } = renderer;

  if (!Array.isArray(storyboard?.scenes) || storyboard.scenes.length !== 8) {
    throw new Error(`Video #${videoId} storyboard must have 8 scenes`);
  }

  const propSummary = [];
  for (const sc of storyboard.scenes) {
    const v = sc.visual || {};
    const fields = ['propCenter', 'propAccent', 'leftProp', 'rightProp'];
    for (const f of fields) {
      if (v[f] && !ALLOWED_PROPS.includes(v[f])) {
        throw new Error(`Video #${videoId} scene ${sc.scene_id} invalid ${f}: "${v[f]}"`);
      }
    }
    propSummary.push(`S${sc.scene_id}:${v.propCenter || '-'}`);
  }

  // Render key checkpoints (Frame 0 hook, midpoint, outro, plus 9:16 custom poster)
  for (const tCheck of [0, Math.max(0.5, duration * 0.5), Math.max(1, duration - 0.5)]) {
    renderFrame(tCheck);
  }
  renderThumbnailPoster();

  console.log(`✓ Visual gate passed Video #${videoId} (${duration}s | ${propSummary.join(', ')})`);
  return { videoId, duration, propSummary };
}

if (require.main === module) {
  const videoArg = process.argv.find((a) => a.startsWith('--video='));
  const res = runStaticVisualGate();
  console.log(`✅ Static visual quality gate passed (${res.propCount} props + Sam face geometry OK)`);
  if (videoArg) {
    const vid = Number(videoArg.split('=')[1]);
    runVideoStoryboardGate(vid);
  }
}

module.exports = {
  runStaticVisualGate,
  runVideoStoryboardGate
};
