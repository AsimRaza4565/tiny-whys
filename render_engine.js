const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');

const WIDTH = 1080;
const HEIGHT = 1920;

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

const CAPTIONS_FILE = fs.existsSync('captions_video_1.json') ? 'captions_video_1.json' : 'global_captions.json';
const captions = JSON.parse(fs.readFileSync(CAPTIONS_FILE, 'utf8'));

// Strict Pre-flight Subtitle Topic Verification Gate
const sampleSubtitles = captions.slice(0, 5).map(c => c.lines.join(' ')).join(' ').toLowerCase();
if (!sampleSubtitles.includes('onion') && !sampleSubtitles.includes('cry')) {
  throw new Error(`CRITICAL SUBTITLE MISMATCH: Captions do not match Onion video topic! Found: "${sampleSubtitles}"`);
}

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

function drawFirstScreenTitle(ctx, x, y, alpha = 1.0) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const titleLines = [
    'WHY DO ONIONS',
    'MAKE YOU CRY? 🧅'
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Badge background for high readability
  const badgeW = 760;
  const badgeH = 175;
  const badgeX = x - badgeW / 2;
  const badgeY = y - badgeH / 2;

  // Drop shadow
  ctx.fillStyle = 'rgba(31, 42, 68, 0.22)';
  drawRoundedRect(ctx, badgeX + 8, badgeY + 12, badgeW, badgeH, 28, 'rgba(31, 42, 68, 0.22)', false);

  // Vibrant warm badge
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 28, '#FFC93C', true);

  // Text inside badge
  ctx.font = '900 56px system-ui, -apple-system, sans-serif';

  // Line 1
  ctx.strokeStyle = '#1F2A44';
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

