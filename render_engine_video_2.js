/**
 * render_engine_video_2.js - Refined Procedural Video Renderer for Video #2
 * Topic: "Why is the Sky Blue?"
 * Visual Design Overhaul:
 * 1. NO generic shadow circles — each scene has custom tailored framing & backgrounds.
 * 2. Auto-padded pill badges (minimum 50px horizontal padding, zero overflow).
 * 3. Chemical labels (N2, O2) remain strictly upright (never rotated upside down).
 * 4. Sam dressed in casual explorer clothes (neat brown hair, casual hoodie — NO chef hat or apron).
 * 5. Astronomical telescope on a solid tripod stand (no floating sticks on face).
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

// Palettes
const PALETTE = {
  bgLight: '#F8FAFC',
  bgCard: '#FFFFFF',
  spaceDark: '#080E21',
  spaceDeepNavy: '#0F172A',
  skyBlue: '#38BDF8',
  skyBright: '#0284C7',
  sunYellow: '#FBBF24',
  sunOrange: '#F97316',
  redWave: '#EF4444',
  blueWave: '#3B82F6',
  violetWave: '#8B5CF6',
  moleculeN2: '#0EA5E9',
  moleculeO2: '#F43F5E',
  outline: '#0F172A',
  strokeWidth: 8,
  skin: '#FCD5B5',
  skinShade: '#F4B28C',
  hair: '#4A3728',
  hairDark: '#2E2016',
  hoodie: '#2563EB',
  hoodieShade: '#1D4ED8',
  hoodieInner: '#FFFFFF',
  cheeks: 'rgba(244, 63, 94, 0.35)',
  sparkYellow: '#FDE047'
};

// Load captions and verify topic
const CAPTIONS_FILE = path.join(__dirname, 'captions_video_2.json');
if (!fs.existsSync(CAPTIONS_FILE)) {
  throw new Error(`Captions file missing: ${CAPTIONS_FILE}`);
}
const captions = JSON.parse(fs.readFileSync(CAPTIONS_FILE, 'utf8'));

// Topic Keyword Gate
const sampleSubtitles = captions.slice(0, 8).map(c => c.lines.join(' ')).join(' ').toLowerCase();
if (!sampleSubtitles.includes('sky') && !sampleSubtitles.includes('blue') && !sampleSubtitles.includes('space')) {
  throw new Error(`CRITICAL TOPIC MISMATCH: Captions do not match Sky Blue topic! Found: "${sampleSubtitles}"`);
}

// Helper: Rounded Rectangle
function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke = true, strokeColor = PALETTE.outline, lineWidth = PALETTE.strokeWidth) {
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

// Auto-Padded Pill Badge: Guarantees text NEVER touches or overflows container
function drawPillBadge(ctx, text, cx, cy, minWidth = 0, bgColor = '#FFFFFF', textColor = '#0F172A', fontSize = 32) {
  ctx.save();
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const paddingX = 48; // 48px padding on each side guarantees no cramping
  const w = Math.max(minWidth, Math.round(textWidth + paddingX * 2));
  const h = fontSize + 42; // 21px top/bottom padding
  const x = cx - w / 2;
  const y = cy - h / 2;

  // Drop shadow
  drawRoundedRect(ctx, x + 6, y + 8, w, h, h / 2, 'rgba(15, 23, 42, 0.18)', false);

  // Background
  drawRoundedRect(ctx, x, y, w, h, h / 2, bgColor, true);

  // Centered text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, cx, cy);

  ctx.restore();
  return { w, h };
}

// Title Badge on First Screen (Frame 0 - 2.8s)
function drawTitleBadge(ctx, x, y, alpha = 1.0) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const titleLines = [
    'WHY IS THE SKY',
    'ACTUALLY BLUE? ☀️'
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 56px system-ui, -apple-system, sans-serif';

  const w1 = ctx.measureText(titleLines[0]).width;
  const w2 = ctx.measureText(titleLines[1]).width;
  const maxW = Math.max(w1, w2);
  const badgeW = maxW + 110; // Generous 55px padding on each side
  const badgeH = 180;
  const badgeX = x - badgeW / 2;
  const badgeY = y - badgeH / 2;

  // Drop shadow
  drawRoundedRect(ctx, badgeX + 8, badgeY + 12, badgeW, badgeH, 32, 'rgba(15, 23, 42, 0.22)', false);

  // Warm golden badge
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 32, '#FFC93C', true);

  // Line 1
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeText(titleLines[0], x, y - 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleLines[0], x, y - 36);

  // Line 2
  ctx.strokeText(titleLines[1], x, y + 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleLines[1], x, y + 36);

  ctx.restore();
}

// Sam Mascot Rig (Casual Student / Explorer: Clean layered hair & blue hoodie - ZERO chef items)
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

  // Torso / Casual Blue Hoodie
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, PALETTE.hoodie, true);

  // Hoodie Front Kangaroo Pocket
  drawRoundedRect(ctx, -75, 275, 150, 95, 20, PALETTE.hoodieShade, true);

  // Inner T-Shirt Collar (V-neck)
  ctx.beginPath();
  ctx.moveTo(-45, 160);
  ctx.lineTo(0, 220);
  ctx.lineTo(45, 160);
  ctx.closePath();
  ctx.fillStyle = PALETTE.hoodieInner;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Hoodie Drawstrings
  ctx.beginPath();
  ctx.moveTo(-25, 205);
  ctx.lineTo(-25, 260);
  ctx.moveTo(25, 205);
  ctx.lineTo(25, 260);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Left arm resting
  drawRoundedRect(ctx, -145, 175, 45, 130, 22, PALETTE.hoodie, true);
  drawRoundedRect(ctx, -145, 280, 45, 45, 22, PALETTE.skin, true);

  // Right arm logic
  if (waving) {
    // Right arm raised high to the side waving in the air (away from face)
    ctx.save();
    ctx.translate(115, 200);
    const waveAngle = 0.75 + Math.sin(headBob * 4) * 0.25; // Points outward and upward to the right
    ctx.rotate(waveAngle);
    drawRoundedRect(ctx, -18, -125, 45, 130, 22, PALETTE.hoodie, true);
    drawRoundedRect(ctx, -20, -165, 50, 48, 22, PALETTE.skin, true);
    ctx.restore();
  } else if (pointing) {
    // Right arm pointing up toward sky or diagram
    ctx.save();
    ctx.translate(115, 200);
    ctx.rotate(0.5);
    drawRoundedRect(ctx, -18, -120, 45, 125, 22, PALETTE.hoodie, true);
    drawRoundedRect(ctx, -18, -155, 45, 45, 20, PALETTE.skin, true);
    ctx.restore();
  } else {
    // Normal resting right arm
    drawRoundedRect(ctx, 100, 175, 45, 130, 22, PALETTE.hoodie, true);
    drawRoundedRect(ctx, 100, 280, 45, 45, 22, PALETTE.skin, true);
  }

  // Head
  ctx.beginPath();
  ctx.arc(0, 30, 125, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.skin;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Ears
  drawRoundedRect(ctx, -145, 15, 25, 45, 12, PALETTE.skin, true);
  drawRoundedRect(ctx, 120, 15, 25, 45, 12, PALETTE.skin, true);

  // Natural Hair (Solid filled layered shape covering the crown completely)
  ctx.beginPath();
  ctx.moveTo(-130, 20);
  ctx.quadraticCurveTo(-145, -50, -100, -100);
  ctx.quadraticCurveTo(-50, -145, 0, -145);
  ctx.quadraticCurveTo(50, -145, 100, -100);
  ctx.quadraticCurveTo(145, -50, 130, 20);
  // Hairline over forehead with cute stylized bangs
  ctx.quadraticCurveTo(110, -25, 75, -45);
  ctx.quadraticCurveTo(25, -15, -15, -48);
  ctx.quadraticCurveTo(-60, -18, -95, -45);
  ctx.quadraticCurveTo(-120, -25, -130, 20);
  ctx.closePath();
  ctx.fillStyle = PALETTE.hair;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Blush
  ctx.beginPath();
  ctx.arc(-60, 55, 22, 0, Math.PI * 2);
  ctx.arc(60, 55, 22, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cheeks;
  ctx.fill();

  // Eyes (Isolated beginPath blocks)
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'normal' || eyeState === 'wonder') {
    const eyeR = eyeState === 'wonder' ? 16 : 14;
    ctx.beginPath();
    ctx.arc(-42, 20, eyeR, 0, Math.PI * 2);
    ctx.arc(42, 20, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // White eye reflections
    ctx.beginPath();
    ctx.arc(-46, 16, 5, 0, Math.PI * 2);
    ctx.arc(38, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Eyebrows (Strictly isolated)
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
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
  } else {
    ctx.arc(0, 60, 24, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  ctx.restore();
}

// Astronomical Telescope on Tripod Stand (Sturdy, authentic science instrument)
function drawTelescopeTripod(ctx, x, y, scale = 1.0, angle = -0.55) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 1. Tripod Legs (Solid wooden/metal legs reaching down to ground)
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#475569';
  ctx.lineCap = 'round';

  // Left leg
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.lineTo(-85, 260);
  ctx.stroke();

  // Center leg
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.lineTo(0, 260);
  ctx.stroke();

  // Right leg
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.lineTo(85, 260);
  ctx.stroke();

  // Tripod leg spreader bracket
  ctx.beginPath();
  ctx.moveTo(-45, 170);
  ctx.lineTo(45, 170);
  ctx.lineWidth = 6;
  ctx.stroke();

  // Mount hub / central pivot
  drawRoundedRect(ctx, -24, 30, 48, 45, 10, '#334155', true);

  // 2. Telescope Tube (Rotatable on mount)
  ctx.save();
  ctx.translate(0, 35);
  ctx.rotate(angle);

  // Main optical barrel
  drawRoundedRect(ctx, -70, -22, 160, 44, 8, '#1E293B', true);
  drawRoundedRect(ctx, 80, -18, 140, 36, 6, '#DDA15E', true);
  drawRoundedRect(ctx, 210, -14, 110, 28, 5, '#1E293B', true);

  // Objective lens hood at front
  drawRoundedRect(ctx, 315, -20, 24, 40, 6, '#334155', true);

  // Lens gleam
  ctx.beginPath();
  ctx.arc(328, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#38BDF8';
  ctx.fill();

  // Eyepiece at back
  drawRoundedRect(ctx, -95, -14, 30, 28, 5, '#475569', true);
  drawRoundedRect(ctx, -112, -18, 18, 36, 4, '#0F172A', true);

  // Star diagonal prism
  drawRoundedRect(ctx, -80, -28, 22, 20, 4, '#DDA15E', true);

  ctx.restore();

  ctx.restore();
}

// Glowing Cartoon Sun
function drawSun(ctx, x, y, radius, t) {
  ctx.save();
  ctx.translate(x, y);

  // Corona rays
  ctx.save();
  ctx.rotate(t * 0.3);
  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const angle = (i * Math.PI * 2) / rays;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(radius + 10, -12);
    ctx.lineTo(radius + 45, 0);
    ctx.lineTo(radius + 10, 12);
    ctx.closePath();
    ctx.fillStyle = PALETTE.sunYellow;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Core circle
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.sunYellow;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Friendly smile
  ctx.beginPath();
  ctx.arc(-radius * 0.35, -radius * 0.1, 8, 0, Math.PI * 2);
  ctx.arc(radius * 0.35, -radius * 0.1, 8, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.outline;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, radius * 0.15, radius * 0.35, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.restore();
}

// Draw Diatomic Molecule (Text ALWAYS upright, never rotated upside down!)
function drawMolecule(ctx, x, y, label, type, angle = 0, scale = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const col = type === 'N2' ? PALETTE.moleculeN2 : PALETTE.moleculeO2;

  // 1. Double covalent bond capsule (Rotated)
  ctx.save();
  ctx.rotate(angle);
  drawRoundedRect(ctx, -48, -30, 96, 60, 30, col, true);
  // Atom reflection spheres
  ctx.beginPath();
  ctx.arc(-24, 0, 16, 0, Math.PI * 2);
  ctx.arc(24, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fill();
  ctx.restore(); // Isolated rotation restored!

  // 2. Text drawn strictly upright at 0 degrees
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 2);

  ctx.restore();
}

// Captions Drawing with Highlight
function drawCaptions(ctx, time) {
  const activeCard = captions.find(c => time >= c.start && time < c.end);
  if (!activeCard) return;

  const lines = activeCard.lines;
  const words = activeCard.words;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontSize = 48;
  ctx.font = `bold ${fontSize}px "Segoe UI", Arial, sans-serif`;

  const startY = lines.length === 1 ? 1410 : 1380;
  const lineHeight = 58;

  lines.forEach((lineText, lineIdx) => {
    const lineY = startY + lineIdx * lineHeight;
    const lineWordsList = lineText.split(' ');

    const wordWidths = lineWordsList.map(w => ctx.measureText(w).width);
    const spaceWidth = ctx.measureText(' ').width;
    const totalLineWidth = wordWidths.reduce((a, b) => a + b, 0) + (lineWordsList.length - 1) * spaceWidth;

    let currentX = (WIDTH / 2) - (totalLineWidth / 2);

    lineWordsList.forEach((wText, wIdx) => {
      const wWidth = wordWidths[wIdx];
      const wordCenterX = currentX + wWidth / 2;

      const cleanW = wText.replace(/[^\w]/g, '').toLowerCase();
      const matchWordObj = words.find(w => w.text.replace(/[^\w]/g, '').toLowerCase() === cleanW);

      const isActive = matchWordObj && (time >= matchWordObj.start && time < matchWordObj.end);

      ctx.lineWidth = 12;
      ctx.strokeStyle = '#0F172A';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeText(wText, wordCenterX, lineY);

      if (isActive) {
        ctx.fillStyle = '#FFD166';
      } else {
        ctx.fillStyle = '#FFFFFF';
      }
      ctx.fillText(wText, wordCenterX, lineY);

      currentX += wWidth + spaceWidth;
    });
  });

  ctx.restore();
}

// Master Render Frame for Video #2 (Custom tailored scene backgrounds)
function renderFrame(time) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  if (time < 6.03) {
    // ==========================================
    // SCENE 1 (0.0 - 6.03s): Hook: Space vs Sky
    // ==========================================
    const t = time;

    // Full frame background: Clean warm canvas
    ctx.fillStyle = PALETTE.bgLight;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Main Feature Frame: Large rounded split showcase card
    const frameX = 80;
    const frameY = 460;
    const frameW = 920;
    const frameH = 800;
    const frameR = 40;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(frameX, frameY, frameW, frameH, frameR);
    ctx.clip();

    // Left half: Deep Space
    ctx.fillStyle = PALETTE.spaceDark;
    ctx.fillRect(frameX, frameY, frameW / 2, frameH);

    // Stars in space
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 28; i++) {
      const sx = frameX + 25 + ((i * 47) % (frameW / 2 - 50));
      const sy = frameY + 25 + ((i * 73) % (frameH - 50));
      const sr = (i % 3) + 2;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crescent Moon
    ctx.beginPath();
    ctx.arc(frameX + 130, frameY + 160, 55, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(frameX + 155, frameY + 145, 50, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.spaceDark;
    ctx.fill();

    // Space label
    drawPillBadge(ctx, 'DEEP SPACE: BLACK', frameX + frameW / 4, frameY + 60, 0, 'rgba(15, 23, 42, 0.85)', '#FFFFFF', 24);

    // Right half: Sky Blue
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(frameX + frameW / 2, frameY, frameW / 2, frameH);

    // Fluffy cloud in sky
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(frameX + frameW / 2 + 160, frameY + 160, 48, 0, Math.PI * 2);
    ctx.arc(frameX + frameW / 2 + 215, frameY + 140, 62, 0, Math.PI * 2);
    ctx.arc(frameX + frameW / 2 + 270, frameY + 160, 48, 0, Math.PI * 2);
    ctx.fill();

    // Radiant Sun in sky corner
    drawSun(ctx, frameX + frameW - 85, frameY + 105, 52, t);

    // Sky label
    drawPillBadge(ctx, 'OUR SKY: BLUE', frameX + (3 * frameW) / 4, frameY + 60, 0, '#FFFFFF', '#0369A1', 24);

    // Divider line down center
    ctx.beginPath();
    ctx.moveTo(frameX + frameW / 2, frameY);
    ctx.lineTo(frameX + frameW / 2, frameY + frameH);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.restore();

    // Card outer border
    drawRoundedRect(ctx, frameX, frameY, frameW, frameH, frameR, null, true);

    // Astronomical Telescope on Tripod Stand (Staged on the left in space, aiming at stars)
    drawTelescopeTripod(ctx, 280, 960, 0.95, -0.6);

    // Sam standing on the right in daytime sky, pointing up happily
    drawSam(ctx, 740, 930, 0.85, {
      eyeState: 'wonder',
      mouthState: 'smile',
      headBob: Math.sin(t * 3) * 4,
      pointing: true
    });

    // Title Badge at top (0.0s - 2.8s, smooth fade)
    if (t < 2.8) {
      const alpha = t > 2.2 ? Math.max(0, (2.8 - t) / 0.6) : 1.0;
      drawTitleBadge(ctx, WIDTH / 2, 335, alpha);
    }

  } else if (time < 11.94) {
    // ==========================================
    // SCENE 2 (6.03 - 11.94s): Sunlight & Prism
    // ==========================================
    const t = time - 6.03;

    ctx.fillStyle = PALETTE.bgLight;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Header Badge
    drawPillBadge(ctx, 'SUNLIGHT = ALL COLORS 🌈', WIDTH / 2, 335, 0, '#FFFFFF', PALETTE.outline, 34);

    // Showcase card
    drawRoundedRect(ctx, 80, 440, 920, 820, 36, '#FFFFFF', true);

    // Sun on upper left
    drawSun(ctx, 220, 620, 75, t);

    // Triangular Glass Prism in center
    const prismX = 490;
    const prismY = 740;

    // White light beam from sun into prism
    ctx.beginPath();
    ctx.moveTo(295, 625);
    ctx.lineTo(prismX - 50, prismY - 20);
    ctx.lineTo(prismX - 50, prismY + 40);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Prism Glass Triangle
    ctx.beginPath();
    ctx.moveTo(prismX, prismY - 140);
    ctx.lineTo(prismX + 130, prismY + 80);
    ctx.lineTo(prismX - 130, prismY + 80);
    ctx.closePath();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Prism internal reflection facet
    ctx.beginPath();
    ctx.moveTo(prismX, prismY - 120);
    ctx.lineTo(prismX + 20, prismY + 70);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Rainbow Fanning Out to the right
    const rainbowColors = [
      '#EF4444', // Red
      '#F97316', // Orange
      '#EAB308', // Yellow
      '#22C55E', // Green
      '#06B6D4', // Cyan
      '#3B82F6', // Blue
      '#8B5CF6'  // Violet
    ];

    rainbowColors.forEach((color, idx) => {
      ctx.beginPath();
      ctx.moveTo(prismX + 40, prismY - 25 + idx * 10);
      ctx.lineTo(prismX + 430, prismY - 95 + idx * 44);
      ctx.lineTo(prismX + 430, prismY - 60 + idx * 44);
      ctx.lineTo(prismX + 40, prismY - 15 + idx * 10);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    });

    // Sam admiring rainbow from the left
    drawSam(ctx, 260, 1020, 0.72, {
      eyeState: 'happy',
      mouthState: 'smile',
      headBob: Math.sin(t * 2) * 4
    });

  } else if (time < 20.16) {
    // ==========================================
    // SCENE 3 (11.94 - 20.16s): Wavelength Comparison
    // ==========================================
    const t = time - 11.94;

    ctx.fillStyle = PALETTE.bgLight;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Header Badge (Auto-padded: will never touch borders!)
    drawPillBadge(ctx, 'LIGHT TRAVELS IN WAVES 🌊', WIDTH / 2, 335, 0, '#FFD166', PALETTE.outline, 34);

    // Card 1: Long Red Wave
    drawRoundedRect(ctx, 80, 460, 920, 310, 32, '#FFFFFF', true);
    drawPillBadge(ctx, '🔴 LONG RED WAVE (~700 nm)', 340, 520, 0, '#FEE2E2', '#DC2626', 26);

    // Red Wave Sine Path
    ctx.beginPath();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    for (let x = 120; x <= 960; x += 8) {
      const y = 645 + Math.sin((x / 75) - t * 4) * 50;
      if (x === 120) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Card 2: Short Choppy Blue Wave
    drawRoundedRect(ctx, 80, 810, 920, 310, 32, '#FFFFFF', true);
    drawPillBadge(ctx, '🔵 SHORT BLUE WAVE (~400 nm)', 360, 870, 0, '#DBEAFE', '#1D4ED8', 26);

    // Blue Wave Sine Path
    ctx.beginPath();
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    for (let x = 120; x <= 960; x += 6) {
      const y = 995 + Math.sin((x / 25) - t * 8) * 45;
      if (x === 120) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

  } else if (time < 27.44) {
    // ==========================================
    // SCENE 4 (20.16 - 27.44s): Atmosphere Collision
    // ==========================================
    const t = time - 20.16;

    // Full-frame atmospheric horizon
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Header Badge
    drawPillBadge(ctx, "EARTH'S ATMOSPHERE 🌍", WIDTH / 2, 335, 0, '#FFFFFF', PALETTE.outline, 34);

    // Blue atmospheric glow layer
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 1620, 850, 1.25 * Math.PI, 1.75 * Math.PI);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 160;
    ctx.stroke();

    // Earth curve at bottom
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 1660, 750, 0, Math.PI * 2);
    ctx.fillStyle = '#0284C7';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Floating molecules (N2 and O2 with upright text labels)
    const molecules = [
      { x: 240, y: 560, type: 'N2', label: 'N₂', rot: t * 0.8 },
      { x: 760, y: 600, type: 'O2', label: 'O₂', rot: -t * 0.6 },
      { x: 380, y: 720, type: 'O2', label: 'O₂', rot: t * 0.9 },
      { x: 650, y: 760, type: 'N2', label: 'N₂', rot: -t * 0.7 },
      { x: 500, y: 590, type: 'N2', label: 'N₂', rot: t * 1.1 },
      { x: 230, y: 840, type: 'N2', label: 'N₂', rot: -t * 0.5 },
      { x: 800, y: 860, type: 'O2', label: 'O₂', rot: t * 0.7 }
    ];

    molecules.forEach(m => {
      const floatY = Math.sin(t * 3 + m.x) * 14;
      drawMolecule(ctx, m.x, m.y + floatY, m.label, m.type, m.rot, 1.15);
    });

    // Incoming sunlight streaming down
    for (let i = 0; i < 3; i++) {
      const ax = 350 + i * 190;
      const ay = 450 + ((t * 80 + i * 40) % 70);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax, ay + 45);
      ctx.strokeStyle = PALETTE.sunYellow;
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    // Sam standing on Earth looking up
    drawSam(ctx, WIDTH / 2, 1040, 0.75, {
      eyeState: 'wonder',
      mouthState: 'smile',
      headBob: Math.sin(t * 2) * 4
    });

  } else if (time < 34.53) {
    // ==========================================
    // SCENE 5 (27.44 - 34.53s): Rayleigh Scattering Pinball
    // ==========================================
    const t = time - 27.44;

    ctx.fillStyle = PALETTE.bgLight;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Header Badge
    drawPillBadge(ctx, 'RAYLEIGH SCATTERING! 💥', WIDTH / 2, 335, 0, '#FFD166', PALETTE.outline, 34);

    // Diagram Card
    drawRoundedRect(ctx, 80, 440, 920, 820, 36, '#FFFFFF', true);

    // 1. Red Light passing straight through undisturbed (Y = 530)
    ctx.beginPath();
    ctx.moveTo(120, 530);
    ctx.lineTo(920, 530);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Red straight arrow tip
    ctx.beginPath();
    ctx.moveTo(945, 530);
    ctx.lineTo(910, 510);
    ctx.lineTo(910, 550);
    ctx.closePath();
    ctx.fillStyle = '#EF4444';
    ctx.fill();

    drawPillBadge(ctx, 'Red Wave: Passes Straight Through', 540, 590, 0, '#FEE2E2', '#DC2626', 24);

    // 2. Central Nitrogen Molecule Target (Y = 820)
    const targetX = 570;
    const targetY = 820;

    // Concentric blue scattering shockwaves
    for (let r = 0; r < 3; r++) {
      const radius = ((t * 130 + r * 80) % 200) + 40;
      const alpha = Math.max(0, 1 - radius / 200);
      ctx.beginPath();
      ctx.arc(targetX, targetY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.7})`;
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    // Molecule in center (text upright)
    drawMolecule(ctx, targetX, targetY, 'N₂', 'N2', t * 0.5, 1.35);

    // Short Blue Rays ricocheting outward (constrained to avoid colliding with badges)
    const rayCount = 10;
    for (let i = 0; i < rayCount; i++) {
      const angle = (i * Math.PI * 2) / rayCount + t * 0.8;
      const rayLen = 85 + ((t * 130 + i * 25) % 90);
      const rx = targetX + Math.cos(angle) * rayLen;
      const ry = targetY + Math.sin(angle) * rayLen;

      ctx.beginPath();
      ctx.moveTo(targetX + Math.cos(angle) * 55, targetY + Math.sin(angle) * 55);
      ctx.lineTo(rx, ry);
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Sparkle photon dot
      ctx.beginPath();
      ctx.arc(rx, ry, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#7DD3FC';
      ctx.fill();
    }

    // Auto-padded bottom badge
    drawPillBadge(ctx, 'Blue Light: Scatters Everywhere!', 570, 1075, 0, '#DBEAFE', '#0369A1', 24);

    // Sam observing
    drawSam(ctx, 190, 1030, 0.68, {
      eyeState: 'wonder',
      mouthState: 'smile',
      headBob: Math.sin(t * 2) * 4
    });

  } else if (time < 41.69) {
    // ==========================================
    // SCENE 6 (34.53 - 41.69s): Why Not Violet?
    // ==========================================
    const t = time - 34.53;

    ctx.fillStyle = PALETTE.bgLight;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Header Badge
    drawPillBadge(ctx, 'WHY NOT VIOLET? 👁️', WIDTH / 2, 335, 0, '#FFFFFF', PALETTE.outline, 34);

    // Main Card
    drawRoundedRect(ctx, 80, 440, 920, 820, 36, '#FFFFFF', true);

    // Anatomically Clean Eye Diagram in Center
    const eyeX = WIDTH / 2;
    const eyeY = 630;

    // Eyeball Sclera
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 135, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    // Iris (PERFECTLY CENTERED)
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 72, 0, Math.PI * 2);
    ctx.fillStyle = '#0284C7';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Pupil (PERFECTLY CENTERED)
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 35, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // Glint highlight
    ctx.beginPath();
    ctx.arc(eyeX - 14, eyeY - 14, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Photoreceptor Cone Sensitivity Box below
    drawRoundedRect(ctx, 120, 840, 840, 240, 26, '#F1F5F9', true);

    ctx.fillStyle = PALETTE.outline;
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('HUMAN EYE COLOR SENSITIVITY:', 160, 880);

    // Blue Sensitivity Bar (High - 88%)
    drawRoundedRect(ctx, 160, 915, 90, 42, 12, '#0284C7', false);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BLUE', 205, 936);

    drawRoundedRect(ctx, 270, 915, 340, 42, 12, '#E2E8F0', false);
    drawRoundedRect(ctx, 270, 915, 300, 42, 12, '#0284C7', false);
    ctx.fillStyle = '#0369A1';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('88% (Peak Sensitivity!)', 630, 936);

    // Violet Sensitivity Bar (Low - 18%)
    drawRoundedRect(ctx, 160, 980, 90, 42, 12, '#8B5CF6', false);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VIOLET', 205, 1001);

    drawRoundedRect(ctx, 270, 980, 340, 42, 12, '#E2E8F0', false);
    drawRoundedRect(ctx, 270, 980, 65, 42, 12, '#8B5CF6', false);
    ctx.fillStyle = '#6D28D9';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('18% (Weak Signal)', 630, 1001);

  } else if (time < 49.88) {
    // ==========================================
    // SCENE 7 (41.69 - 49.88s): Sunset Horizon
    // ==========================================
    const t = time - 41.69;

    // Rich Sunset Sky Gradient across entire frame
    const sunsetGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sunsetGrad.addColorStop(0, '#1E1B4B');   // Deep twilight indigo
    sunsetGrad.addColorStop(0.25, '#581C87');// Rich purple
    sunsetGrad.addColorStop(0.45, '#BE185D');// Magenta
    sunsetGrad.addColorStop(0.65, '#EA580C');// Fiery orange
    sunsetGrad.addColorStop(0.85, '#FBBF24');// Golden glow
    sunsetGrad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = sunsetGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Header Badge
    drawPillBadge(ctx, 'SUNSETS: BLUE SCATTERS AWAY! 🌅', WIDTH / 2, 335, 0, '#FFFFFF', PALETTE.outline, 32);

    // Giant Glowing Sunset Sun sinking behind horizon
    const sunY = 880 + Math.min(80, t * 10);
    ctx.beginPath();
    ctx.arc(WIDTH / 2, sunY, 180, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();

    // Rolling Green Hill Horizon at bottom
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 1800, 850, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();

    // Sam admiring sunset in silhouette/glow
    drawSam(ctx, WIDTH / 2 - 140, 1020, 0.78, {
      eyeState: 'happy',
      mouthState: 'smile',
      headBob: Math.sin(t * 1.5) * 3
    });

  } else {
    // ==========================================
    // SCENE 8 (49.88 - 56.95s): Outro & Loop Hook
    // ==========================================
    const t = time - 49.88;

    // Cheerful Blue Daytime Sky background
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    skyGrad.addColorStop(0, '#0284C7');
    skyGrad.addColorStop(0.6, '#38BDF8');
    skyGrad.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top Loop Hook Pill
    drawPillBadge(ctx, 'WHY IS SPACE PITCH BLACK? 🚀', WIDTH / 2, 335, 0, '#FFD166', PALETTE.outline, 32);

    // Radiant Sun in top right corner
    drawSun(ctx, WIDTH - 160, 480, 75, t);

    // Cartoon Clouds
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(220, 520, 45, 0, Math.PI * 2);
    ctx.arc(270, 500, 60, 0, Math.PI * 2);
    ctx.arc(320, 520, 45, 0, Math.PI * 2);
    ctx.fill();

    // Green grassy hill at bottom
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 1820, 880, 0, Math.PI * 2);
    ctx.fillStyle = '#15803D';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Sam waving cheerfully in upper center (Rule 26: clear of subscribe button)
    drawSam(ctx, WIDTH / 2, 660, 0.85, {
      eyeState: 'happy',
      mouthState: 'smile',
      headBob: Math.sin(t * 4) * 5,
      waving: true
    });

    // YouTube Subscribe Button Pill placed at the bottom of all content (Rule 26)
    const btnPulse = Math.sin(t * 5) * 4;
    drawRoundedRect(ctx, WIDTH / 2 - 240 - btnPulse / 2, 1080 - btnPulse / 2, 480 + btnPulse, 96 + btnPulse, 48, '#FF0000', true);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUBSCRIBE 🔔', WIDTH / 2, 1128);
  }

  // Draw Captions (Strictly inside safe bounds)
  drawCaptions(ctx, time);

  return canvas;
}

module.exports = {
  WIDTH,
  HEIGHT,
  renderFrame,
  drawTitleBadge
};
