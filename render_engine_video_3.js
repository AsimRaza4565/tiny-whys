/**
 * render_engine_video_3.js - Refined Procedural Video Renderer for Video #3
 * Topic: "Why Does Ice Float on Water? 🧊"
 *
 * Visual & Alignment Overhaul:
 * 1. Strict mathematical centering for all container children (cards, badges, molecules).
 * 2. Minimum 35px internal margin from all container strokes to prevent any border collision.
 * 3. Connecting elements (like "FREEZES" and arrows) sized to fit cleanly inside gap spaces.
 * 4. Zero overlap between character rigs (Sam) and UI badges/captions.
 * 5. Chemical labels (H2O, O, H) strictly upright at 0 degrees.
 * 6. Sam styled in cozy winter jacket with fleece collar (NO chef attire).
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

// Palettes
const PALETTE = {
  bgLight: '#F0F9FF',        // Crisp ice-blue tint background
  bgCard: '#FFFFFF',
  iceLight: '#E0F2FE',       // Frosted ice tint
  iceMid: '#BAE6FD',         // Ice facet
  iceCyan: '#38BDF8',        // Water cyan
  iceDeep: '#0284C7',        // Deep water blue
  navyDark: '#0F172A',       // Outlines and typography
  oxygenRed: '#EF4444',      // Oxygen atom
  oxygenDark: '#B91C1C',
  hydrogenWhite: '#F8FAFC',  // Hydrogen atom
  hydrogenDark: '#CBD5E1',
  bondDotted: '#0284C7',     // Hydrogen bond color
  strokeWidth: 8,
  skin: '#FCD5B5',
  skinShade: '#F4B28C',
  hair: '#4A3728',
  jacketTeal: '#0D9488',     // Winter teal jacket
  jacketShade: '#0F766E',
  jacketCollar: '#F1F5F9',   // Cozy fleece collar
  cheeks: 'rgba(244, 63, 94, 0.35)',
  rockGrey: '#64748B',
  rockDark: '#334155',
  goldAccent: '#F59E0B',
  fishOrange: '#F97316'
};

// Load captions and verify topic
const CAPTIONS_FILE = path.join(__dirname, 'captions_video_3.json');
if (!fs.existsSync(CAPTIONS_FILE)) {
  throw new Error(`Captions file missing: ${CAPTIONS_FILE}`);
}
const captions = JSON.parse(fs.readFileSync(CAPTIONS_FILE, 'utf8'));

// Topic Keyword Gate (Rule 16)
const sampleSubtitles = captions.slice(0, 8).map(c => c.lines.join(' ')).join(' ').toLowerCase();
if (!sampleSubtitles.includes('ice') && !sampleSubtitles.includes('float') && !sampleSubtitles.includes('water')) {
  throw new Error(`CRITICAL TOPIC MISMATCH: Captions do not match Ice Float topic! Found: "${sampleSubtitles}"`);
}

// Load scene timings
const TIMINGS_FILE = path.join(__dirname, 'scene_timings_video_3.json');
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

// Auto-Padded Pill Badge with configurable custom padding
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
    'WHY DOES ICE',
    'FLOAT ON WATER? 🧊'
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

// Sam Mascot Rig (Rule 20: Cozy casual winter jacket, neat hair - ZERO chef wear)
function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    eyeState = 'normal',
    mouthState = 'smile',
    headBob = 0,
    waving = false,
    pointing = false
  } = opts;

  ctx.save();
  ctx.translate(x, y + headBob);
  ctx.scale(scale, scale);

  // Torso: Warm Teal Winter Jacket
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, PALETTE.jacketTeal, true);

  // Jacket horizontal quilted lines
  ctx.beginPath();
  ctx.moveTo(-115, 230);
  ctx.lineTo(115, 230);
  ctx.moveTo(-115, 300);
  ctx.lineTo(115, 300);
  ctx.strokeStyle = PALETTE.jacketShade;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Cozy White Fleece Collar
  drawRoundedRect(ctx, -60, 145, 120, 45, 18, PALETTE.jacketCollar, true);

  // Jacket Front Center Zipper
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.lineTo(0, 370);
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Left arm resting
  drawRoundedRect(ctx, -145, 175, 45, 130, 22, PALETTE.jacketTeal, true);
  drawRoundedRect(ctx, -145, 280, 45, 45, 22, PALETTE.skin, true);

  // Right arm logic
  if (waving) {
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

  // Natural Hair (Solid closed perimeter covering head crown)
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

  // Eyes (Isolated beginPath blocks, Rule 1)
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'normal' || eyeState === 'wonder') {
    const eyeR = eyeState === 'wonder' ? 16 : 14;
    ctx.beginPath();
    ctx.arc(-42, 20, eyeR, 0, Math.PI * 2);
    ctx.arc(42, 20, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.navyDark;
    ctx.fill();

    // White eye reflections
    ctx.beginPath();
    ctx.arc(-46, 16, 5, 0, Math.PI * 2);
    ctx.arc(38, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Eyebrows
    ctx.beginPath();
    ctx.arc(-42, eyeState === 'wonder' ? -8 : 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, eyeState === 'wonder' ? -8 : 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'happy') {
    ctx.beginPath();
    ctx.arc(-42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-42, 2, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, 2, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  }

  // Mouth
  ctx.beginPath();
  if (mouthState === 'open') {
    ctx.arc(0, 60, 20, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#E11D48';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 6;
    ctx.stroke();
  } else {
    ctx.arc(0, 60, 24, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  ctx.restore();
}

// Water Molecule (H2O): Oxygen sphere + 2 Hydrogen spheres at 104.5 degrees
// Rule 22: Chemical labels remain strictly upright at 0 degrees
function drawWaterMolecule(ctx, x, y, scale = 1.0, rot = 0, showLabels = true) {
  ctx.save();
  ctx.translate(x, y);

  const rO = 34 * scale;
  const rH = 20 * scale;
  const distH = 44 * scale;
  const bondAngle = 0.91; // ~52 degrees off center (104.5 deg total)

  // Position of Hydrogens relative to molecule center
  const h1LocalX = Math.cos(-Math.PI / 2 - bondAngle) * distH;
  const h1LocalY = Math.sin(-Math.PI / 2 - bondAngle) * distH;
  const h2LocalX = Math.cos(-Math.PI / 2 + bondAngle) * distH;
  const h2LocalY = Math.sin(-Math.PI / 2 + bondAngle) * distH;

  // Apply molecule rotation for geometry
  ctx.rotate(rot);

  // Covalent bond stems
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8 * scale;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(h1LocalX, h1LocalY);
  ctx.moveTo(0, 0);
  ctx.lineTo(h2LocalX, h2LocalY);
  ctx.stroke();

  // Hydrogen 1
  ctx.beginPath();
  ctx.arc(h1LocalX, h1LocalY, rH, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.hydrogenWhite;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 6 * scale;
  ctx.stroke();

  // Hydrogen 2
  ctx.beginPath();
  ctx.arc(h2LocalX, h2LocalY, rH, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.hydrogenWhite;
  ctx.fill();
  ctx.stroke();

  // Oxygen in Center
  ctx.beginPath();
  ctx.arc(0, 0, rO, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.oxygenRed;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7 * scale;
  ctx.stroke();

  // Oxygen highlight shine
  ctx.beginPath();
  ctx.arc(-rO * 0.35, -rO * 0.35, rO * 0.25, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();

  ctx.restore();

  // Chemical Labels (Drawn in unrotated coordinates so they are strictly upright at 0 degrees - Rule 22)
  if (showLabels) {
    ctx.save();
    ctx.translate(x, y);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(22 * scale)}px system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('O', 0, 1);

    // Compute rotated positions of H1 and H2 in world space
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const h1WorldX = h1LocalX * cosR - h1LocalY * sinR;
    const h1WorldY = h1LocalX * sinR + h1LocalY * cosR;
    const h2WorldX = h2LocalX * cosR - h2LocalY * sinR;
    const h2WorldY = h2LocalX * sinR + h2LocalY * cosR;

    ctx.font = `900 ${Math.round(16 * scale)}px system-ui, sans-serif`;
    ctx.fillStyle = PALETTE.navyDark;
    ctx.fillText('H', h1WorldX, h1WorldY + 1);
    ctx.fillText('H', h2WorldX, h2WorldY + 1);

    ctx.restore();
  }
}

// 3D Isometric Ice Cube
function drawIceCube(ctx, cx, cy, size = 120, alpha = 0.95) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;

  const s = size;
  const h = s * 0.58;

  // Top Face
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.lineTo(s * 0.8, -h * 0.4);
  ctx.lineTo(0, h * 0.2);
  ctx.lineTo(-s * 0.8, -h * 0.4);
  ctx.closePath();
  ctx.fillStyle = '#F0F9FF';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Left Face
  ctx.beginPath();
  ctx.moveTo(-s * 0.8, -h * 0.4);
  ctx.lineTo(0, h * 0.2);
  ctx.lineTo(0, h * 1.15);
  ctx.lineTo(-s * 0.8, h * 0.55);
  ctx.closePath();
  ctx.fillStyle = '#BAE6FD';
  ctx.fill();
  ctx.stroke();

  // Right Face
  ctx.beginPath();
  ctx.moveTo(0, h * 0.2);
  ctx.lineTo(s * 0.8, -h * 0.4);
  ctx.lineTo(s * 0.8, h * 0.55);
  ctx.lineTo(0, h * 1.15);
  ctx.closePath();
  ctx.fillStyle = '#7DD3FC';
  ctx.fill();
  ctx.stroke();

  // Frost Highlights
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -h * 0.2);
  ctx.lineTo(-s * 0.1, 0);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Internal air bubbles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(-s * 0.25, h * 0.35, 6, 0, Math.PI * 2);
  ctx.arc(s * 0.25, h * 0.45, 8, 0, Math.PI * 2);
  ctx.arc(s * 0.1, h * 0.7, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Clear Laboratory Beaker with Liquid
function drawBeaker(ctx, cx, cy, w = 380, h = 500, fillPercent = 0.72, liquidColor = '#38BDF8', label = 'WATER') {
  ctx.save();
  ctx.translate(cx, cy);

  const left = -w / 2;
  const right = w / 2;
  const top = -h / 2;
  const bottom = h / 2;
  const liquidTop = bottom - h * fillPercent;

  // Drop shadow under beaker
  drawRoundedRect(ctx, left - 15, bottom + 4, w + 30, 20, 10, 'rgba(15, 23, 42, 0.12)', false);

  // Beaker glass background
  drawRoundedRect(ctx, left, top, w, h, 28, 'rgba(255, 255, 255, 0.88)', false);

  // Liquid inside beaker (clipped inside rounded bottom)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(right, top);
  ctx.lineTo(right, bottom - 28);
  ctx.arcTo(right, bottom, right - 28, bottom, 28);
  ctx.lineTo(left + 28, bottom);
  ctx.arcTo(left, bottom, left, bottom - 28, 28);
  ctx.closePath();
  ctx.clip();

  // Liquid body
  ctx.fillStyle = liquidColor;
  ctx.fillRect(left, liquidTop, w, bottom - liquidTop);

  // Meniscus surface curve
  ctx.beginPath();
  ctx.ellipse(0, liquidTop, w / 2, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7DD3FC';
  ctx.fill();
  ctx.strokeStyle = PALETTE.iceDeep;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.restore();

  // Glass Outlines
  ctx.beginPath();
  ctx.moveTo(left - 18, top);
  ctx.lineTo(left, top);
  ctx.lineTo(left, bottom - 28);
  ctx.arcTo(left, bottom, left + 28, bottom, 28);
  ctx.lineTo(right - 28, bottom);
  ctx.arcTo(right, bottom, right, bottom - 28, 28);
  ctx.lineTo(right, top);
  ctx.lineTo(right + 22, top - 12);
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Measurement hash marks on side
  ctx.lineWidth = 5;
  ctx.strokeStyle = PALETTE.navyDark;
  for (let i = 1; i <= 5; i++) {
    const markY = bottom - (h / 6) * i;
    const markLen = (i % 2 === 0) ? 32 : 20;
    ctx.beginPath();
    ctx.moveTo(left + 8, markY);
    ctx.lineTo(left + 8 + markLen, markY);
    ctx.stroke();
  }

  // Reflection highlight
  ctx.beginPath();
  ctx.moveTo(left + 22, top + 40);
  ctx.lineTo(left + 22, bottom - 40);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Bottom label on beaker - cleanly padded inside glass
  if (label) {
    drawPillBadge(ctx, label, 0, bottom - 52, 120, 'rgba(255, 255, 255, 0.95)', PALETTE.navyDark, 20, 18);
  }

  ctx.restore();
}

// Captions Overlay inside Safe Zone
function drawCaptions(ctx, t) {
  const activeCard = captions.find(c => t >= c.start && t < c.end);
  if (!activeCard) return;

  ctx.save();
  const cardY = 1380; // Safe zone above bottom 22% (Y > 1497), cleanly centered in card
  const lines = activeCard.lines || [];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';

  // Measure text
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

// -------------------------------------------------------------
// SCENE RENDERERS (1 to 8) - REDESIGNED WITH MATHEMATICAL ALIGNMENT
// -------------------------------------------------------------

// SCENE 1: Hook - Dropping Solid (Sinks) vs Ice (Floats!)
function renderScene1(ctx, t, progress) {
  // Bespoke Science Lab Card Background
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Beaker centered horizontally, positioned cleanly
  const beakerX = 540;
  const beakerY = 740;
  drawBeaker(ctx, beakerX, beakerY, 440, 560, 0.74, '#38BDF8', 'WATER');

  // Rock sinking animation
  const rockT = Math.min(1.0, progress * 2.2);
  const rockY = beakerY - 130 + rockT * 310;
  const rockX = beakerX - 110;

  // Draw Rock
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(rockX, rockY, 36, 26, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.rockGrey;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.stroke();
  if (rockT > 0.4) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(rockX - 15, rockY - 45, 6, 0, Math.PI * 2);
    ctx.arc(rockX + 20, rockY - 60, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Ice Cube bobbing at right side of beaker
  const bob = Math.sin(t * 3.5) * 8;
  const iceX = beakerX + 105;
  const iceY = beakerY - 130 + bob;
  drawIceCube(ctx, iceX, iceY, 110, 0.95);

  // Top header badges
  if (t > 2.8) {
    drawPillBadge(ctx, 'HEAVY SOLID: SINKS 🪨', 320, 270, 0, '#FEE2E2', '#B91C1C', 26);
    drawPillBadge(ctx, 'ICE: FLOATS! 🧊', 760, 270, 0, '#E0F2FE', '#0369A1', 26);
  }

  // First screen title overlay (0 to 2.8s)
  if (t <= 2.8) {
    const alpha = t <= 2.2 ? 1.0 : (2.8 - t) / 0.6;
    drawTitleBadge(ctx, WIDTH / 2, 280, alpha);
  }

  // Bottom Callout
  drawPillBadge(ctx, 'WHY DOES SOLID ICE FLOAT? 🤔', WIDTH / 2, 1120, 0, '#FEF3C7', '#92400E', 28);
}

// SCENE 2: The Normal Rule of Density (PERFECT MATHEMATICAL ALIGNMENT)
function renderScene2(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Header Badge (inside outer card with generous top padding)
  drawPillBadge(ctx, 'THE NORMAL RULE OF DENSITY ⚖️', WIDTH / 2, 265, 0, '#FEF3C7', '#92400E', 30);

  // Side-by-Side Containers with 140px Gap:
  // Left card: X = 110, W = 360, ends at X = 470 (Center = 290)
  // Right card: X = 610, W = 360, ends at X = 970 (Center = 790)
  // Clear Gap: X from 470 to 610 = exactly 140px!
  const cardY = 340;
  const cardH = 670;
  const leftCX = 290;
  const rightCX = 790;
  const contentCenterY = cardY + cardH / 2; // Exactly 675

  // 1. Left Container: Typical Liquid
  drawRoundedRect(ctx, 110, cardY, 360, cardH, 32, '#F8FAFC', true);
  // Header badge: centered at 290, Y = 405 (65px from card top, plenty of room inside the 32px rounded corner)
  drawPillBadge(ctx, 'TYPICAL LIQUID 🧪', leftCX, 405, 0, '#EFF6FF', '#1D4ED8', 24);

  // 6 Jiggling Molecules centered at (leftCX, contentCenterY)
  for (let i = 0; i < 6; i++) {
    const angle = (i * (Math.PI / 3)) + t * 0.8;
    const r = 85 + Math.sin(t * 3 + i) * 10;
    const mx = leftCX + Math.cos(angle) * r;
    const my = contentCenterY + Math.sin(angle) * r;
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#60A5FA';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navyDark;
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  // Bottom badge: centered at 290, Y = 945 (65px from card bottom)
  drawPillBadge(ctx, 'Loose & Fluid', leftCX, 945, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // 2. Right Container: Typical Solid
  drawRoundedRect(ctx, 610, cardY, 360, cardH, 32, '#F8FAFC', true);
  // Header badge: centered at 790, Y = 405
  drawPillBadge(ctx, 'TYPICAL SOLID 🧱', rightCX, 405, 0, '#FEE2E2', '#B91C1C', 24);

  // 3x3 Packed Grid of Solid Molecules centered at (rightCX, contentCenterY)
  const gridStep = 56;
  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      const mx = rightCX + col * gridStep;
      const my = contentCenterY + row * gridStep;
      ctx.beginPath();
      ctx.arc(mx, my, 21, 0, Math.PI * 2);
      ctx.fillStyle = '#F87171';
      ctx.fill();
      ctx.strokeStyle = PALETTE.navyDark;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  }
  // Bottom badge: centered at 790, Y = 945
  drawPillBadge(ctx, 'Tighter & Denser!', rightCX, 945, 0, '#FFFFFF', PALETTE.navyDark, 22);

  // 3. Center Transition in the 140px Gap (Center X = 540)
  // Pill badge width = ~105px (fits in 140px with 17.5px padding on each side!)
  drawPillBadge(ctx, 'FREEZES ❄️', 540, contentCenterY - 35, 96, '#E0F2FE', '#0369A1', 17, 14);

  // Directional arrow strictly between X=505 and X=575
  ctx.save();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(505, contentCenterY + 28);
  ctx.lineTo(575, contentCenterY + 28);
  ctx.lineTo(560, contentCenterY + 14);
  ctx.moveTo(575, contentCenterY + 28);
  ctx.lineTo(560, contentCenterY + 42);
  ctx.stroke();
  ctx.restore();

  // Bottom Explanatory Banner (well separated from cards and captions)
  drawPillBadge(ctx, 'SOLIDS ARE USUALLY HEAVIER & SINK! 📉', WIDTH / 2, 1100, 0, '#FEF2F2', '#991B1B', 26);
}

// SCENE 3: Liquid Water Molecules in Motion
function renderScene3(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Header
  drawPillBadge(ctx, 'LIQUID WATER (ROOM TEMP) 💧', WIDTH / 2, 265, 0, '#E0F2FE', '#0369A1', 30);

  // Fluid chamber container
  const chamberX = 100;
  const chamberY = 340;
  const chamberW = 880;
  const chamberH = 670;
  const cx = WIDTH / 2;
  const cy = chamberY + chamberH / 2; // 675

  drawRoundedRect(ctx, chamberX, chamberY, chamberW, chamberH, 36, '#F0F9FF', true);

  // Liquid molecules gliding dynamically past one another
  const numMolecules = 7;
  for (let i = 0; i < numMolecules; i++) {
    const orbitR = 150 + (i % 3) * 60;
    const speed = 0.85 + (i * 0.12);
    const angle = (i * (Math.PI * 2 / numMolecules)) + t * speed;
    const mx = cx + Math.cos(angle) * orbitR;
    const my = cy + Math.sin(angle) * (orbitR * 0.62);
    const rot = angle + Math.sin(t * 2 + i) * 0.4;
    drawWaterMolecule(ctx, mx, my, 0.72, rot, true);
  }

  // Pill badge cleanly placed below the chamber with generous margins
  drawPillBadge(ctx, 'Molecules Slide Freely Past Each Other! 🌊', WIDTH / 2, 1080, 0, '#FFFFFF', PALETTE.navyDark, 26);
}

// SCENE 4: Hydrogen Bonds Take Over as Temp Drops
function renderScene4(ctx, t, progress) {
  // Outer Card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Header Badge
  drawPillBadge(ctx, 'TEMPERATURE DROPS TO 0°C (32°F) ❄️', WIDTH / 2, 265, 0, '#DBEAFE', '#1E40AF', 28);

  // Left Side: Thermometer Chamber
  const thermX = 260;
  const thermY = 620;
  drawRoundedRect(ctx, thermX - 30, thermY - 240, 60, 420, 30, '#FFFFFF', true);

  // Mercury dropping animation
  const dropProgress = Math.min(1.0, progress * 1.5);
  const mercH = 320 - dropProgress * 210;
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(thermX - 18, thermY + 160 - mercH, 36, mercH);

  // Thermometer bulb
  ctx.beginPath();
  ctx.arc(thermX, thermY + 175, 45, 0, Math.PI * 2);
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.stroke();

  // FREEZING badge cleanly below the bulb with 25px gap
  drawPillBadge(ctx, '0°C FREEZING!', thermX, thermY + 275, 0, '#FEF2F2', '#B91C1C', 22);

  // Right Side: Connecting Hydrogen Bonds
  const rightCX = 720;
  const rightCY = 640;

  const mol1X = rightCX - 130;
  const mol1Y = rightCY - 100;
  const mol2X = rightCX + 130;
  const mol2Y = rightCY - 70;
  const mol3X = rightCX;
  const mol3Y = rightCY + 130;

  // Dotted hydrogen bond lines
  ctx.save();
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 8;
  ctx.setLineDash([12, 12]);
  ctx.lineDashOffset = -t * 24;

  ctx.beginPath();
  ctx.moveTo(mol1X, mol1Y);
  ctx.lineTo(mol2X, mol2Y);
  ctx.moveTo(mol2X, mol2Y);
  ctx.lineTo(mol3X, mol3Y);
  ctx.moveTo(mol3X, mol3Y);
  ctx.lineTo(mol1X, mol1Y);
  ctx.stroke();
  ctx.restore();

  // 3 Molecules
  drawWaterMolecule(ctx, mol1X, mol1Y, 0.85, 0.2, true);
  drawWaterMolecule(ctx, mol2X, mol2Y, 0.85, -0.4, true);
  drawWaterMolecule(ctx, mol3X, mol3Y, 0.85, 0.8, true);

  // Explanatory badge
  drawPillBadge(ctx, 'HYDROGEN BONDS LOCK THEM AT FIXED ANGLES!', WIDTH / 2, 1070, 0, '#FEF3C7', '#92400E', 26);
}

// SCENE 5: Hexagonal Crystal Lattice with Wide Empty Space
function renderScene5(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Header
  drawPillBadge(ctx, 'OPEN HEXAGONAL CRYSTAL LATTICE ❄️', WIDTH / 2, 265, 0, '#E0F2FE', '#0369A1', 30);

  const cx = WIDTH / 2;
  const cy = 660;
  const ringR = 210;

  // Six-sided polygon guidelines & hydrogen bond cage
  ctx.save();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 10;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = i * (Math.PI / 3);
    const px = cx + Math.cos(angle) * ringR;
    const py = cy + Math.sin(angle) * ringR;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Highlight empty space in the middle of hexagon ring
  ctx.beginPath();
  ctx.arc(cx, cy, 105, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
  ctx.fill();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Badge pointing to empty pocket - cleanly sized
  drawPillBadge(ctx, 'EMPTY SPACE ⭕', cx, cy, 170, '#FFFFFF', '#0369A1', 22);

  // 6 Water molecules around the ring (Upright labels - Rule 22)
  for (let i = 0; i < 6; i++) {
    const angle = i * (Math.PI / 3);
    const mx = cx + Math.cos(angle) * ringR;
    const my = cy + Math.sin(angle) * ringR;
    drawWaterMolecule(ctx, mx, my, 0.78, angle + 0.3, true);
  }

  // Giant Callout Badge: Expands by 9%
  drawPillBadge(ctx, 'EXPANDS VOLUME BY ~9%! 🧊', WIDTH / 2, 1070, 0, '#DCFCE7', '#15803D', 30);
}

// SCENE 6: Density Comparison Scale (PERFECT MATHEMATICAL ALIGNMENT)
function renderScene6(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Header
  drawPillBadge(ctx, 'DENSITY COMPARISON ⚖️', WIDTH / 2, 265, 0, '#FEF3C7', '#92400E', 30);

  // Side-by-side comparison cards (Same 140px gap as Scene 2)
  const cardY = 340;
  const cardH = 670;
  const leftCX = 290;
  const rightCX = 790;
  const contentCenterY = cardY + cardH / 2; // Exactly 675

  // 1. Left Card: Liquid Water (1.00 g/cm3)
  drawRoundedRect(ctx, 110, cardY, 360, cardH, 32, '#F0F9FF', true);
  drawPillBadge(ctx, 'LIQUID WATER 💧', leftCX, 405, 0, '#38BDF8', '#0F172A', 24);

  // Cluster of tightly packed molecules centered at (leftCX, contentCenterY - 15)
  for (let i = 0; i < 5; i++) {
    const ang = i * (Math.PI * 2 / 5);
    drawWaterMolecule(ctx, leftCX + Math.cos(ang) * 65, contentCenterY - 15 + Math.sin(ang) * 45, 0.62, ang, false);
  }
  // Bottom badges with ample margin from bottom border
  drawPillBadge(ctx, 'DENSITY: 1.00 g/cm³', leftCX, 880, 0, '#FFFFFF', '#0369A1', 22);
  drawPillBadge(ctx, 'HEAVIER', leftCX, 945, 0, '#EFF6FF', '#1E40AF', 20);

  // 2. Right Card: Solid Ice (0.92 g/cm3)
  drawRoundedRect(ctx, 610, cardY, 360, cardH, 32, '#F8FAFC', true);
  drawPillBadge(ctx, 'SOLID ICE 🧊', rightCX, 405, 0, '#BAE6FD', '#0F172A', 24);

  // Isometric ice cube centered at (rightCX, contentCenterY - 15)
  drawIceCube(ctx, rightCX, contentCenterY - 15, 100, 1.0);
  drawPillBadge(ctx, 'DENSITY: 0.92 g/cm³', rightCX, 880, 0, '#FFFFFF', '#0369A1', 22);
  drawPillBadge(ctx, '9% LIGHTER!', rightCX, 945, 0, '#DCFCE7', '#15803D', 20);

  // 3. Upward Buoyant Force Arrow in Center Gap
  const arrowY = contentCenterY;
  ctx.save();
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2, arrowY + 30);
  ctx.lineTo(WIDTH / 2, arrowY - 30);
  ctx.lineTo(WIDTH / 2 - 18, arrowY - 12);
  ctx.moveTo(WIDTH / 2, arrowY - 30);
  ctx.lineTo(WIDTH / 2 + 18, arrowY - 12);
  ctx.stroke();
  ctx.restore();

  // Bottom Banner
  drawPillBadge(ctx, 'LIGHTER PER VOLUME = FLOATS TO TOP! 🚀', WIDTH / 2, 1100, 0, '#DCFCE7', '#166534', 26);
}

// SCENE 7: Nature's Life-Saving Blanket & Rubbing Alcohol Trick
function renderScene7(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Top Half: Frozen Winter Lake Cross-Section
  const lakeX = WIDTH / 2;
  const lakeTop = 250;
  const lakeH = 450;
  drawRoundedRect(ctx, 100, lakeTop, WIDTH - 200, lakeH, 32, '#F0F9FF', true);

  // Lake surface: Ice Sheet (90px height)
  const iceH = 85;
  drawRoundedRect(ctx, 100, lakeTop, WIDTH - 200, iceH, 20, '#BAE6FD', true);
  // Ice badge centered inside the ice sheet with safe padding
  drawPillBadge(ctx, 'ICE BLANKET (0°C) ❄️', lakeX, lakeTop + iceH / 2, 0, '#FFFFFF', '#0369A1', 22);

  // Water below ice (insulated at 4°C)
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(106, lakeTop + iceH + 5, WIDTH - 212, lakeH - iceH - 12);

  // Happy Fish swimming safely underneath!
  const fishX = lakeX + Math.sin(t * 2) * 90;
  const fishY = lakeTop + iceH + 120 + Math.cos(t * 1.5) * 15;
  ctx.save();
  ctx.translate(fishX, fishY);
  ctx.beginPath();
  ctx.ellipse(0, 0, 45, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.fishOrange;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navyDark;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(35, 0);
  ctx.lineTo(65, -25);
  ctx.lineTo(65, 25);
  ctx.closePath();
  ctx.fillStyle = PALETTE.fishOrange;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-22, -6, 5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.navyDark;
  ctx.fill();
  ctx.restore();

  // Water badge centered in water region with 35px bottom margin
  drawPillBadge(ctx, 'WATER AT 4°C (FISH SURVIVE!) 🐟', lakeX, lakeTop + lakeH - 50, 0, '#DCFCE7', '#166534', 22);

  // Bottom Half: Try This At Home
  // Left: Alcohol Beaker (X from 100 to 450, Center = 275)
  const beakerX = 275;
  const beakerY = 940;
  drawBeaker(ctx, beakerX, beakerY, 260, 360, 0.70, '#F1F5F9', 'ALCOHOL');
  // Sunk ice cube resting inside beaker
  drawIceCube(ctx, beakerX, beakerY + 70, 65, 0.95);

  // Right: Callout Card (X from 460 to 980, Width 520, Center = 720)
  const calloutX = 460;
  const calloutY = 760;
  const calloutW = 520;
  const calloutH = 360;
  const rightCX = calloutX + calloutW / 2; // 720

  drawRoundedRect(ctx, calloutX, calloutY, calloutW, calloutH, 28, '#FEF3C7', true);

  // Clean, well-spaced lines inside callout card
  drawPillBadge(ctx, 'TRY THIS AT HOME! 🧪', rightCX, calloutY + 60, 0, '#F59E0B', '#78350F', 22);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.navyDark;
  ctx.fillText('Drop ice in rubbing alcohol:', rightCX, calloutY + 140);
  ctx.restore();

  drawPillBadge(ctx, 'IT SINKS TO BOTTOM! 🪨', rightCX, calloutY + 220, 0, '#FEE2E2', '#B91C1C', 24);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText('(Alcohol is less dense than ice)', rightCX, calloutY + 295);
  ctx.restore();
}

// SCENE 8: Outro & Loop Hook (Rule 26: Subscribe button placed cleanly at the bottom of all content, zero mascot overlap)
function renderScene8(ctx, t, progress) {
  // Outer card
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, PALETTE.bgCard, true);

  // Recap Badge at Top
  drawPillBadge(ctx, 'ICE FLOATS BECAUSE OF EMPTY CAGES! 🧊', WIDTH / 2, 265, 0, '#E0F2FE', '#0369A1', 28);

  // Sam Mascot in Upper Center (completely clear of all buttons below)
  // Sam center Y = 490, scale 0.80 -> Head at Y=374, Torso ends at Y=794
  drawSam(ctx, WIDTH / 2, 490, 0.80, {
    eyeState: 'happy',
    mouthState: 'smile',
    headBob: Math.sin(t * 3) * 5,
    waving: true
  });

  // Floating Ice Cubes on left and right of Sam
  drawIceCube(ctx, 190, 450, 75, 0.9);
  drawIceCube(ctx, 890, 470, 70, 0.9);

  // Next Video Teaser Card (placed below Sam with 75px breathing space)
  drawPillBadge(ctx, 'NEXT: WHY DOES POPCORN POP? 🍿', WIDTH / 2, 880, 0, '#FEF3C7', '#92400E', 25);

  // Subscribe Pill Badge (Placed at the BOTTOM of all content, well above captions - Rule 26)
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