function drawSharpKnife(ctx, x, y, angle, scale = 1.0, withGlint = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Wooden handle
  drawRoundedRect(ctx, 45, -22, 125, 44, 12, '#5C4033', true);
  // Brass rivets on handle
  ctx.beginPath();
  ctx.arc(80, 0, 4, 0, Math.PI * 2);
  ctx.arc(125, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ECA842';
  ctx.fill();

  // Metal bolster
  drawRoundedRect(ctx, 35, -25, 12, 50, 4, '#94A3B8', true);

  // Sharp pointed Chef Blade
  ctx.beginPath();
  ctx.moveTo(35, -24);
  ctx.lineTo(-170, -24); // Spine
  ctx.quadraticCurveTo(-220, -10, -230, 20); // Sharp pointed tip
  ctx.lineTo(-140, 24); // Curved belly
  ctx.lineTo(35, 24);   // Heel
  ctx.closePath();
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Razor edge highlight line
  ctx.beginPath();
  ctx.moveTo(25, 15);
  ctx.lineTo(-150, 15);
  ctx.lineTo(-215, 12);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Sparkle on the sharp tip
  if (withGlint) {
    ctx.save();
    ctx.translate(-225, 15);
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(0, 18);
    ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
    ctx.strokeStyle = PALETTE.sparkYellow;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawOllie(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    glovePose = 'ready',
    bob = 0,
    gloveBob = 0,
    smirkAngle = 0,
    eyeState = 'smug'
  } = opts;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);

  // Sprout top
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

  // Round onion body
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

  // Onion skin lines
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

  // Eyes
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'smug') {
    ctx.beginPath();
    ctx.arc(-45, 0, 22, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-45, -2, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(45, 0, 22, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(45, -2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-45, -15, 20, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(45, -18, 20, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'wink') {
    ctx.beginPath();
    ctx.arc(-45, 0, 20, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-45, -2, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(60, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-45, -15, 20, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(45, -15, 20, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  }

  // Mouth smirk
  ctx.beginPath();
  ctx.moveTo(-15, 38);
  ctx.quadraticCurveTo(8, 48 + smirkAngle, 30, 32);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 6;
  ctx.stroke();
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

    drawRoundedRect(ctx, -20, 25, 40, 18, 6, PALETTE.gloveCuff, true);

    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.glove;
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(24, -10, 16, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.glove;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-10, -12, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();

    ctx.restore();
  }

  if (glovePose === 'ready') {
    const gBobL = Math.sin(gloveBob) * 12;
    const gBobR = Math.cos(gloveBob) * 12;
    drawGlove(-125, 30 + gBobL, -0.3, false);
    drawGlove(125, 20 + gBobR, 0.3, true);
  } else if (glovePose === 'wave') {
    drawGlove(-115, 65, 0.2, false);
    const waveAngle = Math.sin(gloveBob * 2) * 0.35 + 0.2;
    drawGlove(130, -30, waveAngle, true);
  } else {
    drawGlove(-110, 75, -0.1, false);
    drawGlove(110, 75, 0.1, true);
  }

  ctx.restore();
}

function drawTeardrop(ctx, x, y, scale = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(7, 0, 7, 7);
  ctx.arc(0, 7, 7, 0, Math.PI);
  ctx.quadraticCurveTo(-7, 0, 0, -10);
  ctx.closePath();
  ctx.fillStyle = PALETTE.tearBlue;
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 4;
  ctx.stroke();

  // White highlight on tear
  ctx.beginPath();
  ctx.arc(-2, 5, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
}

function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    eyeState = 'normal',
    mouthState = 'smile',
    tearAmount = 0,
    headBob = 0,
    wipeProgress = 0,
    holdingKnife = false
  } = opts;

  ctx.save();
  ctx.translate(x, y + headBob);
  ctx.scale(scale, scale);

  // Arms at sides
  drawRoundedRect(ctx, -145, 175, 45, 130, 22, PALETTE.shirt, true);
  drawRoundedRect(ctx, 100, 175, 45, 130, 22, PALETTE.shirt, true);
  // Resting hands
  drawRoundedRect(ctx, -145, 280, 45, 45, 22, PALETTE.skin, true);
  drawRoundedRect(ctx, 100, 280, 45, 45, 22, PALETTE.skin, true);

  // Torso / Teal Coat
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

  // Straps
  ctx.beginPath();
  ctx.moveTo(-50, 180);
  ctx.lineTo(-70, 240);
  ctx.moveTo(50, 180);
  ctx.lineTo(70, 240);
  ctx.strokeStyle = PALETTE.apronShade;
  ctx.lineWidth = 6;
  ctx.stroke();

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

  // Chef Toque
  ctx.beginPath();
  ctx.arc(-60, -110, 50, 0, Math.PI * 2);
  ctx.arc(0, -135, 60, 0, Math.PI * 2);
  ctx.arc(60, -110, 50, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.apron;
  ctx.fill();

  drawRoundedRect(ctx, -100, -85, 200, 50, 15, PALETTE.apron, true);
  ctx.beginPath();
  ctx.arc(-60, -110, 50, 0.7 * Math.PI, 1.8 * Math.PI);
  ctx.arc(0, -135, 60, 1.1 * Math.PI, 1.9 * Math.PI);
  ctx.arc(60, -110, 50, 1.2 * Math.PI, 2.3 * Math.PI);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = PALETTE.strokeWidth;
  ctx.stroke();

  // Blush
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

    // Eyebrows drawn as separate paths to prevent connecting line across forehead
    ctx.beginPath();
    ctx.arc(-42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'watering') {
    // Normal black eyes with watery glistening reflections
    ctx.beginPath();
    ctx.arc(-42, 20, 14, 0, Math.PI * 2);
    ctx.arc(42, 20, 14, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    // Watery glint highlight
    ctx.beginPath();
    ctx.arc(-46, 16, 5, 0, Math.PI * 2);
    ctx.arc(38, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Proper cartoon teardrops cleanly positioned below eyes on cheeks (not on pupils!)
    drawTeardrop(ctx, -42, 48, 1.1);
    drawTeardrop(ctx, 42, 48, 1.1);

    // Eyebrows separate paths
    ctx.beginPath();
    ctx.arc(-42, -2, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, -2, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (eyeState === 'stinging') {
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

    ctx.beginPath();
    ctx.moveTo(-60, 2);
    ctx.lineTo(-30, 12);
    ctx.moveTo(60, 2);
    ctx.lineTo(30, 12);
    ctx.stroke();
  } else if (eyeState === 'crying') {
    ctx.beginPath();
    ctx.arc(-42, 18, 15, 0, Math.PI * 2);
    ctx.arc(42, 18, 15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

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
    ctx.beginPath();
    ctx.arc(-42, 28, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, 28, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-42, 5, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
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
  }

  // Knife in hand
  if (holdingKnife) {
    ctx.save();
    ctx.translate(125, 210);
    ctx.rotate(0.35);
    drawRoundedRect(ctx, -14, 0, 28, 65, 8, '#5C4033', true);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-12, -140);
    ctx.quadraticCurveTo(28, -110, 16, 0);
    ctx.closePath();
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    drawRoundedRect(ctx, 105, 220, 45, 45, 20, PALETTE.skin, true);
  } else if (wipeProgress > 0) {
    const handX = 55;
    const handY = 50 - wipeProgress * 30;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(110, 180);
    ctx.quadraticCurveTo(130, handY + 60, handX + 25, handY + 20);
    ctx.lineTo(handX - 10, handY + 20);
    ctx.quadraticCurveTo(80, 210, 80, 230);
    ctx.closePath();
    ctx.fillStyle = PALETTE.shirt;
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    drawRoundedRect(ctx, handX - 35, handY - 25, 70, 70, 16, '#FFFFFF', true);
    drawRoundedRect(ctx, handX - 15, handY + 15, 38, 38, 18, PALETTE.skin, true);
    ctx.restore();
  }

  ctx.restore();
}

function drawCaptions(ctx, time) {
  const activeCard = captions.find(c => time >= c.start && time < c.end);
  if (!activeCard) return;

  const lines = activeCard.lines;
  const words = activeCard.words;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontSize = 46;
  ctx.font = `bold ${fontSize}px "Segoe UI", Arial, sans-serif`;

  const startY = lines.length === 1 ? 1410 : 1380;
  const lineHeight = 55;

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

      ctx.lineWidth = 10;
      ctx.strokeStyle = '#1E1E24';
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

function renderFrame(time) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Background circle - dynamically centered:
  // In Scene 1, 4 & 8: Y = 840 (perfectly centers the cutting board + Sam + Ollie vignette)
  // In Scene 2 & 3: Y = 820 (perfectly concentric with 9-cell cutaway circle)
  // In Scene 5 & 7: Y = 780 (perfectly centers eye/brain diagram and tip cards)
  let bgCircleY = 840;
  let bgCircleR = 490;
  if (time >= 6.0 && time < 20.0) {
    bgCircleY = 820;
    bgCircleR = 430;
  } else if ((time >= 26.5 && time < 33.0) || (time >= 41.5 && time < 51.5)) {
    bgCircleY = 780;
    bgCircleR = 480;
  }

  ctx.fillStyle = PALETTE.bgAccent;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, bgCircleY, bgCircleR, 0, Math.PI * 2);
  ctx.fill();

  if (time < 6.0) {
    // SCENE 1 (0.0 - 6.0s): Sam & Ollie at cutting board
    const t = time;
    const samWater = t > 2.5 ? (t - 2.5) / 3.5 : 0;

    // Title Badge at the upper side of the shadow circle (0.0 - 2.8s)
    if (t < 2.8) {
      const alpha = t > 2.2 ? Math.max(0, (2.8 - t) / 0.6) : 1.0;
      drawFirstScreenTitle(ctx, WIDTH / 2, 335, alpha);
    }

    // Cutting board in middle
    drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
    drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

    // Sam standing on the LEFT (X=360) holding knife
    drawSam(ctx, 360, 680, 0.95, {
      eyeState: samWater > 0 ? 'watering' : 'normal',
      holdingKnife: true,
      headBob: Math.sin(t * 3) * 4
    });

    // Ollie standing on the cutting board on the RIGHT (X=680) - ZERO OVERLAP!
    drawOllie(ctx, 680, 980, 0.95, {
      glovePose: 'ready',
      bob: Math.sin(t * 7) * 8,
      gloveBob: t * 8,
      eyeState: 'smug'
    });
  } else if (time < 13.5) {
    // SCENE 2 (6.0 - 13.5s): Cutaway of onion cells with blue and orange dots
    const t = time - 6.0;

    ctx.beginPath();
    ctx.arc(WIDTH / 2, 820, 380, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    const gridSize = 3;
    const cellSize = 170;
    const startX = (WIDTH / 2) - (gridSize * cellSize) / 2;
    const startY = 820 - (gridSize * cellSize) / 2;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cx = startX + c * cellSize;
        const cy = startY + r * cellSize;

        drawRoundedRect(ctx, cx + 8, cy + 8, cellSize - 16, cellSize - 16, 20, '#FDFBF7', true);

        const floatB = Math.sin(t * 3 + r + c) * 3;
        const floatO = Math.cos(t * 3 + r + c) * 3;

        ctx.beginPath();
        ctx.arc(cx + 42 + floatB, cy + 42 + floatB, 18, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.chemBlue;
        ctx.fill();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 38 + floatB, cy + 38 + floatB, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx + cellSize - 42 + floatO, cy + cellSize - 42 + floatO, 18, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.chemOrange;
        ctx.fill();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + cellSize - 46 + floatO, cy + cellSize - 46 + floatO, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
    }
  } else if (time < 20.0) {
    // SCENE 3 (13.5 - 20.0s): Knife slices, cells pop open, dots mix with spark
    const t = time - 13.5;

    ctx.beginPath();
    ctx.arc(WIDTH / 2, 820, 380, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9F0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    const sliced = t > 2.0;
    const mixProgress = Math.min(1.0, Math.max(0.0, (t - 2.2) / 2.0));

    const gridSize = 3;
    const cellSize = 170;
    const startX = (WIDTH / 2) - (gridSize * cellSize) / 2;
    const startY = 820 - (gridSize * cellSize) / 2;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cx = startX + c * cellSize;
        const cy = startY + r * cellSize;

        const popScale = sliced ? 1.05 + Math.sin(mixProgress * Math.PI) * 0.08 : 1.0;
        ctx.save();
        ctx.translate(cx + cellSize / 2, cy + cellSize / 2);
        ctx.scale(popScale, popScale);

        drawRoundedRect(ctx, -cellSize / 2 + 8, -cellSize / 2 + 8, cellSize - 16, cellSize - 16, 20, '#FDFBF7', true);

        if (!sliced) {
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

          if (mixProgress > 0.4) {
            const sSize = 25 * Math.sin(mixProgress * Math.PI);
            ctx.beginPath();
            ctx.arc(0, 0, sSize, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.sparkYellow;
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 0, 18 * mixProgress, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.gasGreen;
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // Chef knife slicing cleanly across
    const knifeProgress = Math.min(1.0, t / 2.3);
    const kx = 880 - knifeProgress * 550;
    const ky = 480 + knifeProgress * 600;

    drawSharpKnife(ctx, kx, ky, -0.65, 0.95, t > 1.8 && t < 2.5);
  } else if (time < 26.5) {
    // SCENE 4 (20.0 - 26.5s): Soft green wisps of gas rise toward Sam's face
    const t = time - 20.0;

    // Cutting board in middle
    drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
    drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

    // Sam on LEFT (X=360) wincing from stinging gas
    drawSam(ctx, 360, 680, 0.95, {
      eyeState: t > 1.2 ? 'stinging' : 'watering',
      mouthState: 'smile',
      headBob: Math.sin(t * 3) * 4
    });

    // Ollie on RIGHT (X=680) on cutting board
    drawOllie(ctx, 680, 980, 0.95, { glovePose: 'ready', bob: Math.sin(t * 4) * 5 });

    ctx.save();
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.7;
      const progress = ((t + delay) % 2.8) / 2.8;
      const wy = 940 - progress * 320;
      const wx = 660 - progress * 240 + Math.sin(progress * 5 + i) * 35;
      const wRadius = 32 + progress * 22;

      ctx.beginPath();
      ctx.arc(wx, wy, wRadius, 0, Math.PI * 2);
      ctx.arc(wx + 22, wy - 10, wRadius * 0.75, 0, Math.PI * 2);
      ctx.arc(wx - 18, wy + 10, wRadius * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.gasGreen;
      ctx.fill();
    }
    ctx.restore();
  } else if (time < 33.0) {
    // SCENE 5 (26.5 - 33.0s): Close-up of Sam's eye, alert arrow to cartoon brain
    const t = time - 26.5;

    // Left: Close-up of Sam's eye (perfectly centered)
    ctx.save();
    ctx.translate(280, 780);
    ctx.beginPath();
    ctx.ellipse(0, 0, 140, 95, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    // Iris & Pupil centered at (0, 0)
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.shirt;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-10, -10, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    const stingFlash = Math.sin(t * 8) > 0;
    if (stingFlash) {
      ctx.beginPath();
      ctx.arc(135, -25, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#E74C3C';
      ctx.fill();
    }
    ctx.restore();

    // Alert arrow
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

    // Right: Cute Cartoon Brain
    ctx.save();
    ctx.translate(800, 780);
    const brainBob = Math.sin(t * 5) * 6;
    ctx.translate(0, brainBob);

    ctx.beginPath();
    ctx.moveTo(-50, 45);
    ctx.bezierCurveTo(-90, 40, -95, -20, -70, -45);
    ctx.bezierCurveTo(-75, -80, -25, -90, -10, -70);
    ctx.bezierCurveTo(0, -90, 65, -85, 70, -45);
    ctx.bezierCurveTo(95, -20, 90, 40, 50, 45);
    ctx.bezierCurveTo(30, 65, -30, 65, -50, 45);
    ctx.closePath();
    ctx.fillStyle = PALETTE.brainPink;
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = PALETTE.strokeWidth;
    ctx.stroke();

    ctx.strokeStyle = PALETTE.brainShadow;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(-25, -20, 25, 0.8 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(25, -20, 25, 1.2 * Math.PI, 0.2 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-22, 12, 6, 0, Math.PI * 2);
    ctx.arc(22, 12, 6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 24, 10, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-35, 20, 10, 0, Math.PI * 2);
    ctx.arc(35, 20, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240, 113, 103, 0.35)';
    ctx.fill();

    if (t > 1.0) {
      const bScale = Math.min(1.0, (t - 1.0) * 3);
      ctx.save();
      ctx.translate(0, -125);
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
    const isWiping = t > 2.5 && t < 5.5;
    const isClean = t >= 5.0;

    drawSam(ctx, 540, 680, 0.95, {
      eyeState: isClean ? 'smile_clean' : (isWiping ? 'stinging' : 'crying'),
      mouthState: isClean ? 'grin' : 'smile',
      tearAmount: Math.min(1.0, t / 2.0),
      wipeProgress: isWiping ? Math.sin((t - 2.5) / 3.0 * Math.PI) : 0,
      headBob: Math.sin(t * 3) * 4
    });

    drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
    drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

    if (t < 4.0) {
      const dissolve = 1.0 - t / 4.0;
      ctx.fillStyle = `rgba(82, 183, 136, ${dissolve * 0.5})`;
      ctx.beginPath();
      ctx.arc(440, 660, 50 * dissolve, 0, Math.PI * 2);
      ctx.arc(640, 660, 50 * dissolve, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (time < 51.5) {
    // SCENE 7 (41.5 - 51.5s): Three simple icons: sharp knife, fridge with onion, small fan
    const t = time - 41.5;

    if (t < 3.2) {
      // TIP 1: Sharp Knife
      const knifeScale = Math.min(1.0, t * 2.5);
      ctx.save();
      ctx.translate(540, 780);
      ctx.scale(knifeScale, knifeScale);

      drawRoundedRect(ctx, -240, -240, 480, 480, 60, '#FFFFFF', true);

      // Sharp pointed knife
      drawSharpKnife(ctx, 0, 0, -0.32, 1.25, true);

      ctx.restore();
    } else if (t < 6.5) {
      // TIP 2: Fridge with chilled onion inside
      const fridgeScale = Math.min(1.0, (t - 3.2) * 2.5);
      ctx.save();
      ctx.translate(540, 780);
      ctx.scale(fridgeScale, fridgeScale);

      drawRoundedRect(ctx, -240, -240, 480, 480, 60, '#FFFFFF', true);

      drawRoundedRect(ctx, -140, -180, 280, 360, 30, '#E0F2FE', true);
      ctx.beginPath();
      ctx.moveTo(-140, -60);
      ctx.lineTo(140, -60);
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 6;
      ctx.stroke();
      drawRoundedRect(ctx, 100, -140, 16, 50, 8, PALETTE.shirt, true);
      drawRoundedRect(ctx, 100, -30, 16, 70, 8, PALETTE.shirt, true);

      drawOllie(ctx, 0, 50, 0.55, { glovePose: 'rest', eyeState: 'smug' });

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-80, -120); ctx.lineTo(-60, -120);
      ctx.moveTo(-70, -130); ctx.lineTo(-70, -110);
      ctx.stroke();
      ctx.restore();
    } else {
      // TIP 3: Small Fan
      const fanScale = Math.min(1.0, (t - 6.5) * 2.5);
      ctx.save();
      ctx.translate(540, 780);
      ctx.scale(fanScale, fanScale);

      drawRoundedRect(ctx, -240, -240, 480, 480, 60, '#FFFFFF', true);

      drawRoundedRect(ctx, -80, 150, 160, 40, 20, PALETTE.shirt, true);
      drawRoundedRect(ctx, -15, 60, 30, 100, 10, PALETTE.shirt, true);

      ctx.beginPath();
      ctx.arc(0, -30, 120, 0, Math.PI * 2);
      ctx.fillStyle = '#E0F2FE';
      ctx.fill();
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = PALETTE.strokeWidth;
      ctx.stroke();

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
    // SCENE 8 (51.5 - 58.0s): Ollie smirks & waves, seamless loop return
    const t = time - 51.5;

    // Cutting board in middle
    drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
    drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

    // In the last 2 seconds, Sam returns smoothly on the LEFT (X=360) to loop into Scene 1
    if (t > 3.0) {
      const samAlpha = Math.min(1.0, (t - 3.0) / 1.5);
      ctx.save();
      ctx.globalAlpha = samAlpha;
      drawSam(ctx, 360, 680, 0.95, {
        eyeState: 'normal',
        holdingKnife: true,
        headBob: 0
      });
      ctx.restore();
    }

    // Ollie on cutting board on the RIGHT (X=680) - ZERO OVERLAP with Sam!
    const isWaving = t < 4.5;
    drawOllie(ctx, 680, 980, 0.95, {
      glovePose: isWaving ? 'wave' : 'ready',
      bob: Math.sin(t * 5) * 6,
      gloveBob: t * 5,
      eyeState: t > 1.5 && t < 3.8 ? 'wink' : 'smug'
    });
  }

  drawCaptions(ctx, time);

  return canvas;
}

module.exports = {
  WIDTH,
  HEIGHT,
  renderFrame
};
