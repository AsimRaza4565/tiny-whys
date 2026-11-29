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
const {
  WIDTH,
  HEIGHT,
  MAIN_CARD,
  SUBSCRIBE_Y,
  drawSam,
  drawCaptions,
  renderSceneLayout,
  createVideoRenderer
} = require('./auto_render_engine');

function getPixel(ctx, x, y) {
  const data = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
  return { r: data[0], g: data[1], b: data[2], a: data[3] };
}

function assertMainContainerBounds(ctx, label, errors) {
  const cx = WIDTH / 2;
  const bgRef = getPixel(ctx, cx, 40);
  const topBorder = getPixel(ctx, cx, MAIN_CARD.y);
  const botBorder = getPixel(ctx, cx, MAIN_CARD.y + MAIN_CARD.h);
  const outerTop = getPixel(ctx, cx, MAIN_CARD.y - 12);
  const outerBot = getPixel(ctx, cx, MAIN_CARD.y + MAIN_CARD.h + 12);

  const isNavy = (p) => p.r < 40 && p.g < 48 && p.b < 70 && p.a > 240;
  const matchesBg = (p) => Math.abs(p.r - bgRef.r) <= 6 && Math.abs(p.g - bgRef.g) <= 6 && Math.abs(p.b - bgRef.b) <= 6;

  if (!isNavy(topBorder)) {
    errors.push(`${label}: top container border missing at y=${MAIN_CARD.y} (rgb=${topBorder.r},${topBorder.g},${topBorder.b})`);
  }
  if (!isNavy(botBorder)) {
    errors.push(`${label}: bottom container border missing at y=${MAIN_CARD.y + MAIN_CARD.h} (rgb=${botBorder.r},${botBorder.g},${botBorder.b})`);
  }
  if (!matchesBg(outerTop)) {
    errors.push(`${label}: content spilled above container top y=${MAIN_CARD.y - 12} (rgb=${outerTop.r},${outerTop.g},${outerTop.b} vs bg=${bgRef.r},${bgRef.g},${bgRef.b})`);
  }
  if (!matchesBg(outerBot)) {
    errors.push(`${label}: content spilled below container bottom y=${MAIN_CARD.y + MAIN_CARD.h + 12} (rgb=${outerBot.r},${outerBot.g},${outerBot.b} vs bg=${bgRef.r},${bgRef.g},${bgRef.b})`);
  }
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

  // 4. Verify consistent main container bounds across ALL 7 scene layouts (Rule 34)
  const layouts = ['hook_anomaly', 'split_vs', 'macro_zoom', 'gauge_burst', 'wave_spectrum', 'try_this_experiment', 'outro_cta'];
  const frameCanvas = createCanvas(WIDTH, HEIGHT);
  const frameCtx = frameCanvas.getContext('2d');
  const mockStoryboard = {
    topic: 'Why Do Bananas Turn Brown?',
    wardrobe: 'cook',
    theme: { bgLight: '#EFF6FF', accent: '#2563EB', badgeBg: '#DBEAFE', badgeText: '#1E40AF' },
    titleLines: ['WHY DO BANANAS', 'TURN BROWN?']
  };
  for (const layout of layouts) {
    frameCtx.fillStyle = '#EFF6FF';
    frameCtx.fillRect(0, 0, WIDTH, HEIGHT);
    const mockScene = {
      scene_id: layout === 'hook_anomaly' ? 1 : layout === 'outro_cta' ? 8 : 3,
      visual: {
        layout,
        headerBadge: 'TEST HEADER BADGE',
        footerBadge: 'TEST FOOTER BADGE',
        propCenter: 'banana_brown',
        propAccent: 'ethylene_gas',
        leftTitle: 'BEFORE',
        leftProp: 'banana',
        leftFooter: 'FRESH',
        rightTitle: 'AFTER',
        rightProp: 'banana_brown',
        rightFooter: 'BROWN',
        gaugeValue: 135,
        gaugeMax: 180,
        gaugeUnit: 'PSI',
        nextTeaser: 'NEXT: WHY DOES BREAD RISE?'
      }
    };
    renderSceneLayout(frameCtx, mockStoryboard, mockScene, 0.25, 0.5);
    drawCaptions(frameCtx, [{
      start: 0,
      end: 5,
      lines: ['WWWWWWWWWWWWWWWWWWWWWW', 'turn brown right here!']
    }], 0.25);
    assertMainContainerBounds(frameCtx, `layout=${layout}`, errors);

    // Ensure white interior clearance between caption box and card bottom border (Rule 25 + 34)
    for (const px of [MAIN_CARD.x + 56, WIDTH / 2, MAIN_CARD.x + MAIN_CARD.w - 56]) {
      const innerMargin = getPixel(frameCtx, px, MAIN_CARD.y + MAIN_CARD.h - 20);
      if (innerMargin.r < 240 || innerMargin.g < 240 || innerMargin.b < 240) {
        errors.push(`layout=${layout}: caption overlapped near container margin at (${px}, ${MAIN_CARD.y + MAIN_CARD.h - 20}) rgb=${innerMargin.r},${innerMargin.g},${innerMargin.b}`);
      }
    }

    // Verify Subscribe CTA sits below MAIN_CARD and above Shorts 22% bottom overlay on outro scene
    if (layout === 'outro_cta') {
      if (SUBSCRIBE_Y <= MAIN_CARD.y + MAIN_CARD.h || SUBSCRIBE_Y >= HEIGHT * 0.78) {
        errors.push(`SUBSCRIBE_Y (${SUBSCRIBE_Y}) must sit strictly below MAIN_CARD bottom (${MAIN_CARD.y + MAIN_CARD.h}) and above 1497`);
      }
      const ctaPill = getPixel(frameCtx, WIDTH / 2, SUBSCRIBE_Y - 22);
      if (ctaPill.r < 210 || ctaPill.g > 110 || ctaPill.b > 100) {
        errors.push(`Subscribe CTA pill missing below container at (540, ${SUBSCRIBE_Y - 22}) rgb=${ctaPill.r},${ctaPill.g},${ctaPill.b}`);
      }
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

  // Render key checkpoints (Frame 0 hook, midpoint, outro, plus 9:16 custom poster) and check container bounds
  const frameErrors = [];
  for (const tCheck of [0, Math.max(0.5, duration * 0.5), Math.max(1, duration - 0.5)]) {
    const fc = renderFrame(tCheck);
    const fCtx = fc.getContext('2d');
    if (storyboard?.theme?.bgLight) {
      assertMainContainerBounds(fCtx, `Video #${videoId} t=${tCheck.toFixed(1)}s`, frameErrors);
    }
    const clearancePx = getPixel(fCtx, WIDTH / 2, MAIN_CARD.y + MAIN_CARD.h - 20);
    if (clearancePx.r < 240 || clearancePx.g < 240 || clearancePx.b < 240) {
      frameErrors.push(`Video #${videoId} t=${tCheck.toFixed(1)}s: caption/content touched bottom margin rgb=${clearancePx.r},${clearancePx.g},${clearancePx.b}`);
    }
  }
  if (frameErrors.length > 0) {
    throw new Error(`Storyboard frame bounds failed:\n - ${frameErrors.join('\n - ')}`);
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
