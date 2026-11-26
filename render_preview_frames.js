const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

// Dimensions
const WIDTH = 1080;
const HEIGHT = 1920;

// Safe margins:
// Left: 90, Right: 990, Top: 240, Bottom: 1490
// Captions at y ~ 1380-1440

const PALETTE = {
  bg: '#FAF6EE',
  bgAccent: '#F3EDE2',
  boardWood: '#D4A373',
  boardShadow: '#BC8A5F',
  outline: '#2B2D42',
  strokeWidth: 8,
  
  // Ollie
  onionBody: '#ECA842',
  onionShadow: '#DC932E',
  onionTip: '#8CB369',
  glove: '#E74C3C',
  gloveShade: '#C0392B',
  gloveCuff: '#FFFFFF',
  
  // Sam
  skin: '#FDD9B5',
  skinShade: '#F4C095',
  shirt: '#2A9D8F',
  apron: '#FFFFFF',
  apronShade: '#E2E8F0',
  cheeks: '#F07167',
  
  // Chemicals & FX
  chemBlue: '#3A86FF',
  chemOrange: '#FB5607',
  gasGreen: 'rgba(82, 183, 136, 0.75)',
  tearBlue: '#48CAE4',
  sparkYellow: '#FFD166',
  brainPink: '#FFAFCC',
  brainShadow: '#FF85A1'
};

