/**
 * render_engine_video_5.js - Procedural Video Renderer for Video #5
 * Topic: "Why Do We Get Goosebumps? 🥶"
 *
 * Retention & Visual Rules Enforced:
 * - Rule 27 (Frame 1 Anomaly): Macro skin goosebumps snapping upright + ghostly wolf silhouette at 0.0s.
 * - Rule 28 (Hook Caption <= 8 Words): "Your body still thinks you're a wolf!" (7 words).
 * - Rule 29 (Paradox-First): Zero throat-clearing.
 * - Rule 20 (Context Wardrobe): Sam in casual teal hoodie / jacket (NO chef hat or apron).
 * - Rule 25 (Mathematical Centering & Clearance): >= 35px internal margin from all borders.
 * - Rule 26 (Subscribe Non-Occlusion): Anchored at Y=1030 below Sam and Next Video teaser.
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

// Palettes: Cool Chilly Slate-Blue & Warm Skin / Muscle Accents
const PALETTE = {
  bgLight: '#EEF2FF',        // Cool chilly periwinkle-slate tint
  bgCard: '#FFFFFF',
  skinLight: '#FDE2C8',      // Epidermis top layer
  skinMid: '#F5C49E',        // Dermis layer
  skinDeep: '#E8A87C',       // Subcutaneous edge
  skinBumpShade: '#E2A174',
  muscleRed: '#EF4444',      // Arrector pili muscle
  muscleDark: '#B91C1C',
  hairBrown: '#3F2E21',      // Hair shaft
  wolfSlate: '#475569',      // Ghostly wolf silhouette
  wolfGlow: '#94A3B8',
  chillBlue: '#38BDF8',      // Cold wind / air pocket
  chillDeep: '#0284C7',
  warmOrange: '#FB923C',     // Trapped body heat
  sparkYellow: '#FACC15',    // Nerve / adrenaline pulse
  navyDark: '#0F172A',       // Outlines & typography
  strokeWidth: 8,
  // Sam casual attire (NO chef wear - Rule 20)
  skin: '#FCD5B5',
  hair: '#4A3728',
  hoodieTeal: '#0D9488',
  hoodieShade: '#0F766E',
  hoodieCollar: '#CCFBF1',
  cheeks: 'rgba(244, 63, 94, 0.35)'
};

// Captions Loader & Topic Gate (Rule 16)
const CAPTIONS_FILE = path.join(__dirname, 'captions_video_5.json');
let captions = [];
if (fs.existsSync(CAPTIONS_FILE)) {
  captions = JSON.parse(fs.readFileSync(CAPTIONS_FILE, 'utf8'));
  const sampleSubtitles = captions.slice(0, 8).map(c => c.lines.join(' ')).join(' ').toLowerCase();
  if (!sampleSubtitles.includes('wolf') && !sampleSubtitles.includes('goosebumps') && !sampleSubtitles.includes('fur') && !sampleSubtitles.includes('body')) {
    console.warn(`[Warning] Captions check: "${sampleSubtitles}"`);
  }
}

// Scene Timings Loader
const TIMINGS_FILE = path.join(__dirname, 'scene_timings_video_5.json');
let sceneTimings = [];
if (fs.existsSync(TIMINGS_FILE)) {
  sceneTimings = JSON.parse(fs.readFileSync(TIMINGS_FILE, 'utf8'));
}

// Helper: Rounded Rectangle
function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke = true, strokeColor = PALETTE.navyDark, lineWidth = PALETTE.strokeWidth) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// Auto-Padded Pill Badge (Rule 21)
function drawPillBadge(ctx, text, cx, cy, minWidth = 0, bgColor = '#FFFFFF', textColor = '#0F172A', fontSize = 30, customPadX = null) {
  ctx.save();
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const paddingX = customPadX !== null ? customPadX : Math.max(30, Math.round(fontSize * 1.15));
  const w = Math.max(minWidth, Math.round(textWidth + paddingX * 2));
  const h = fontSize + 32;
  const x = cx - w / 2;
  const y = cy - h / 2;

  drawRoundedRect(ctx, x + 4, y + 6, w, h, h / 2, 'rgba(15, 23, 42, 0.15)', false);
  drawRoundedRect(ctx, x, y, w, h, h / 2, bgColor, true, PALETTE.navyDark, 6);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, cx, cy);

  ctx.restore();
  return { w, h, left: x, right: x + w, top: y, bottom: y + h };
}

// Title Badge on First Screen (Rule 18: Frame 0 - 2.8s)
function drawTitleBadge(ctx, x, y, alpha = 1.0) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const titleLines = [
    'WHY DO YOU GET',
    'GOOSEBUMPS? 🥶'
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 52px system-ui, -apple-system, sans-serif';

  const w1 = ctx.measureText(titleLines[0]).width;
  const w2 = ctx.measureText(titleLines[1]).width;
  const maxW = Math.max(w1, w2);
  const badgeW = maxW + 110;
  const badgeH = 170;
  const badgeX = x - badgeW / 2;
  const badgeY = y - badgeH / 2;

  drawRoundedRect(ctx, badgeX + 6, badgeY + 10, badgeW, badgeH, 32, 'rgba(15, 23, 42, 0.22)', false);
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 32, '#FFC93C', true, PALETTE.navyDark, 8);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeText(titleLines[0], x, y - 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleLines[0], x, y - 34);

  ctx.strokeText(titleLines[1], x, y + 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleLines[1], x, y + 34);

  ctx.restore();
}

// Stylized Howling Wolf Silhouette (for Wolf Ancestry Reflex)
function drawWolfSilhouette(ctx, cx, cy, scale = 1.0, alpha = 0.22) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  // Howling wolf head & neck profile facing up-right
  ctx.moveTo(-120, 120); // Back shoulder
  ctx.quadraticCurveTo(-90, 40, -50, -10); // Neck back
  ctx.lineTo(-45, -65); // Left ear back
  ctx.lineTo(-20, -40); // Ear inner
  ctx.lineTo(-10, -75); // Right ear tip
  ctx.lineTo(15, -45);  // Forehead
  ctx.lineTo(75, -95);  // Snout pointing up howling
  ctx.quadraticCurveTo(90, -85, 78, -68); // Nose tip
  ctx.lineTo(35, -35);  // Upper jaw
  ctx.lineTo(65, -55);  // Open lower jaw howling
  ctx.quadraticCurveTo(75, -40, 40, -15); // Chin
  ctx.quadraticCurveTo(25, 45, 55, 120); // Chest
  ctx.closePath();

  ctx.fillStyle = PALETTE.wolfSlate;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Moon behind wolf head
  ctx.globalAlpha = alpha * 0.7;
  ctx.beginPath();
  ctx.arc(85, -105, 55, 0, Math.PI * 2);
  ctx.fillStyle = '#FDE047';
  ctx.fill();

  ctx.restore();
}

// Macro Skin Goosebumps Cross-Section (for Scene 1, 3, 4)
function drawMacroSkinSection(ctx, cx, cy, w = 720, h = 360, opts = {}) {
  const {
    bumpHeight = 32,
    hairAngle = 0, // 0 = straight upright! Positive = relaxed leaning
    showMuscle = false,
    muscleTaut = 1.0,
    zapPulse = 0,
    numFollicles = 3
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);

  const left = -w / 2;
  const right = w / 2;
  const topY = -h / 2 + 60;
  const bottomY = h / 2;

  // Clip inside rounded frame
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left + 32, topY - 80);
  ctx.lineTo(right - 32, topY - 80);
  ctx.arcTo(right, topY - 80, right, topY - 48, 32);
  ctx.lineTo(right, bottomY - 32);
  ctx.arcTo(right, bottomY, right - 32, bottomY, 32);
  ctx.lineTo(left + 32, bottomY);
  ctx.arcTo(left, bottomY, left, bottomY - 32, 32);
  ctx.lineTo(left, topY - 48);
  ctx.arcTo(left, topY - 80, left + 32, topY - 80, 32);
  ctx.closePath();
  ctx.fillStyle = '#E0F2FE';
  ctx.fill();
  ctx.clip();

  // Follicle X positions
  const spacings = [];
  if (numFollicles === 1) {
    spacings.push(-40);
  } else {
    const span = w * 0.54;
    for (let i = 0; i < numFollicles; i++) {
      spacings.push(-span / 2 - 20 + (span / (numFollicles - 1)) * i);
    }
  }

  // Draw Dermis Base Layer with Bumps
  ctx.beginPath();
  ctx.moveTo(left, bottomY);
  ctx.lineTo(left, topY);
  for (const fx of spacings) {
    ctx.lineTo(fx - 75, topY);
    ctx.bezierCurveTo(fx - 35, topY, fx - 25, topY - bumpHeight, fx, topY - bumpHeight);
    ctx.bezierCurveTo(fx + 25, topY - bumpHeight, fx + 35, topY, fx + 75, topY);
  }
  ctx.lineTo(right, topY);
  ctx.lineTo(right, bottomY);
  ctx.closePath();

  ctx.fillStyle = PALETTE.skinMid;
  ctx.fill();

  // Epidermis top strip following bumps
  ctx.beginPath();
  ctx.moveTo(left, topY + 28);
  for (const fx of spacings) {
    ctx.lineTo(fx - 75, topY + 28);
    ctx.bezierCurveTo(fx - 35, topY + 28, fx - 25, topY - bumpHeight + 28, fx, topY - bumpHeight + 28);
    ctx.bezierCurveTo(fx + 25, topY - bumpHeight + 28, fx + 35, topY + 28, fx + 75, topY + 28);
  }
  ctx.lineTo(right, topY + 28);
  ctx.lineTo(right, topY);
  for (let i = spacings.length - 1; i >= 0; i--) {
    const fx = spacings[i];
    ctx.lineTo(fx + 75, topY);
    ctx.bezierCurveTo(fx + 35, topY, fx + 25, topY - bumpHeight, fx, topY - bumpHeight);
    ctx.bezierCurveTo(fx - 25, topY - bumpHeight, fx - 35, topY, fx - 75, topY);
  }
  ctx.lineTo(left, topY);
  ctx.closePath();
  ctx.fillStyle = PALETTE.skinLight;
  ctx.fill();

  // Stroke surface skin line
  ctx.beginPath();
  ctx.moveTo(left, topY);
  for (const fx of spacings) {
    ctx.lineTo(fx - 75, topY);
    ctx.bezierCurveTo(fx - 35, topY, fx - 25, topY - bumpHeight, fx, topY - bumpHeight);
    ctx.bezierCurveTo(fx + 25, topY - bumpHeight, fx + 35, topY, fx + 75, topY);
  }
  ctx.lineTo(right, topY);
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Hair Follicles & Arrector Pili Muscles
  for (const fx of spacings) {
    const surfaceY = topY - bumpHeight;
    const rootY = topY + 125;
    const pivotY = surfaceY + 10;

    // Follicle bulb pocket
    ctx.save();
    ctx.translate(fx, pivotY);
    ctx.rotate(hairAngle);

    // Sub-surface follicle shaft
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-14, rootY - pivotY);
    ctx.arc(0, rootY - pivotY, 18, Math.PI, 0, true);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fillStyle = PALETTE.skinDeep;
    ctx.fill();
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Hair Strand shooting upward above skin!
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.quadraticCurveTo(-4, -55, 0, -110);
    ctx.quadraticCurveTo(4, -55, 7, 5);
    ctx.closePath();
    ctx.fillStyle = PALETTE.hairBrown;
    ctx.fill();
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.restore();

    // Arrector Pili Muscle Ribbon attached from lower root to upper dermis
    if (showMuscle) {
      const attachX = fx + 15 + Math.sin(hairAngle) * 35;
      const attachY = topY + 95;
      const anchorX = fx + 115;
      const anchorY = topY + 34;

      // Slack curve when relaxed, straight tight rope when contracted!
      const sag = (1.0 - muscleTaut) * 28;
      const midX = (attachX + anchorX) / 2;
      const midY = (attachY + anchorY) / 2 + sag;

      // Muscle ribbon outer stroke
      ctx.beginPath();
      ctx.moveTo(attachX, attachY);
      ctx.quadraticCurveTo(midX, midY, anchorX, anchorY);
      ctx.strokeStyle = PALETTE.navyDark;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Muscle red fill
      ctx.beginPath();
      ctx.moveTo(attachX, attachY);
      ctx.quadraticCurveTo(midX, midY, anchorX, anchorY);
      ctx.strokeStyle = PALETTE.muscleRed;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Muscle striations
      if (zapPulse > 0) {
        ctx.beginPath();
        ctx.arc(midX, midY, 14 + zapPulse * 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.fill();
      }
    }
  }

  ctx.restore();

  // Outer Frame Border
  drawRoundedRect(ctx, left, topY - 80, w, bottomY - (topY - 80), 32, null, true, PALETTE.navyDark, 8);
  ctx.restore();
}

// Sam Mascot Rig (Rule 20: Casual Teal Hoodie — ZERO chef hat or apron!)
function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    eyeState = 'normal',
    mouthState = 'smile',
    headBob = 0,
    waving = false,
    shivering = false,
    headphones = false,
    goosebumpsOnArm = false
  } = opts;

  ctx.save();
  const shiverX = shivering ? Math.sin(headBob * 18) * 5 : 0;
  ctx.translate(x + shiverX, y + headBob);
  ctx.scale(scale, scale);

  // Torso: Casual Teal Hoodie (NO chef attire - Rule 20)
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, PALETTE.hoodieTeal, true);

  // Hoodie kangaroo pocket
  drawRoundedRect(ctx, -70, 265, 140, 85, 20, PALETTE.hoodieShade, true, PALETTE.navyDark, 6);

  // Hoodie Collar & Drawstrings
  drawRoundedRect(ctx, -65, 145, 130, 45, 20, PALETTE.hoodieCollar, true);
  ctx.beginPath();
  ctx.moveTo(-26, 185);
  ctx.lineTo(-26, 235);
  ctx.moveTo(26, 185);
  ctx.lineTo(26, 235);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Left arm (bare forearm if showing goosebumps or crossed if shivering)
  if (shivering) {
    // Arms crossed hugging torso
    drawRoundedRect(ctx, -145, 175, 48, 125, 24, PALETTE.hoodieTeal, true);
    drawRoundedRect(ctx, -135, 255, 150, 44, 22, PALETTE.skin, true);
    if (goosebumpsOnArm) {
      ctx.fillStyle = PALETTE.skin;
      ctx.strokeStyle = PALETTE.navyDark;
      ctx.lineWidth = 4;
      for (let gx = -105; gx <= -25; gx += 26) {
        ctx.beginPath();
        ctx.arc(gx, 254, 7, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    drawRoundedRect(ctx, -145, 175, 45, 130, 22, PALETTE.hoodieTeal, true);
    drawRoundedRect(ctx, -145, 280, 45, 45, 22, PALETTE.skin, true);
  }

  // Right arm
  if (waving) {
    ctx.save();
    ctx.translate(115, 200);
    const waveAngle = 0.75 + Math.sin(headBob * 4) * 0.25;
    ctx.rotate(waveAngle);
    drawRoundedRect(ctx, -18, -125, 45, 130, 22, PALETTE.hoodieTeal, true);
    drawRoundedRect(ctx, -20, -165, 50, 48, 22, PALETTE.skin, true);
    ctx.restore();
  } else if (shivering) {
    drawRoundedRect(ctx, 97, 175, 48, 125, 24, PALETTE.hoodieTeal, true);
    drawRoundedRect(ctx, -15, 265, 150, 44, 22, PALETTE.skin, true);
  } else {
    drawRoundedRect(ctx, 100, 175, 45, 130, 22, PALETTE.hoodieTeal, true);
    drawRoundedRect(ctx, 100, 280, 45, 45, 22, PALETTE.skin, true);
  }

  // Head
  ctx.beginPath();
  ctx.arc(0, 30, 125, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.skin;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Ears
  drawRoundedRect(ctx, -145, 15, 25, 45, 12, PALETTE.skin, true);
  drawRoundedRect(ctx, 120, 15, 25, 45, 12, PALETTE.skin, true);

  // Natural Hair
  ctx.beginPath();
  ctx.moveTo(-130, 20);
  ctx.quadraticCurveTo(-145, -50, -100, -100);
  ctx.quadraticCurveTo(-50, -145, 0, -145);
  ctx.quadraticCurveTo(50, -145, 100, -100);
  ctx.quadraticCurveTo(145, -50, 130, 20);
  ctx.quadraticCurveTo(110, -25, 75, -45);
  ctx.quadraticCurveTo(25, -15, -15, -48);
  ctx.quadraticCurveTo(-60, -18, -95, -45);
  ctx.quadraticCurveTo(-120, -25, -130, 20);
  ctx.closePath();
  ctx.fillStyle = PALETTE.hair;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Over-ear Headphones (Scene 7 Music Chills)
  if (headphones) {
    // Headband arc
    ctx.beginPath();
    ctx.arc(0, 10, 142, 1.05 * Math.PI, 1.95 * Math.PI);
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 10, 142, 1.05 * Math.PI, 1.95 * Math.PI);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Left & Right Ear Cups
    drawRoundedRect(ctx, -162, -10, 38, 86, 18, '#38BDF8', true, PALETTE.navyDark, 7);
    drawRoundedRect(ctx, 124, -10, 38, 86, 18, '#38BDF8', true, PALETTE.navyDark, 7);
  }

  // Rosy Blush
  ctx.beginPath();
  ctx.arc(-60, 55, 22, 0, Math.PI * 2);
  ctx.arc(60, 55, 22, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cheeks;
  ctx.fill();

  // Eyes (Rule 1: Isolated beginPath blocks)
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'happy') {
    ctx.beginPath();
    ctx.arc(-42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 68, 28, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'shiver') {
    // Tightly squinted shivering eyes
    ctx.beginPath();
    ctx.moveTo(-55, 15);
    ctx.lineTo(-30, 25);
    ctx.lineTo(-55, 35);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(55, 15);
    ctx.lineTo(30, 25);
    ctx.lineTo(55, 35);
    ctx.stroke();

    // Wavy chattering mouth
    ctx.beginPath();
    ctx.moveTo(-28, 72);
    ctx.lineTo(-14, 64);
    ctx.lineTo(0, 74);
    ctx.lineTo(14, 64);
    ctx.lineTo(28, 72);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-42, 20, 15, 0, Math.PI * 2);
    ctx.arc(42, 20, 15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.navyDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-46, 16, 5, 0, Math.PI * 2);
    ctx.arc(38, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    if (mouthState === 'puzzled') {
      ctx.beginPath();
      ctx.arc(0, 76, 14, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 68, 24, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }

  ctx.restore();
}

// Captions Overlay inside Safe Zone
function drawCaptions(ctx, t) {
  const activeCard = captions.find(c => t >= c.start && t < c.end);
  if (!activeCard) return;

  ctx.save();
  const cardY = 1380;
  const lines = activeCard.lines || [];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';

  let maxW = 0;
  for (const line of lines) {
    const w = ctx.measureText(line).width;
    if (w > maxW) maxW = w;
  }
  const badgeW = Math.max(460, maxW + 90);
  const badgeH = lines.length === 1 ? 84 : 142;
  const badgeX = WIDTH / 2 - badgeW / 2;
  const badgeY = cardY - badgeH / 2;

  drawRoundedRect(ctx, badgeX + 4, badgeY + 6, badgeW, badgeH, 24, 'rgba(15, 23, 42, 0.25)', false);
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 24, '#0F172A', false);

  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0F172A';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  if (lines.length === 1) {
    ctx.strokeText(lines[0], WIDTH / 2, cardY);
    ctx.fillText(lines[0], WIDTH / 2, cardY);
  } else if (lines.length === 2) {
    ctx.strokeText(lines[0], WIDTH / 2, cardY - 28);
    ctx.fillText(lines[0], WIDTH / 2, cardY - 28);
    ctx.strokeText(lines[1], WIDTH / 2, cardY + 28);
    ctx.fillText(lines[1], WIDTH / 2, cardY + 28);
  }

  ctx.restore();
}

// ==========================================
// SCENE RENDERERS (1 to 8)
// ==========================================

// SCENE 1: Frame 1 Anomaly (Macro Goosebumps snapping upright + Ghostly Wolf Silhouette)
function renderScene1(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Title Banner on First Screen (0 to 2.8s) - Rule 18
  const titleAlpha = t < 2.4 ? 1.0 : Math.max(0, 1.0 - (t - 2.4) / 0.4);
  drawTitleBadge(ctx, WIDTH / 2, 230, titleAlpha);

  if (titleAlpha < 0.6) {
    drawPillBadge(ctx, 'ANCIENT WOLF REFLEX! 🐺', WIDTH / 2, 325, 0, '#FEF3C7', '#92400E', 28);
  }

  // Ghostly Howling Wolf Silhouette cleanly centered inside card below Title Banner (Active at Frame 1!)
  drawWolfSilhouette(ctx, WIDTH / 2, 495, 0.92, 0.36 + Math.sin(t * 3) * 0.04);

  // Macro Skin Close-Up at Center with Bumps & Upright Hair Snapping Up at 0.0s!
  const snapProgress = Math.min(1.0, t / 0.5);
  const bumpH = 26 + snapProgress * 12 + Math.sin(t * 4) * 3;
  const hAngle = (1.0 - snapProgress) * 0.35; // Snaps strictly upright (0 rad) immediately!
  drawMacroSkinSection(ctx, WIDTH / 2, 835, 820, 370, {
    bumpHeight: bumpH,
    hairAngle: hAngle,
    showMuscle: true,
    muscleTaut: 1.0,
    numFollicles: 3
  });

  // Bottom Hook Callout Badge
  drawPillBadge(ctx, 'NO FUR... SAME REFLEX! 😱', WIDTH / 2, 1120, 0, '#EF4444', '#FFFFFF', 26);
}

// SCENE 2: Wrong Intuition (Sam Shivering, Tiny Bumps Don't Warm Bare Skin)
function renderScene2(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  drawPillBadge(ctx, 'TINY BUMPS DON\'T WARM YOU! ❄️', WIDTH / 2, 325, 0, '#E0F2FE', '#0369A1', 28);

  // Cold Wind Swirls strictly inside card borders
  ctx.save();
  ctx.beginPath();
  ctx.rect(85, 380, WIDTH - 170, 520);
  ctx.clip();
  ctx.strokeStyle = PALETTE.chillBlue;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const wy = 460 + i * 110;
    const offset = ((t * 160 + i * 110) % 240) - 40;
    ctx.beginPath();
    ctx.moveTo(140 + offset, wy);
    ctx.quadraticCurveTo(220 + offset, wy - 22, 300 + offset, wy);
    ctx.stroke();
  }
  ctx.restore();

  // Sam shivering in teal hoodie
  drawSam(ctx, WIDTH / 2, 570, 0.92, {
    eyeState: 'shiver',
    shivering: true,
    goosebumpsOnArm: true,
    headBob: t * 2
  });

  // Magnified Arm Bump Callout Badge
  drawPillBadge(ctx, 'ZERO INSULATION ON BARE SKIN! 🤷', WIDTH / 2, 1020, 0, '#FEE2E2', '#B91C1C', 26);
  drawPillBadge(ctx, 'SO WHY DO WE STILL GET THEM?', WIDTH / 2, 1130, 0, '#FEF3C7', '#92400E', 24);
}

// SCENE 3: Arrector Pili Micro-Muscles
function renderScene3(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  drawPillBadge(ctx, 'MEET THE ARRECTOR PILI MUSCLE 💪', WIDTH / 2, 325, 0, '#FEE2E2', '#B91C1C', 27);

  // Single Zoomed Follicle with Highlighted Muscle Ribbon
  drawMacroSkinSection(ctx, WIDTH / 2, 680, 780, 460, {
    bumpHeight: 16,
    hairAngle: 0.4,
    showMuscle: true,
    muscleTaut: 0.4,
    numFollicles: 1
  });

  // Label pointing cleanly to the muscle & hair root
  drawPillBadge(ctx, 'HAIR FOLLICLE 🌱', 330, 990, 0, '#FFFFFF', PALETTE.navyDark, 23);
  drawPillBadge(ctx, 'MICRO MUSCLE RIBBON 🔴', 720, 990, 0, '#FEE2E2', '#B91C1C', 23);

  drawPillBadge(ctx, 'ATTACHED TO EVERY SINGLE HAIR ROOT', WIDTH / 2, 1120, 0, '#E0F2FE', '#0369A1', 25);
}

// SCENE 4: Adrenaline Nerve Signal Trigger
function renderScene4(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  drawPillBadge(ctx, 'ADRENALINE FIRES THE SIGNAL! ⚡', WIDTH / 2, 325, 0, '#FEF3C7', '#92400E', 28);

  // Brain Nerve Pulse Icon at Top
  const cx = WIDTH / 2;
  drawPillBadge(ctx, '🧠 COLD OR FEAR SIGNAL', cx, 435, 0, '#E0F2FE', '#0369A1', 24);

  // Lightning Bolt Zapping Down into Muscle
  const pulseY = 480 + ((t * 160) % 90);
  ctx.save();
  ctx.strokeStyle = PALETTE.sparkYellow;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, 485);
  ctx.lineTo(cx - 22, 525);
  ctx.lineTo(cx + 18, 535);
  ctx.lineTo(cx - 10, 585);
  ctx.stroke();
  ctx.restore();

  // Contracted Taut Muscle Pulling Hair Upright
  drawMacroSkinSection(ctx, WIDTH / 2, 790, 780, 400, {
    bumpHeight: 38,
    hairAngle: 0,
    showMuscle: true,
    muscleTaut: 1.0,
    zapPulse: Math.abs(Math.sin(t * 8)),
    numFollicles: 2
  });

  drawPillBadge(ctx, 'MUSCLES SNAP TAUT ALL AT ONCE! 💥', cx, 1110, 0, '#EF4444', '#FFFFFF', 26);
}

// SCENE 5: Piloerection & Trapped Air (Wolf Fur vs Human Skin)
function renderScene5(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  drawPillBadge(ctx, 'PILOERECTION: TRAPPING WARM AIR 🔥', WIDTH / 2, 325, 0, '#FEF3C7', '#92400E', 27);

  const cardW = 410;
  const cardH = 650;
  const topY = 410;

  // Left Container: Furry Ancestor Coat
  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#FFF7ED', true);
  drawPillBadge(ctx, 'FURRY ANCESTORS 🐺', 305, topY + 60, 0, '#FFEDD5', '#9A3412', 23);

  // Thick Upright Fur Strands + Warm Orange Air Pockets
  ctx.save();
  ctx.translate(305, topY + 360);
  // Skin base
  drawRoundedRect(ctx, -160, 40, 320, 70, 18, PALETTE.skinMid, true);
  // Warm air glow pockets between hairs
  for (let hx = -110; hx <= 110; hx += 55) {
    ctx.beginPath();
    ctx.arc(hx + 27, -20, 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.fill();
  }
  // Thick fur strands standing upright
  ctx.strokeStyle = PALETTE.hairBrown;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  for (let hx = -120; hx <= 120; hx += 48) {
    ctx.beginPath();
    ctx.moveTo(hx, 45);
    ctx.lineTo(hx, -95);
    ctx.stroke();
  }
  ctx.restore();

  drawPillBadge(ctx, 'TRAPS WARM AIR LAYER! ♨️', 305, topY + cardH - 60, 0, '#FFFFFF', PALETTE.navyDark, 21);

  // VS Badge in Gap
  drawPillBadge(ctx, 'VS', WIDTH / 2, topY + cardH / 2, 56, '#FFC93C', PALETTE.navyDark, 22, 12);

  // Right Container: Modern Human Skin
  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, 'MODERN HUMANS 🧑', 775, topY + 60, 0, '#E0F2FE', '#0369A1', 23);

  // Sparse Tiny Hairs + Puckered Skin Bumps
  ctx.save();
  ctx.translate(775, topY + 360);
  // Skin base with bumps
  ctx.beginPath();
  ctx.moveTo(-160, 110);
  ctx.lineTo(-160, 40);
  for (const bx of [-75, 0, 75]) {
    ctx.lineTo(bx - 30, 40);
    ctx.quadraticCurveTo(bx, 12, bx + 30, 40);
  }
  ctx.lineTo(160, 40);
  ctx.lineTo(160, 110);
  ctx.closePath();
  ctx.fillStyle = PALETTE.skinMid;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Thin sparse hairs
  ctx.strokeStyle = PALETTE.hairBrown;
  ctx.lineWidth = 5;
  for (const bx of [-75, 0, 75]) {
    ctx.beginPath();
    ctx.moveTo(bx, 26);
    ctx.lineTo(bx, -30);
    ctx.stroke();
  }
  ctx.restore();

  drawPillBadge(ctx, 'ONLY TINY BUMPS LEFT! 😅', 775, topY + cardH - 60, 0, '#FFFFFF', PALETTE.navyDark, 21);

  drawPillBadge(ctx, 'SAME WIRING, DIFFERENT COAT!', WIDTH / 2, 1140, 0, '#E0F2FE', '#0369A1', 25);
}

// SCENE 6: Predator Intimidation (Puffing Up Big & Fierce)
function renderScene6(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  drawPillBadge(ctx, 'BONUS TRICK: SCARING PREDATORS! 🦁', WIDTH / 2, 325, 0, '#FEE2E2', '#B91C1C', 27);

  const cx = WIDTH / 2;
  const cy = 690;

  // Puff-up Scale Animation
  const puff = 1.0 + Math.abs(Math.sin(t * 2.5)) * 0.25;

  // Expansion Rings around Puffed Cat/Animal
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 210 * puff, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 16]);
  ctx.stroke();
  ctx.restore();

  // Puffed-Up Spiky Furry Cat/Wolf Body with Ears
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(puff, puff);

  // Pointed Furry Ears at Top
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-105, -80);
  ctx.lineTo(-125, -175);
  ctx.lineTo(-40, -125);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(105, -80);
  ctx.lineTo(125, -175);
  ctx.lineTo(40, -125);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spiky puffed fur silhouette
  ctx.beginPath();
  const spikes = 16;
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? 155 : 120;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#F59E0B';
  ctx.fill();
  ctx.stroke();

  // Animal Eyes (Rule 1: strictly isolated beginPath per eye!)
  ctx.beginPath();
  ctx.arc(-45, -10, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(45, -10, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();

  // Pupils
  ctx.beginPath();
  ctx.arc(-45, -10, 9, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.navyDark;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(45, -10, 9, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.navyDark;
  ctx.fill();

  // Fierce V eyebrows cleanly above eyes (isolated paths - Rule 1)
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-72, -52);
  ctx.lineTo(-22, -38);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(72, -52);
  ctx.lineTo(22, -38);
  ctx.stroke();

  // Cute Nose + Jagged Roar Mouth
  ctx.beginPath();
  ctx.moveTo(-12, 16);
  ctx.lineTo(12, 16);
  ctx.lineTo(0, 28);
  ctx.closePath();
  ctx.fillStyle = PALETTE.navyDark;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-36, 52);
  ctx.lineTo(-18, 36);
  ctx.lineTo(0, 52);
  ctx.lineTo(18, 36);
  ctx.lineTo(36, 52);
  ctx.stroke();

  ctx.restore();

  drawPillBadge(ctx, 'PUFFED FUR = LOOKS 2X BIGGER! 💥', cx, 1020, 0, '#FFFFFF', PALETTE.navyDark, 25);
  drawPillBadge(ctx, 'INSTANT DEFENSE ILLUSION 🛡️', cx, 1120, 0, '#FEF3C7', '#92400E', 25);
}

// SCENE 7: Try This Tip (Emotional Song & Musical Dopamine Chills)
function renderScene7(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  drawPillBadge(ctx, 'TRY THIS TONIGHT! 💡', WIDTH / 2, 325, 0, '#FEF3C7', '#92400E', 28);

  // Sam wearing Headphones enjoying musical goosebumps
  drawSam(ctx, WIDTH / 2, 560, 0.90, {
    eyeState: 'happy',
    headphones: true,
    headBob: Math.sin(t * 4) * 8
  });

  // Floating Music Notes & Dopamine Sparkles around Sam
  const notes = [
    { x: 240, y: 460, char: '🎵' },
    { x: 840, y: 450, char: '🎶' },
    { x: 210, y: 660, char: '✨' },
    { x: 870, y: 650, char: '⚡' }
  ];
  ctx.save();
  ctx.font = '64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const floatY = Math.sin(t * 3 + i) * 14;
    ctx.fillText(n.char, n.x, n.y + floatY);
  }
  ctx.restore();

  drawPillBadge(ctx, 'FAVORITE SONG + DARK ROOM 🎧', WIDTH / 2, 990, 0, '#E0F2FE', '#0369A1', 25);
  drawPillBadge(ctx, 'DOPAMINE TRIGGERS INSTANT CHILLS! 🎶', WIDTH / 2, 1110, 0, '#FFFFFF', PALETTE.navyDark, 25);
}

// SCENE 8: Outro & Loop Hook (Rule 26: Subscribe cleanly anchored at bottom)
function renderScene8(ctx, t, progress) {
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Recap Badge at Top
  drawPillBadge(ctx, 'GOOSEBUMPS = ANCIENT FUR REFLEX! 🐺', WIDTH / 2, 265, 0, '#FEF3C7', '#92400E', 27);

  // Sam Mascot in Upper Center (Y=490, scale 0.80, completely clear of buttons below)
  drawSam(ctx, WIDTH / 2, 490, 0.80, {
    eyeState: 'happy',
    headBob: Math.sin(t * 3) * 5,
    waving: true
  });

  // Floating Wolf / Chills Accents beside Sam
  drawWolfSilhouette(ctx, 185, 480, 0.55, 0.45);
  drawPillBadge(ctx, '❄️ BRRR!', 870, 460, 110, '#E0F2FE', '#0369A1', 24, 16);

  // Next Video Teaser Card (below Sam with ample breathing room)
  drawPillBadge(ctx, 'NEXT: HOW SOAP BULLIES GERMS! 🧼', WIDTH / 2, 880, 0, '#E0F2FE', '#0369A1', 25);

  // Subscribe Pill Badge (Cleanly anchored at bottom of all content - Rule 26)
  const pulse = 1.0 + Math.sin(t * 4) * 0.035;
  ctx.save();
  ctx.translate(WIDTH / 2, 1030);
  ctx.scale(pulse, pulse);
  drawPillBadge(ctx, 'SUBSCRIBE FOR DAILY WHYS! 🔔', 0, 0, 0, '#EF4444', '#FFFFFF', 30);
  ctx.restore();
}

// Master Render Frame
function renderFrame(t) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = PALETTE.bgLight;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Determine Active Scene from timings
  let currentSceneId = 1;
  let sceneProgress = 0.0;

  for (let i = 0; i < sceneTimings.length; i++) {
    const sc = sceneTimings[i];
    const scEnd = sc.start + sc.duration;
    if (t >= sc.start && t < scEnd) {
      currentSceneId = sc.scene_id;
      sceneProgress = (t - sc.start) / sc.duration;
      break;
    }
  }

  switch (currentSceneId) {
    case 1: renderScene1(ctx, t, sceneProgress); break;
    case 2: renderScene2(ctx, t, sceneProgress); break;
    case 3: renderScene3(ctx, t, sceneProgress); break;
    case 4: renderScene4(ctx, t, sceneProgress); break;
    case 5: renderScene5(ctx, t, sceneProgress); break;
    case 6: renderScene6(ctx, t, sceneProgress); break;
    case 7: renderScene7(ctx, t, sceneProgress); break;
    case 8: renderScene8(ctx, t, sceneProgress); break;
    default: renderScene1(ctx, t, 0); break;
  }

  drawCaptions(ctx, t);
  return canvas;
}

module.exports = {
  WIDTH,
  HEIGHT,
  renderFrame,
  PALETTE
};
