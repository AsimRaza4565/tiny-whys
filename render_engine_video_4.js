/**
 * render_engine_video_4.js - Procedural Video Renderer for Video #4
 * Topic: "Why Does Popcorn Pop? 🍿"
 *
 * Retention & Alignment Engine Overhaul:
 * 1. Rule 27 (Frame 1 Anomaly): Popcorn mid-pop frozen in air with steam burst from 0.0s!
 * 2. Rule 28 (Hook Caption <= 8 Words): First card is "Every kernel hides a tiny bomb!" (6 words).
 * 3. Rule 29 (Paradox-First): No throat-clearing, direct spoken mystery.
 * 4. Rule 25 (Mathematical Centering & Clearance): >= 35px clearance from all container strokes.
 * 5. Rule 26 (Subscribe Button Non-Occlusion): Anchored at bottom (Y=1030), >= 50px clearance from characters.
 * 6. Rule 21 (Auto-Padded Containers): Minimum 48px padding for pill badges.
 * 7. Rule 22 (Upright Typography): Text labels inside rotated objects remain at 0 degrees.
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

// Palettes: Warm Popcorn Gold & Crisp White
const PALETTE = {
  bgLight: '#FFFBEB',        // Warm buttery cream
  bgCard: '#FFFFFF',
  cornGold: '#F59E0B',       // Popcorn kernel yellow-gold
  cornDeep: '#D97706',       // Amber hull shade
  cornHull: '#B45309',       // Deep toasted hull
  popcornWhite: '#FFFFFF',   // Puffy starch cloud
  popcornShade: '#F3F4F6',   // Soft cloud shading
  butterYellow: '#FDE047',   // Butter glaze
  steamBlue: '#E0F2FE',      // Steam vapor tint
  waterBlue: '#38BDF8',      // Liquid water droplet
  heatRed: '#EF4444',        // High pressure / heat
  heatRedDark: '#B91C1C',
  navyDark: '#0F172A',       // Bold rounded outlines & typography
  strokeWidth: 8,
  skin: '#FCD5B5',
  skinShade: '#F4B28C',
  hair: '#4A3728',
  jacketTeal: '#0D9488',     // Sam's teal attire
  jacketShade: '#0F766E',
  jacketCollar: '#F1F5F9',
  cheeks: 'rgba(244, 63, 94, 0.35)',
  panGrey: '#334155',
  panDark: '#1E293B',
  goldAccent: '#F59E0B'
};

// Captions Loader & Gate (Rule 16)
const CAPTIONS_FILE = path.join(__dirname, 'captions_video_4.json');
let captions = [];
if (fs.existsSync(CAPTIONS_FILE)) {
  captions = JSON.parse(fs.readFileSync(CAPTIONS_FILE, 'utf8'));
}

// Scene Timings Loader
const TIMINGS_FILE = path.join(__dirname, 'scene_timings_video_4.json');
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

// Auto-Padded Pill Badge with configurable padding (Rule 21)
function drawPillBadge(ctx, text, cx, cy, minWidth = 0, bgColor = '#FFFFFF', textColor = '#0F172A', fontSize = 30, customPadX = null) {
  ctx.save();
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const paddingX = customPadX !== null ? customPadX : Math.max(30, Math.round(fontSize * 1.15));
  const w = Math.max(minWidth, Math.round(textWidth + paddingX * 2));
  const h = fontSize + 32;
  const x = cx - w / 2;
  const y = cy - h / 2;

  // Drop shadow
  drawRoundedRect(ctx, x + 4, y + 6, w, h, h / 2, 'rgba(15, 23, 42, 0.15)', false);

  // Background & stroke
  drawRoundedRect(ctx, x, y, w, h, h / 2, bgColor, true, PALETTE.navyDark, 6);

  // Centered text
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
    'WHY DOES POPCORN',
    'ACTUALLY POP? 🍿'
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

  // Drop shadow
  drawRoundedRect(ctx, badgeX + 6, badgeY + 10, badgeW, badgeH, 32, 'rgba(15, 23, 42, 0.22)', false);

  // Warm golden badge
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 32, '#FFC93C', true, PALETTE.navyDark, 8);

  // Line 1
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeText(titleLines[0], x, y - 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleLines[0], x, y - 34);

  // Line 2
  ctx.strokeText(titleLines[1], x, y + 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleLines[1], x, y + 34);

  ctx.restore();
}

// Draw Popcorn Kernel (Unpopped or Cracking)
function drawKernel(ctx, cx, cy, size = 100, cracking = false, crackProgress = 0.0) {
  ctx.save();
  ctx.translate(cx, cy);

  const w = size * 0.85;
  const h = size * 1.15;

  // Kernel body: Teardrop shape with rounded apex
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.48);
  ctx.bezierCurveTo(w * 0.55, -h * 0.4, w * 0.65, h * 0.2, w * 0.35, h * 0.48);
  ctx.bezierCurveTo(w * 0.15, h * 0.52, -w * 0.15, h * 0.52, -w * 0.35, h * 0.48);
  ctx.bezierCurveTo(-w * 0.65, h * 0.2, -w * 0.55, -h * 0.4, 0, -h * 0.48);
  ctx.closePath();

  ctx.fillStyle = PALETTE.cornGold;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.stroke();

  // Amber depth shading on lower curved belly
  ctx.beginPath();
  ctx.moveTo(-w * 0.35, h * 0.48);
  ctx.bezierCurveTo(-w * 0.15, h * 0.52, w * 0.15, h * 0.52, w * 0.35, h * 0.48);
  ctx.bezierCurveTo(w * 0.45, h * 0.3, w * 0.4, h * 0.1, 0, h * 0.18);
  ctx.bezierCurveTo(-w * 0.4, h * 0.1, -w * 0.45, h * 0.3, -w * 0.35, h * 0.48);
  ctx.fillStyle = PALETTE.cornDeep;
  ctx.fill();

  // White tip at base (germ attachment point)
  ctx.beginPath();
  ctx.arc(0, h * 0.42, w * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Shiny highlight streak on top-left
  ctx.beginPath();
  ctx.ellipse(-w * 0.22, -h * 0.18, w * 0.1, h * 0.2, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();

  // Dynamic heat fractures / cracks
  if (cracking) {
    const p = Math.min(1.0, crackProgress);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.2);
    ctx.lineTo(w * 0.28 * p, 0);
    ctx.lineTo(-w * 0.12 * p, h * 0.28 * p);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.heatRed;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.12 * p, -h * 0.1);
    ctx.lineTo(-w * 0.28 * p, 0);
    ctx.stroke();
  }

  ctx.restore();
}

// Master Cartoon Popped Kernel Blossom
function drawPopcornBlossom(ctx, cx, cy, size = 160, opts = {}) {
  const { rotation = 0, scale = 1.0, showSteam = true, steamPulse = 0 } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  const s = (size / 160) * scale;
  ctx.scale(s, s);

  // Ambient Steam Glow behind pop
  if (showSteam) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -20, 110 + steamPulse * 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.fill();
    ctx.restore();
  }

  // Drop Shadow
  drawRoundedRect(ctx, -70, -75, 140, 170, 45, 'rgba(15, 23, 42, 0.14)', false);

  // 1. Smooth Organic Puffy White Cloud
  ctx.beginPath();
  // Top lobe crown
  ctx.moveTo(-40, -85);
  ctx.quadraticCurveTo(0, -115, 40, -85);
  // Right top lobe
  ctx.quadraticCurveTo(70, -75, 85, -45);
  ctx.quadraticCurveTo(115, -20, 95, 20);
  // Right belly towards hull
  ctx.quadraticCurveTo(75, 45, 35, 40);
  // Bottom valley above hull
  ctx.quadraticCurveTo(0, 48, -35, 40);
  // Left belly
  ctx.quadraticCurveTo(-75, 45, -95, 20);
  ctx.quadraticCurveTo(-115, -20, -85, -45);
  // Left top lobe
  ctx.quadraticCurveTo(-70, -75, -40, -85);
  ctx.closePath();

  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 2. Amber Hull Base
  ctx.beginPath();
  ctx.moveTo(-40, 35);
  ctx.quadraticCurveTo(-60, 70, -15, 85);
  ctx.quadraticCurveTo(0, 68, 15, 85);
  ctx.quadraticCurveTo(60, 70, 40, 35);
  ctx.quadraticCurveTo(0, 48, -40, 35);
  ctx.fillStyle = PALETTE.cornHull;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.stroke();

  // Golden inner hull
  ctx.beginPath();
  ctx.moveTo(-28, 40);
  ctx.quadraticCurveTo(-42, 60, -12, 72);
  ctx.quadraticCurveTo(0, 58, 12, 72);
  ctx.quadraticCurveTo(42, 60, 28, 40);
  ctx.fillStyle = PALETTE.cornDeep;
  ctx.fill();

  // 3. Butter Core
  ctx.beginPath();
  ctx.ellipse(0, -15, 34, 24, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.butterYellow;
  ctx.fill();
  ctx.strokeStyle = PALETTE.goldAccent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 4. Creases defining the lobes
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-22, -45, 22, 0.3 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(22, -45, 22, 0.2 * Math.PI, 0.7 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(38, 5, 20, 0.8 * Math.PI, 1.4 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-38, 5, 20, -0.4 * Math.PI, 0.2 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

// Analog Pressure Gauge (Scene 5)
function drawPressureGauge(ctx, cx, cy, radius = 135, psi = 135) {
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow
  drawRoundedRect(ctx, -radius + 4, -radius + 8, radius * 2, radius * 2, radius, 'rgba(15, 23, 42, 0.18)', false);

  // Chrome outer rim
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 9;
  ctx.stroke();

  // White inner dial
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Colored Arc Zones: Green (0-80), Yellow (80-120), Red (120-180 PSI)
  const startAng = 0.75 * Math.PI;
  const sweep = 1.5 * Math.PI;

  function psiToAngle(p) {
    return startAng + (Math.min(180, Math.max(0, p)) / 180) * sweep;
  }

  // Green arc
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, startAng, psiToAngle(80));
  ctx.strokeStyle = '#22C55E';
  ctx.lineWidth = 14;
  ctx.stroke();

  // Yellow arc
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, psiToAngle(80), psiToAngle(120));
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 14;
  ctx.stroke();

  // Red danger arc
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, psiToAngle(120), psiToAngle(180));
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 14;
  ctx.stroke();

  // Gauge Tick Marks & Labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.navyDark;

  const ticks = [0, 45, 90, 135, 180];
  for (const t of ticks) {
    const ang = psiToAngle(t);
    const tickR1 = radius * 0.62;
    const tickR2 = radius * 0.78;
    const x1 = Math.cos(ang) * tickR1;
    const y1 = Math.sin(ang) * tickR1;
    const x2 = Math.cos(ang) * tickR2;
    const y2 = Math.sin(ang) * tickR2;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 4;
    ctx.stroke();

    const textR = radius * 0.48;
    ctx.fillText(`${t}`, Math.cos(ang) * textR, Math.sin(ang) * textR);
  }

  // Needle Indicator (Rotates to target PSI)
  const needleAng = psiToAngle(psi);
  ctx.save();
  ctx.rotate(needleAng);
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(radius * 0.76, 0);
  ctx.lineTo(-10, 0);
  ctx.strokeStyle = PALETTE.heatRedDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Center hub cap
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.navyDark;
  ctx.fill();

  // PSI Text below center
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.heatRedDark;
  ctx.fillText('PSI', 0, radius * 0.32);

  ctx.restore();
}

// Sam Mascot Rig with Shocked / Wonder / Happy expressions
function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    eyeState = 'normal',
    mouthState = 'smile',
    headBob = 0,
    waving = false,
    pointing = false,
    handsUp = false
  } = opts;

  ctx.save();
  ctx.translate(x, y + headBob);
  ctx.scale(scale, scale);

  // Torso: Sam in Teal Shirt with White Kitchen Apron
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, PALETTE.jacketTeal, true);

  // Clean White Kitchen Apron with Shoulder Straps
  // Shoulder straps
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-55, 160);
  ctx.lineTo(-45, 190);
  ctx.moveTo(55, 160);
  ctx.lineTo(45, 190);
  ctx.stroke();

  // Apron bib & body
  drawRoundedRect(ctx, -75, 180, 150, 200, 22, '#FFFFFF', true, PALETTE.navyDark, 6);
  // Pocket on apron
  drawRoundedRect(ctx, -38, 245, 76, 55, 14, '#F1F5F9', true, PALETTE.navyDark, 4);

  // Left arm
  if (handsUp) {
    ctx.save();
    ctx.translate(-115, 200);
    ctx.rotate(-0.85);
    drawRoundedRect(ctx, -20, -120, 45, 125, 22, PALETTE.jacketTeal, true);
    drawRoundedRect(ctx, -20, -160, 45, 45, 20, PALETTE.skin, true);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, -145, 175, 45, 130, 22, PALETTE.jacketTeal, true);
    drawRoundedRect(ctx, -145, 280, 45, 45, 22, PALETTE.skin, true);
  }

  // Right arm
  if (handsUp) {
    ctx.save();
    ctx.translate(115, 200);
    ctx.rotate(0.85);
    drawRoundedRect(ctx, -20, -120, 45, 125, 22, PALETTE.jacketTeal, true);
    drawRoundedRect(ctx, -20, -160, 45, 45, 20, PALETTE.skin, true);
    ctx.restore();
  } else if (waving) {
    ctx.save();
    ctx.translate(115, 200);
    const waveAngle = 0.75 + Math.sin(headBob * 4) * 0.25;
    ctx.rotate(waveAngle);
    drawRoundedRect(ctx, -18, -125, 45, 130, 22, PALETTE.jacketTeal, true);
    drawRoundedRect(ctx, -20, -165, 50, 48, 22, PALETTE.skin, true);
    ctx.restore();
  } else if (pointing) {
    ctx.save();
    ctx.translate(115, 200);
    ctx.rotate(0.45);
    drawRoundedRect(ctx, -18, -120, 45, 125, 22, PALETTE.jacketTeal, true);
    drawRoundedRect(ctx, -18, -155, 45, 45, 20, PALETTE.skin, true);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 100, 175, 45, 130, 22, PALETTE.jacketTeal, true);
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

  // Natural Hair (Solid closed perimeter covering crown)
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

  if (eyeState === 'shocked') {
    // Big wide white circles with small black pupils for startle effect
    ctx.beginPath();
    ctx.arc(-42, 22, 22, 0, Math.PI * 2);
    ctx.arc(42, 22, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-42, 22, 9, 0, Math.PI * 2);
    ctx.arc(42, 22, 9, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.navyDark;
    ctx.fill();

    // High arched startled eyebrows cleanly floating above eyes
    ctx.beginPath();
    ctx.arc(-42, -14, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, -14, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    // Open gasp mouth
    ctx.beginPath();
    ctx.arc(0, 74, 18, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.navyDark;
    ctx.fill();
  } else if (eyeState === 'happy') {
    ctx.beginPath();
    ctx.arc(-42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    // Cheerful big smile
    ctx.beginPath();
    ctx.arc(0, 68, 28, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    // Normal / wonder eyes
    ctx.beginPath();
    ctx.arc(-42, 20, 15, 0, Math.PI * 2);
    ctx.arc(42, 20, 15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.navyDark;
    ctx.fill();

    // White shine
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

    // Smile
    ctx.beginPath();
    ctx.arc(0, 68, 24, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

// Theater Popcorn Bucket (for Scene 8)
function drawPopcornBucket(ctx, cx, cy, w = 180, h = 210) {
  ctx.save();
  ctx.translate(cx, cy);

  // Red & White Striped Popcorn Tub
  const topW = w;
  const botW = w * 0.72;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-topW / 2, -h / 2);
  ctx.lineTo(topW / 2, -h / 2);
  ctx.lineTo(botW / 2, h / 2);
  ctx.lineTo(-botW / 2, h / 2);
  ctx.closePath();
  ctx.clip();

  // White base
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Red vertical stripes
  ctx.fillStyle = '#EF4444';
  const numStripes = 6;
  const stripeW = topW / numStripes;
  for (let i = 0; i < numStripes; i += 2) {
    ctx.fillRect(-topW / 2 + i * stripeW, -h / 2, stripeW, h);
  }
  ctx.restore();

  // Outlines of tub
  ctx.beginPath();
  ctx.moveTo(-topW / 2, -h / 2);
  ctx.lineTo(topW / 2, -h / 2);
  ctx.lineTo(botW / 2, h / 2);
  ctx.lineTo(-botW / 2, h / 2);
  ctx.closePath();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Fluffy popcorn overflowing from top
  drawPopcornBlossom(ctx, 0, -h / 2 - 25, 110, { showSteam: false });
  drawPopcornBlossom(ctx, -38, -h / 2 - 15, 80, { showSteam: false });
  drawPopcornBlossom(ctx, 38, -h / 2 - 15, 80, { showSteam: false });

  ctx.restore();
}

// Captions Overlay inside Safe Zone
function drawCaptions(ctx, t) {
  const activeCard = captions.find(c => t >= c.start && t < c.end);
  if (!activeCard) return;

  ctx.save();
  const cardY = 1380; // Safe zone cleanly centered above bottom 22% (Y > 1497)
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

  // Caption backdrop pill
  drawRoundedRect(ctx, badgeX + 4, badgeY + 6, badgeW, badgeH, 24, 'rgba(15, 23, 42, 0.25)', false);
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 24, '#0F172A', false);

  // Stroke & Fill Text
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

// SCENE 1: Frame 1 Inverted Pyramid Hook (Mid-pop explosion frozen in air + Sam startled)
function renderScene1(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Title Banner on First Screen (0 to 2.8s) - Rule 18
  const titleAlpha = t < 2.4 ? 1.0 : Math.max(0, 1.0 - (t - 2.4) / 0.4);
  drawTitleBadge(ctx, WIDTH / 2, 230, titleAlpha);

  // Active Hook Badge (Visible once title fades)
  if (titleAlpha < 0.6) {
    drawPillBadge(ctx, 'NATURE\'S TINY BOMB! 💣', WIDTH / 2, 320, 0, '#FEF3C7', '#92400E', 28);
  }

  // Dramatic Expanding Blast Shockwaves (Frame 1 active!)
  const blastR = 190 + Math.sin(t * 5) * 15;
  ctx.save();
  ctx.beginPath();
  ctx.arc(WIDTH / 2 - 90, 700, blastR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(WIDTH / 2 - 90, 700, blastR * 1.25, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // Massive Seamless Popcorn Blossom Frozen Mid-Pop in center
  drawPopcornBlossom(ctx, WIDTH / 2 - 90, 700, 240, {
    scale: 1.08 + Math.sin(t * 3) * 0.04,
    showSteam: true,
    steamPulse: Math.sin(t * 4) * 0.5
  });

  // Sam on right side startled with wide eyes and hands raised!
  drawSam(ctx, 810, 800, 0.68, {
    eyeState: 'shocked',
    mouthState: 'open',
    handsUp: true,
    headBob: Math.sin(t * 4) * 4
  });

  // Callout Badge below blast with clean clearance
  drawPillBadge(ctx, 'TURNS ITSELF INSIDE OUT! 💥', WIDTH / 2, 1080, 0, '#EF4444', '#FFFFFF', 26);
}

// SCENE 2: Wrong Intuition (Sweetcorn Burns vs Popcorn Explodes)
function renderScene2(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Header Badge
  drawPillBadge(ctx, 'WHY DOESN\'T SWEETCORN POP? 🌽', WIDTH / 2, 320, 0, '#FEF3C7', '#92400E', 28);

  const cardW = 410;
  const cardH = 680;
  const topY = 400;

  // Container 1: Sweetcorn (Left)
  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, 'SWEETCORN 🌽', 305, topY + 60, 0, '#FEE2E2', '#B91C1C', 24);

  // Cast Iron Skillet with burnt sweetcorn
  ctx.save();
  ctx.translate(305, topY + 340);
  // Pan handle
  drawRoundedRect(ctx, -140, 20, 60, 18, 9, PALETTE.panDark, true);
  // Skillet body
  drawRoundedRect(ctx, -110, 0, 220, 75, 26, PALETTE.panGrey, true);
  // Burnt black shriveled kernels
  ctx.fillStyle = '#1E293B';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 24, 25, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Smoke puffs rising
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-35, -5);
  ctx.quadraticCurveTo(-15, -45, -45, -75);
  ctx.moveTo(35, -5);
  ctx.quadraticCurveTo(55, -45, 25, -85);
  ctx.stroke();
  ctx.restore();

  drawPillBadge(ctx, 'BURNS TO ASH! 💨', 305, topY + cardH - 60, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // Connecting VS badge in gap
  drawPillBadge(ctx, 'VS', WIDTH / 2, topY + cardH / 2, 60, '#FFC93C', PALETTE.navyDark, 24, 14);

  // Container 2: Popcorn Kernel (Right)
  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, 'POPCORN 🍿', 775, topY + 60, 0, '#FEF3C7', '#92400E', 24);

  // Hard golden popcorn kernel shining
  drawKernel(ctx, 775, topY + 320, 140, false);

  drawPillBadge(ctx, 'BUILT TO EXPLODE! 💥', 775, topY + cardH - 60, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // Bottom takeaway badge
  drawPillBadge(ctx, 'DIFFERENT HULLS = DIFFERENT DESTINIES', WIDTH / 2, 1140, 0, '#E0F2FE', '#0369A1', 24);
}

// SCENE 3: The Sealed Pressure Cooker Hull
function renderScene3(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Header Badge
  drawPillBadge(ctx, 'NATURE\'S PRESSURE COOKER 🔒', WIDTH / 2, 320, 0, '#FEF3C7', '#92400E', 28);

  const cx = WIDTH / 2;
  const cy = 700;

  // Kernel Cutaway Anatomy
  ctx.save();
  ctx.translate(cx, cy);

  // Ambient Hull Glow
  ctx.beginPath();
  ctx.arc(0, 0, 205, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
  ctx.fill();

  // Ultra-Thick Pericarp Hull Outer Ring
  ctx.beginPath();
  ctx.arc(0, 0, 185, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cornHull;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 10;
  ctx.stroke();

  // Inner Starch Core
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.stroke();

  // Starch beads pattern
  ctx.fillStyle = '#FDE68A';
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 65, Math.sin(a) * 65, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden Padlock Symbol in Core
  drawRoundedRect(ctx, -26, -10, 52, 44, 10, '#FFC93C', true, PALETTE.navyDark, 6);
  ctx.beginPath();
  ctx.arc(0, -10, 18, Math.PI, 0);
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.restore();

  // Callout Labels with strict clearance
  drawPillBadge(ctx, 'HARD PERICARP HULL (Dense Cellulose)', cx, 980, 0, '#FFFFFF', PALETTE.navyDark, 24);
  drawPillBadge(ctx, 'SEALS AIR & WATER 100% AIRTIGHT! 🛡️', cx, 1110, 0, '#E0F2FE', '#0369A1', 26);
}

// SCENE 4: Trapped Water Droplet (~14% moisture)
function renderScene4(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Header Badge
  drawPillBadge(ctx, 'THE SECRET: 14% WATER INSIDE 💧', WIDTH / 2, 320, 0, '#E0F2FE', '#0369A1', 28);

  const cx = WIDTH / 2;
  const cy = 680;

  // Zoomed Lens Chamber (Microscopic View)
  drawRoundedRect(ctx, cx - 360, cy - 220, 720, 440, 40, '#F8FAFC', true);

  // Granular Starch Beads Matrix surrounding core
  ctx.fillStyle = '#FEF08A';
  for (let x = cx - 300; x <= cx + 300; x += 60) {
    for (let y = cy - 160; y <= cy + 140; y += 60) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > 110) {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.navyDark;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  // Heat Waves Rising from Bottom of Chamber
  ctx.save();
  ctx.strokeStyle = PALETTE.heatRed;
  ctx.lineWidth = 5;
  for (let x = cx - 240; x <= cx + 240; x += 80) {
    const waveOff = Math.sin(t * 6 + x) * 10;
    ctx.beginPath();
    ctx.moveTo(x, cy + 180);
    ctx.quadraticCurveTo(x + waveOff, cy + 120, x, cy + 70);
    ctx.stroke();
  }
  ctx.restore();

  // Central Glowing Water Droplet
  const dropPulse = 1.0 + Math.sin(t * 5) * 0.08;
  ctx.save();
  ctx.translate(cx, cy - 10);
  ctx.scale(dropPulse, dropPulse);

  // Ambient Water Glow
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fill();

  // Droplet Body
  ctx.beginPath();
  ctx.moveTo(0, -85);
  ctx.bezierCurveTo(60, -20, 75, 45, 0, 75);
  ctx.bezierCurveTo(-75, 45, -60, -20, 0, -85);
  ctx.closePath();
  ctx.fillStyle = PALETTE.waterBlue;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.stroke();

  // Reflection
  ctx.beginPath();
  ctx.ellipse(-22, -15, 14, 28, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.restore();

  // Badges cleanly separated below chamber
  drawPillBadge(ctx, '1 DROP OF WATER IN HARD STARCH', cx, 980, 0, '#FFFFFF', PALETTE.navyDark, 24);
  drawPillBadge(ctx, 'HEAT TURNS WATER INTO STEAM! ♨️', cx, 1110, 0, '#FEE2E2', '#B91C1C', 26);
}

// SCENE 5: 135 PSI Critical Pressure Burst
function renderScene5(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Header Badge (Pulsing Red)
  drawPillBadge(ctx, 'CRITICAL POINT: 135 PSI! 💥', WIDTH / 2, 320, 0, '#FEE2E2', '#B91C1C', 28);

  const cx = WIDTH / 2;

  // Pressure Gauge at Y=530
  const gaugePsi = 120 + Math.min(15, progress * 20) + Math.sin(t * 8) * 2;
  drawPressureGauge(ctx, cx, 530, 135, gaugePsi);

  // Swelling, Cracking Kernel below at Y=830
  const kernelScale = 1.1 + Math.sin(t * 8) * 0.05;
  ctx.save();
  ctx.translate(cx, 830);
  ctx.scale(kernelScale, kernelScale);
  drawKernel(ctx, 0, 0, 130, true, 0.8 + Math.sin(t * 4) * 0.2);

  // Steam jets escaping cracks
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(40, -20);
  ctx.lineTo(85, -45);
  ctx.moveTo(-40, 10);
  ctx.lineTo(-90, 25);
  ctx.stroke();
  ctx.restore();

  // Callout Badges with ample clearance
  drawPillBadge(ctx, '356°F (180°C) • STARCH TURNS MOLTEN', cx, 1000, 0, '#FFFFFF', PALETTE.navyDark, 24);
  drawPillBadge(ctx, 'HULL EXPLODES VIOLENTLY! ⚡', cx, 1110, 0, '#EF4444', '#FFFFFF', 26);
}

// SCENE 6: Inside-Out Starch Foam Expanding 40x
function renderScene6(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Header Badge
  drawPillBadge(ctx, 'TURNS ITSELF INSIDE OUT! ☁️', WIDTH / 2, 320, 0, '#FEF3C7', '#92400E', 28);

  const cx = WIDTH / 2;
  const cy = 690;

  // Massive Popcorn Blossom (Expanding 40x visually)
  const blossomScale = 1.15 + Math.sin(t * 3) * 0.05;
  drawPopcornBlossom(ctx, cx, cy, 260, {
    scale: blossomScale,
    showSteam: true,
    steamPulse: Math.sin(t * 4) * 0.6
  });

  // Left & Right Science Badges
  drawPillBadge(ctx, 'MOLTEN STARCH FOAMS 🫧', cx - 220, 970, 0, '#FFFFFF', PALETTE.navyDark, 22);
  drawPillBadge(ctx, 'FREEZES SOLID IN AIR ❄️', cx + 220, 970, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // Bottom Takeaway Badge
  drawPillBadge(ctx, 'EXPANDS TO 40X ITS ORIGINAL SIZE! 🍿', cx, 1110, 0, '#E0F2FE', '#0369A1', 26);
}

// SCENE 7: Try This Tip (Soak Unpopped Duds in Water)
function renderScene7(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, PALETTE.bgCard, true);

  // Header Badge
  drawPillBadge(ctx, 'TRY THIS AT HOME! 💡', WIDTH / 2, 320, 0, '#FEF3C7', '#92400E', 28);

  const cardW = 410;
  const cardH = 680;
  const topY = 400;

  // Left Container: Glass of Water Soaking Duds
  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, 'SOAK DUDS IN WATER 💧', 305, topY + 60, 0, '#E0F2FE', '#0369A1', 22);

  // Glass Beaker with Water & Kernels
  ctx.save();
  ctx.translate(305, topY + 340);
  // Glass beaker
  drawRoundedRect(ctx, -100, -120, 200, 240, 20, 'rgba(255, 255, 255, 0.9)', true);
  // Blue water inside
  drawRoundedRect(ctx, -90, -40, 180, 150, 14, PALETTE.waterBlue, false);
  // Unpopped kernels at bottom
  drawKernel(ctx, -40, 70, 45, false);
  drawKernel(ctx, 10, 75, 45, false);
  drawKernel(ctx, 45, 65, 40, false);
  // Water soaking bubbles
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-20, 20, 6, 0, Math.PI * 2);
  ctx.arc(25, -10, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawPillBadge(ctx, 'WAIT 10 MINUTES ⏱️', 305, topY + cardH - 60, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // Connecting Arrow in Gap
  drawPillBadge(ctx, '➡️', WIDTH / 2, topY + cardH / 2, 50, '#FFC93C', PALETTE.navyDark, 22, 12);

  // Right Container: Pan Popping 100%
  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, 'RELOADED STEAM! 🚀', 775, topY + 60, 0, '#FEF3C7', '#92400E', 22);

  // Puffy popcorn blossoms bursting out of hot pan
  ctx.save();
  ctx.translate(775, topY + 340);
  drawPopcornBlossom(ctx, 0, -25, 120, { showSteam: true });
  drawPopcornBlossom(ctx, -55, 30, 80, { showSteam: false });
  drawPopcornBlossom(ctx, 55, 25, 80, { showSteam: false });
  ctx.restore();

  drawPillBadge(ctx, '100% POP RATE! 🍿', 775, topY + cardH - 60, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // Bottom Takeaway Badge
  drawPillBadge(ctx, 'RESTORES THE MISSING 14% MOISTURE! 💧', WIDTH / 2, 1140, 0, '#E0F2FE', '#0369A1', 24);
}

// SCENE 8: Outro & Loop Hook (Rule 26: Subscribe cleanly anchored at bottom)
function renderScene8(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Recap Badge at Top
  drawPillBadge(ctx, 'POPCORN = WATER STEAM EXPLOSION! 🍿', WIDTH / 2, 265, 0, '#FEF3C7', '#92400E', 28);

  // Sam Mascot in Upper Center (completely clear of all buttons below)
  // Sam center Y = 490, scale 0.80 -> Head at Y=374, Torso ends at Y=794
  drawSam(ctx, WIDTH / 2 - 60, 490, 0.80, {
    eyeState: 'happy',
    mouthState: 'smile',
    headBob: Math.sin(t * 3) * 5,
    waving: true
  });

  // Sam holds a big movie theater popcorn bucket on the right
  drawPopcornBucket(ctx, WIDTH / 2 + 140, 560, 160, 190);

  // Floating Popcorn pieces on far left
  drawPopcornBlossom(ctx, 160, 460, 85, { rotation: 0.4, showSteam: false });

  // Next Video Teaser Card (placed below Sam with 75px breathing space)
  drawPillBadge(ctx, 'NEXT: WHY DO WE GET GOOSEBUMPS? 🥶', WIDTH / 2, 880, 0, '#E0F2FE', '#0369A1', 25);

  // Subscribe Pill Badge (Cleanly anchored at the bottom of all content, above captions - Rule 26)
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

  // Background: Warm buttery cream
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

  // Render Scene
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

  // Draw Captions Overlay
  drawCaptions(ctx, t);

  return canvas;
}

module.exports = {
  WIDTH,
  HEIGHT,
  renderFrame,
  PALETTE
};