// Global captions loaded from json
const captions = JSON.parse(fs.readFileSync('global_captions.json', 'utf8'));

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke) {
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
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// Draw Ollie the cartoon onion
function drawOllie(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    glovePose = 'ready', // 'ready', 'wave', 'rest'
    bob = 0,
    gloveBob = 0,
    smirkAngle = 0,
    eyeState = 'smug', // 'smug', 'blink', 'wink'
    tears = 0
  } = opts;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);

  // Sprout / green top
  ctx.beginPath();
  ctx.moveTo(-15, -120);
  ctx.quadraticCurveTo(-25, -165, -5, -195);
  ctx.quadraticCurveTo(5, -165, 0, -125);
  ctx.closePath();
  ctx.fillStyle = PALETTE.onionTip;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -125);
  ctx.quadraticCurveTo(15, -170, 30, -185);
  ctx.quadraticCurveTo(20, -150, 15, -120);
  ctx.closePath();
  ctx.fillStyle = '#A3C97E';
  ctx.fill();
  ctx.stroke();

  // Main round onion body
  ctx.beginPath();
  ctx.moveTo(0, -125);
  ctx.bezierCurveTo(-110, -120, -145, -20, -140, 45);
  ctx.bezierCurveTo(-135, 110, -80, 145, 0, 145);
  ctx.bezierCurveTo(80, 145, 135, 110, 140, 45);
  ctx.bezierCurveTo(145, -20, 110, -120, 0, -125);
  ctx.closePath();

  ctx.fillStyle = PALETTE.onionBody;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Onion skin curved lines
  ctx.beginPath();
  ctx.arc(-40, 15, 95, 0.6 * Math.PI, 1.4 * Math.PI);
  ctx.strokeStyle = PALETTE.onionShadow;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(40, 15, 95, -0.4 * Math.PI, 0.4 * Math.PI);
  ctx.stroke();

  // Cheeks blush
  ctx.beginPath();
  ctx.arc(-65, 30, 18, 0, Math.PI * 2);
  ctx.arc(65, 30, 18, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240, 113, 103, 0.4)';
  ctx.fill();

  // Smug eyes
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'smug') {
    // Left eye smug half-closed arch
    ctx.beginPath();
    ctx.arc(-45, 0, 22, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    // Pupil
    ctx.beginPath();
    ctx.arc(-45, -2, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // Right eye smug half-closed arch
    ctx.beginPath();
    ctx.arc(45, 0, 22, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(45, -2, 7, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrows
    ctx.beginPath();
    ctx.arc(-45, -15, 20, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(45, -18, 20, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'wink') {
    // Left eye normal happy arc
    ctx.beginPath();
    ctx.arc(-45, 0, 20, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-45, -2, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // Right eye winking flat line / playful wink
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(60, 0);
    ctx.stroke();
  }

  // Smug mouth smirk
  ctx.beginPath();
  ctx.moveTo(-15, 38);
  ctx.quadraticCurveTo(8, 48 + smirkAngle, 30, 32);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 6;
  ctx.stroke();
  // Smirk corner tick
  ctx.beginPath();
  ctx.moveTo(27, 28);
  ctx.lineTo(34, 35);
  ctx.stroke();

  // Boxing gloves
  function drawGlove(gx, gy, gAngle, flip = false) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(gAngle);
    if (flip) ctx.scale(-1, 1);

    // Cuff
    drawRoundedRect(ctx, -20, 25, 40, 18, 6, PALETTE.gloveCuff, true);

    // Main glove round body
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.glove;
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    // Thumb
    ctx.beginPath();
    ctx.arc(24, -10, 16, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.glove;
    ctx.fill();
    ctx.stroke();

    // White shine highlight
    ctx.beginPath();
    ctx.arc(-10, -12, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();

    ctx.restore();
  }

  if (glovePose === 'ready') {
    // Bobbing boxing stance
    const gBobL = Math.sin(gloveBob) * 12;
    const gBobR = Math.cos(gloveBob) * 12;
    drawGlove(-125, 30 + gBobL, -0.3, false);
    drawGlove(125, 20 + gBobR, 0.3, true);
  } else if (glovePose === 'wave') {
    // Left glove on hip, right glove waving
    drawGlove(-115, 65, 0.2, false);
    const waveAngle = Math.sin(gloveBob * 2) * 0.35 + 0.2;
    drawGlove(130, -30, waveAngle, true);
  } else {
    // Rest pose
    drawGlove(-110, 75, -0.1, false);
    drawGlove(110, 75, 0.1, true);
  }

  ctx.restore();
}

// Draw Sam the friendly cartoon cook
function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    eyeState = 'normal', // 'normal', 'watering', 'stinging', 'crying', 'smile_clean'
    mouthState = 'smile', // 'smile', 'open', 'grin'
    tearAmount = 0,
    headBob = 0,
    wipeProgress = 0,
    holdingKnife = false
  } = opts;

  ctx.save();
  ctx.translate(x, y + headBob);
  ctx.scale(scale, scale);

  // Body & Teal Chef Coat
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, PALETTE.shirt, true);

  // White Apron
  ctx.beginPath();
  ctx.moveTo(-75, 180);
  ctx.lineTo(75, 180);
  ctx.lineTo(95, 370);
  ctx.lineTo(-95, 370);
  ctx.closePath();
  ctx.fillStyle = PALETTE.apron;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Apron straps
  ctx.beginPath();
  ctx.moveTo(-50, 180);
  ctx.lineTo(-70, 240);
  ctx.moveTo(50, 180);
  ctx.lineTo(70, 240);
  ctx.strokeStyle = PALETTE.apronShade;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Round Head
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

  // Chef Toque / Cap
  ctx.beginPath();
  ctx.arc(-60, -110, 50, 0, Math.PI * 2);
  ctx.arc(0, -135, 60, 0, Math.PI * 2);
  ctx.arc(60, -110, 50, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.apron;
  ctx.fill();

  // Toque band
  drawRoundedRect(ctx, -100, -85, 200, 50, 15, PALETTE.apron, true);
  // Shaded puffs outline
  ctx.beginPath();
  ctx.arc(-60, -110, 50, 0.7 * Math.PI, 1.8 * Math.PI);
  ctx.arc(0, -135, 60, 1.1 * Math.PI, 1.9 * Math.PI);
  ctx.arc(60, -110, 50, 1.2 * Math.PI, 2.3 * Math.PI);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Cheek blush
  ctx.beginPath();
  ctx.arc(-60, 55, 22, 0, Math.PI * 2);
  ctx.arc(60, 55, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240, 113, 103, 0.35)';
  ctx.fill();

  // Eyes
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'normal') {
    // Friendly round dot eyes with shiny glint
    ctx.beginPath();
    ctx.arc(-42, 20, 14, 0, Math.PI * 2);
    ctx.arc(42, 20, 14, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-46, 16, 5, 0, Math.PI * 2);
    ctx.arc(38, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Friendly soft curved eyebrows
    ctx.beginPath();
    ctx.arc(-42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.arc(42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'watering') {
    // Eyes with shimmering teardrop glints
    ctx.beginPath();
    ctx.arc(-42, 20, 14, 0, Math.PI * 2);
    ctx.arc(42, 20, 14, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // Shimmer water droplets forming in corners
    ctx.beginPath();
    ctx.arc(-26, 28, 9, 0, Math.PI * 2);
    ctx.arc(58, 28, 9, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.tearBlue;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-42, -2, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.arc(42, -2, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'stinging') {
    // Squinting stinging eyes >_<
    ctx.beginPath();
    ctx.moveTo(-58, 12);
    ctx.lineTo(-42, 24);
    ctx.lineTo(-58, 36);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(58, 12);
    ctx.lineTo(42, 24);
    ctx.lineTo(58, 36);
    ctx.stroke();

    // Eyebrows furrowed
    ctx.beginPath();
    ctx.moveTo(-60, 2);
    ctx.lineTo(-30, 12);
    ctx.moveTo(60, 2);
    ctx.lineTo(30, 12);
    ctx.stroke();
  } else if (eyeState === 'crying') {
    // Big tear drops streaming
    ctx.beginPath();
    ctx.arc(-42, 18, 15, 0, Math.PI * 2);
    ctx.arc(42, 18, 15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // Tears streaming down
    for (let i = 0; i < 2; i++) {
      const tx = i === 0 ? -42 : 42;
      const tLen = 40 + tearAmount * 30;
      ctx.beginPath();
      ctx.moveTo(tx - 8, 30);
      ctx.lineTo(tx + 8, 30);
      ctx.lineTo(tx + 12, 30 + tLen);
      ctx.arc(tx, 30 + tLen, 12, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = PALETTE.tearBlue;
      ctx.fill();
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  } else if (eyeState === 'smile_clean') {
    // Happy smiling closed eyes ^_^
    ctx.beginPath();
    ctx.arc(-42, 28, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.arc(42, 28, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-42, 5, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.arc(42, 5, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  }

  // Mouth
  if (mouthState === 'smile') {
    ctx.beginPath();
    ctx.arc(0, 60, 24, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
  } else if (mouthState === 'grin') {
    ctx.beginPath();
    ctx.arc(0, 58, 28, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#E74C3C';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
  } else if (mouthState === 'open') {
    ctx.beginPath();
    ctx.ellipse(0, 70, 16, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#C0392B';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // Hands & Knife
  if (holdingKnife) {
    // Left hand resting, right hand holding chef knife
    drawRoundedRect(ctx, -140, 220, 45, 45, 20, PALETTE.skin, true);

    // Knife handle in hand
    ctx.save();
    ctx.translate(130, 210);
    ctx.rotate(0.4);
    drawRoundedRect(ctx, -15, -40, 30, 60, 8, '#5C4033', true);
    // Blade
    ctx.beginPath();
    ctx.moveTo(-12, -40);
    ctx.lineTo(-12, -160);
    ctx.quadraticCurveTo(25, -130, 18, -40);
    ctx.closePath();
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    drawRoundedRect(ctx, 110, 220, 45, 45, 20, PALETTE.skin, true);
  } else if (wipeProgress > 0) {
    // Raising hand with kitchen towel to wipe eyes
    const wy = 120 - wipeProgress * 80;
    ctx.save();
    ctx.translate(40, wy);
    drawRoundedRect(ctx, -30, -20, 60, 70, 15, '#FFFFFF', true); // towel
    drawRoundedRect(ctx, -15, 10, 40, 40, 18, PALETTE.skin, true); // hand
    ctx.restore();
  }

  ctx.restore();
}

// Draw burned-in word-by-word highlighted captions
function drawCaptions(ctx, time) {
  // Find active caption card
  const activeCard = captions.find(c => time >= c.start && time < c.end);
  if (!activeCard) return;

  const lines = activeCard.lines;
  const words = activeCard.words;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Base font size
  const fontSize = 46;
  ctx.font = `bold ${fontSize}px "Segoe UI", Arial, sans-serif`;

  const startY = lines.length === 1 ? 1410 : 1380;
  const lineHeight = 55;

  lines.forEach((lineText, lineIdx) => {
    const lineY = startY + lineIdx * lineHeight;
    const lineWordsList = lineText.split(' ');

    // Measure total line width to position words individually
    const wordWidths = lineWordsList.map(w => ctx.measureText(w).width);
    const spaceWidth = ctx.measureText(' ').width;
    const totalLineWidth = wordWidths.reduce((a, b) => a + b, 0) + (lineWordsList.length - 1) * spaceWidth;

    let currentX = (WIDTH / 2) - (totalLineWidth / 2);

    lineWordsList.forEach((wText, wIdx) => {
      const wWidth = wordWidths[wIdx];
      const wordCenterX = currentX + wWidth / 2;

      // Find matching word timestamp
      // Strip punctuation for matching
      const cleanW = wText.replace(/[^\w]/g, '').toLowerCase();
      const matchWordObj = words.find(w => w.text.replace(/[^\w]/g, '').toLowerCase() === cleanW);

      const isActive = matchWordObj && (time >= matchWordObj.start && time < matchWordObj.end);

      // Outline
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#1E1E24';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeText(wText, wordCenterX, lineY);

      // Fill
      if (isActive) {
        ctx.fillStyle = '#FFD166'; // Vibrant yellow highlight
      } else {
        ctx.fillStyle = '#FFFFFF'; // Clean white
      }
      ctx.fillText(wText, wordCenterX, lineY);

      currentX += wWidth + spaceWidth;
    });
  });

  ctx.restore();
}

// Export preview frame renderer
function renderFrame(time) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Soft subtle kitchen background accent
  ctx.fillStyle = PALETTE.bgAccent;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, 750, 480, 0, Math.PI * 2);
  ctx.fill();

  // Scene determination
  if (time < 6.0) {
    // SCENE 1 (0.0 - 6.0s): Sam and Ollie at cutting board
    const t = time;
    // Cutting board
    drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
    drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

    // Sam behind board
    const samWater = t > 2.5 ? (t - 2.5) / 3.5 : 0;
    drawSam(ctx, 540, 680, 0.95, {
      eyeState: samWater > 0 ? 'watering' : 'normal',
      holdingKnife: true,
      headBob: Math.sin(t * 3) * 4
    });

    // Ollie in front of cutting board
    drawOllie(ctx, 540, 980, 0.95, {
      glovePose: 'ready',
      bob: Math.sin(t * 7) * 8,
      gloveBob: t * 8,
      eyeState: 'smug'
    });
  } else if (time < 13.5) {
    // SCENE 2 (6.0 - 13.5s): Cutaway of onion cells with blue and orange dots
    const t = time - 6.0;

    // Outer onion cutaway container
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 820, 380, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    // 3x3 Grid of 9 large cells
    const gridSize = 3;
    const cellSize = 170;
    const startX = (WIDTH / 2) - (gridSize * cellSize) / 2;
    const startY = 820 - (gridSize * cellSize) / 2;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cx = startX + c * cellSize;
        const cy = startY + r * cellSize;

        // Cell boundary
        drawRoundedRect(ctx, cx + 8, cy + 8, cellSize - 16, cellSize - 16, 20, '#FDFBF7', true);

        // Gentle floating vibration
        const floatB = Math.sin(t * 3 + r + c) * 3;
        const floatO = Math.cos(t * 3 + r + c) * 3;

        // Blue dot in top-left corner
        ctx.beginPath();
        ctx.arc(cx + 42 + floatB, cy + 42 + floatB, 18, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.chemBlue;
        ctx.fill();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 4;
        ctx.stroke();
        // Dot glint
        ctx.beginPath();
        ctx.arc(cx + 38 + floatB, cy + 38 + floatB, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        // Orange dot in bottom-right corner
        ctx.beginPath();
        ctx.arc(cx + cellSize - 42 + floatO, cy + cellSize - 42 + floatO, 18, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.chemOrange;
        ctx.fill();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 4;
        ctx.stroke();
        // Dot glint
        ctx.beginPath();
        ctx.arc(cx + cellSize - 46 + floatO, cy + cellSize - 46 + floatO, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
    }
  } else if (time < 20.0) {
    // SCENE 3 (13.5 - 20.0s): Knife slices, cells pop open, dots mix with spark
    const t = time - 13.5;

    // Onion cutaway background
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 820, 380, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    const sliced = t > 2.0;
    const mixProgress = Math.min(1.0, Math.max(0.0, (t - 2.2) / 2.0));

    // Cells
    const gridSize = 3;
    const cellSize = 170;
    const startX = (WIDTH / 2) - (gridSize * cellSize) / 2;
    const startY = 820 - (gridSize * cellSize) / 2;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cx = startX + c * cellSize;
        const cy = startY + r * cellSize;

        // If sliced, cells pop open with expansion
        const popScale = sliced ? 1.05 + Math.sin(mixProgress * Math.PI) * 0.08 : 1.0;
        ctx.save();
        ctx.translate(cx + cellSize / 2, cy + cellSize / 2);
        ctx.scale(popScale, popScale);

        drawRoundedRect(ctx, -cellSize / 2 + 8, -cellSize / 2 + 8, cellSize - 16, cellSize - 16, 20, '#FDFBF7', true);

        if (!sliced) {
          // Kept apart
          ctx.beginPath();
          ctx.arc(-40, -40, 18, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.chemBlue;
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(40, 40, 18, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.chemOrange;
          ctx.fill();
          ctx.stroke();
        } else {
          // Dots rush to center and mix!
          const bx = -40 * (1 - mixProgress);
          const by = -40 * (1 - mixProgress);
          const ox = 40 * (1 - mixProgress);
          const oy = 40 * (1 - mixProgress);

          if (mixProgress < 0.9) {
            ctx.beginPath();
            ctx.arc(bx, by, 18, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.chemBlue;
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(ox, oy, 18, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.chemOrange;
            ctx.fill();
            ctx.stroke();
          }

          // Merge spark in center
          if (mixProgress > 0.4) {
            // Spark star
            const sSize = 25 * Math.sin(mixProgress * Math.PI);
            ctx.beginPath();
            ctx.arc(0, 0, sSize, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.sparkYellow;
            ctx.fill();
            ctx.stroke();

            // Mixed green droplet
            ctx.beginPath();
            ctx.arc(0, 0, 18 * mixProgress, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.gasGreen;
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // Chef knife slicing diagonally
    const knifeProgress = Math.min(1.0, t / 2.2);
    const kx = 1000 - knifeProgress * 700;
    const ky = 350 + knifeProgress * 750;

    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(-0.65);
    // Handle
    drawRoundedRect(ctx, 180, -25, 120, 50, 15, '#5C4033', true);
    // Silver blade
    ctx.beginPath();
    ctx.moveTo(180, -35);
    ctx.lineTo(-240, -35);
    ctx.quadraticCurveTo(-260, 20, -220, 35);
    ctx.lineTo(180, 35);
    ctx.closePath();
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();
    // Blade highlight
    ctx.beginPath();
    ctx.moveTo(160, -20);
    ctx.lineTo(-210, -20);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  } else if (time < 26.5) {
    // SCENE 4 (20.0 - 26.5s): Soft green wisps of gas rise toward Sam's face
    const t = time - 20.0;

    // Cutting board & Ollie at bottom
    drawRoundedRect(ctx, 160, 1020, 760, 200, 35, PALETTE.boardWood, true);
    drawOllie(ctx, 360, 1000, 0.85, { glovePose: 'rest', bob: Math.sin(t * 4) * 5 });

    // Sam's face looking down, eyes stinging
    drawSam(ctx, 720, 560, 0.9, {
      eyeState: t > 1.5 ? 'stinging' : 'watering',
      mouthState: 'smile',
      headBob: Math.sin(t * 3) * 4
    });

    // Soft green wisps rising from Ollie to Sam
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.8;
      const progress = ((t + delay) % 3.0) / 3.0;
      const wy = 950 - progress * 450;
      const wx = 380 + progress * 340 + Math.sin(progress * 6 + i) * 35;
      const wRadius = 35 + progress * 25;

      ctx.beginPath();
      ctx.arc(wx, wy, wRadius, 0, Math.PI * 2);
      ctx.arc(wx + 25, wy - 10, wRadius * 0.75, 0, Math.PI * 2);
      ctx.arc(wx - 20, wy + 10, wRadius * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.gasGreen;
      ctx.fill();
    }
    ctx.restore();
  } else if (time < 33.0) {
    // SCENE 5 (26.5 - 33.0s): Close-up of Sam's eye, alert arrow to cartoon brain
    const t = time - 26.5;

    // Left: Close-up of Sam's eye
    ctx.save();
    ctx.translate(280, 780);
    // Sclera / eye
    ctx.beginPath();
    ctx.ellipse(0, 0, 140, 95, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    // Iris & Pupil
    ctx.beginPath();
    ctx.arc(15, 0, 52, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.shirt;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(15, 0, 28, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();
    // Catchlight
    ctx.beginPath();
    ctx.arc(5, -10, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Stinging spark / alert near eye
    const stingFlash = Math.sin(t * 8) > 0;
    if (stingFlash) {
      ctx.beginPath();
      ctx.arc(135, -25, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#E74C3C';
      ctx.fill();
    }
    ctx.restore();

    // Animated Alert Arrow traveling to brain
    ctx.save();
    const arrowProgress = Math.min(1.0, t / 1.5);
    const arrowLen = 220 * arrowProgress;
    ctx.beginPath();
    ctx.moveTo(440, 780);
    ctx.lineTo(440 + arrowLen, 780);
    ctx.strokeStyle = '#E74C3C';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.setLineDash([20, 15]);
    ctx.lineDashOffset = -t * 60;
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead
    if (arrowProgress > 0.8) {
      ctx.beginPath();
      ctx.moveTo(660, 755);
      ctx.lineTo(690, 780);
      ctx.lineTo(660, 805);
      ctx.closePath();
      ctx.fillStyle = '#E74C3C';
      ctx.fill();
    }
    ctx.restore();

    // Right: Friendly Cartoon Brain
    ctx.save();
    ctx.translate(800, 780);
    const brainBob = Math.sin(t * 5) * 6;
    ctx.translate(0, brainBob);

    // Brain lobes
    ctx.beginPath();
    ctx.arc(-45, -35, 45, 0, Math.PI * 2);
    ctx.arc(45, -35, 45, 0, Math.PI * 2);
    ctx.arc(-65, 15, 40, 0, Math.PI * 2);
    ctx.arc(65, 15, 40, 0, Math.PI * 2);
    ctx.arc(0, 30, 48, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.brainPink;
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    // Cute brain face
    ctx.beginPath();
    ctx.arc(-22, 15, 7, 0, Math.PI * 2);
    ctx.arc(22, 15, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 30, 10, 0, Math.PI);
    ctx.stroke();

    // Exclamation mark bubble
    if (t > 1.0) {
      const bScale = Math.min(1.0, (t - 1.0) * 3);
      ctx.save();
      ctx.translate(0, -130);
      ctx.scale(bScale, bScale);
      drawRoundedRect(ctx, -38, -38, 76, 76, 38, '#FFFFFF', true);
      ctx.fillStyle = '#E74C3C';
      ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 2);
      ctx.restore();
    }
    ctx.restore();
  } else if (time < 41.5) {
    // SCENE 6 (33.0 - 41.5s): Tears wash gas away, Sam wipes eyes and smiles
    const t = time - 33.0;

    const isWiping = t > 3.0 && t < 6.0;
    const isClean = t >= 5.5;

    drawSam(ctx, 540, 750, 1.15, {
      eyeState: isClean ? 'smile_clean' : (isWiping ? 'stinging' : 'crying'),
      mouthState: isClean ? 'grin' : 'smile',
      tearAmount: Math.min(1.0, t / 2.0),
      wipeProgress: isWiping ? Math.sin((t - 3.0) / 3.0 * Math.PI) : 0,
      headBob: Math.sin(t * 3) * 4
    });

    // Dissolving green gas washed away by water sparkles
    if (t < 4.0) {
      const dissolve = 1.0 - t / 4.0;
      ctx.fillStyle = `rgba(82, 183, 136, ${dissolve * 0.5})`;
      ctx.beginPath();
      ctx.arc(420, 680, 50 * dissolve, 0, Math.PI * 2);
      ctx.arc(660, 680, 50 * dissolve, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (time < 51.5) {
    // SCENE 7 (41.5 - 51.5s): Three simple icons: sharp knife, fridge with onion, small fan
    const t = time - 41.5;

    // Sub-steps for the 3 tips:
    // Tip 1: 0 - 3.2s (Sharp knife)
    // Tip 2: 3.2 - 6.5s (Chilled onion in fridge)
    // Tip 3: 6.5 - 10.0s (Fresh air fan)

    if (t < 3.2) {
      // TIP 1: Sharp Knife
      const knifeScale = Math.min(1.0, t * 2.5);
      ctx.save();
      ctx.translate(540, 780);
      ctx.scale(knifeScale, knifeScale);

      // Icon badge pedestal
      drawRoundedRect(ctx, -240, -240, 480, 480, 60, '#FFFFFF', true);

      // Gleaming Sharp Chef Knife
      ctx.save();
      ctx.rotate(-0.35);
      drawRoundedRect(ctx, 40, -25, 120, 50, 15, '#5C4033', true); // handle
      ctx.beginPath();
      ctx.moveTo(40, -35);
      ctx.lineTo(-180, -35);
      ctx.quadraticCurveTo(-220, 15, -170, 35);
      ctx.lineTo(40, 35);
      ctx.closePath();
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = PALETTE.strokeWidth;
      ctx.stroke();

      // Gleaming sparkle on edge
      const sp = Math.sin(t * 6);
      if (sp > 0) {
        ctx.beginPath();
        ctx.arc(-160, 35, 18 * sp, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.sparkYellow;
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    } else if (t < 6.5) {
      // TIP 2: Fridge with Onion inside
      const fridgeScale = Math.min(1.0, (t - 3.2) * 2.5);
      ctx.save();
      ctx.translate(540, 780);
      ctx.scale(fridgeScale, fridgeScale);

      drawRoundedRect(ctx, -240, -240, 480, 480, 60, '#FFFFFF', true);

      // Cute Fridge
      drawRoundedRect(ctx, -140, -180, 280, 360, 30, '#E0F2FE', true);
      // Freezer line
      ctx.beginPath();
      ctx.moveTo(-140, -60);
      ctx.lineTo(140, -60);
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 6;
      ctx.stroke();
      // Handle
      drawRoundedRect(ctx, 100, -140, 16, 50, 8, PALETTE.shirt, true);
      drawRoundedRect(ctx, 100, -30, 16, 70, 8, PALETTE.shirt, true);

      // Ollie chilling happily inside
      drawOllie(ctx, 0, 50, 0.55, { glovePose: 'rest', eyeState: 'smug' });

      // Frost snowflakes
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-80, -120); ctx.lineTo(-60, -120);
      ctx.moveTo(-70, -130); ctx.lineTo(-70, -110);
      ctx.stroke();
      ctx.restore();
    } else {
      // TIP 3: Small Fresh Air Fan
      const fanScale = Math.min(1.0, (t - 6.5) * 2.5);
      ctx.save();
      ctx.translate(540, 780);
      ctx.scale(fanScale, fanScale);

      drawRoundedRect(ctx, -240, -240, 480, 480, 60, '#FFFFFF', true);

      // Fan base & pole
      drawRoundedRect(ctx, -80, 150, 160, 40, 20, PALETTE.shirt, true);
      drawRoundedRect(ctx, -15, 60, 30, 100, 10, PALETTE.shirt, true);

      // Fan head outer cage
      ctx.beginPath();
      ctx.arc(0, -30, 120, 0, Math.PI * 2);
      ctx.fillStyle = '#E0F2FE';
      ctx.fill();
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = PALETTE.strokeWidth;
      ctx.stroke();

      // Spinning fan blades
      ctx.save();
      ctx.translate(0, -30);
      ctx.rotate(t * 15);
      for (let b = 0; b < 3; b++) {
        ctx.rotate((2 * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, -45, 25, 45, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.shirt;
        ctx.fill();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.restore();

      // Gentle breeze wind lines
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const bOff = Math.sin(t * 6) * 15;
      ctx.beginPath();
      ctx.moveTo(140, -60);
      ctx.quadraticCurveTo(180 + bOff, -70, 220, -50);
      ctx.moveTo(140, -10);
      ctx.quadraticCurveTo(190 + bOff, -10, 230, 10);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // SCENE 8 (51.5 - 58.0s): Ollie smirks and waves, seamless loop return
    const t = time - 51.5;

    // Cutting board
    drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
    drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

    // Ollie proudly smirking and waving
    const isWaving = t < 5.0;
    drawOllie(ctx, 540, 980, 0.95, {
      glovePose: isWaving ? 'wave' : 'ready',
      bob: Math.sin(t * 5) * 6,
      gloveBob: t * 5,
      eyeState: t > 2.0 && t < 4.0 ? 'wink' : 'smug'
    });

    // In the last 1.5 seconds, Sam smoothly reappears behind the board for the seamless loop!
    if (t > 3.5) {
      const samAlpha = Math.min(1.0, (t - 3.5) / 1.5);
      ctx.save();
      ctx.globalAlpha = samAlpha;
      drawSam(ctx, 540, 680, 0.95, {
        eyeState: 'normal',
        holdingKnife: true,
        headBob: 0
      });
      ctx.restore();
    }
  }

  // Draw Burned-in Captions
  drawCaptions(ctx, time);

  return canvas;
}

// Generate preview images for verification
const previewTimes = [
  { name: 'scene1_start', t: 0.5 },
  { name: 'scene1_mid', t: 3.0 },
  { name: 'scene2_cells', t: 9.0 },
  { name: 'scene3_slice', t: 15.5 },
  { name: 'scene3_mix', t: 18.0 },
  { name: 'scene4_gas', t: 23.5 },
  { name: 'scene5_brain', t: 30.0 },
  { name: 'scene6_smile', t: 38.5 },
  { name: 'scene7_knife', t: 43.5 },
  { name: 'scene7_fridge', t: 46.5 },
  { name: 'scene7_fan', t: 49.5 },
  { name: 'scene8_loop', t: 56.5 }
];

fs.mkdirSync('preview_frames', { recursive: true });

previewTimes.forEach(p => {
  const canvas = renderFrame(p.t);
  fs.writeFileSync(path.join('preview_frames', `${p.name}.png`), canvas.toBuffer('image/png'));
  console.log(`Saved preview: ${p.name}.png at t=${p.t}s`);
});
