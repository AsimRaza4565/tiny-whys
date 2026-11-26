/**
 * mascots.js - Shared Character Rigging for Ollie and Sam
 * Used across all Tiny Whys video rendering engines.
 */

const { BRAND_PALETTE } = require('./channel_config');

const PALETTE = {
  outline: BRAND_PALETTE.darkNavy,
  strokeWidth: 8,
  onionBody: BRAND_PALETTE.ollieBody,
  onionShadow: BRAND_PALETTE.ollieShadow,
  onionTip: BRAND_PALETTE.ollieSprout,
  glove: BRAND_PALETTE.ollieGlove,
  gloveCuff: '#FFFFFF',
  sparkYellow: '#FFD166',
  skin: BRAND_PALETTE.samSkin,
  skinShade: BRAND_PALETTE.samSkinShade,
  shirt: BRAND_PALETTE.samShirt,
  apron: BRAND_PALETTE.samApron,
  apronShade: BRAND_PALETTE.samApronShade,
  cheeks: BRAND_PALETTE.samCheeks
};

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

  // Shadow lines
  ctx.beginPath();
  ctx.arc(-40, 15, 95, 0.6 * Math.PI, 1.4 * Math.PI);
  ctx.strokeStyle = PALETTE.onionShadow;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(40, 15, 95, -0.4 * Math.PI, 0.4 * Math.PI);
  ctx.stroke();

  // Cheeks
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
  } else {
    // Open eyes
    ctx.beginPath();
    ctx.arc(-45, 0, 16, 0, Math.PI * 2);
    ctx.arc(45, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-45, 0, 8, 0, Math.PI * 2);
    ctx.arc(45, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.outline;
    ctx.fill();
  }

  // Mouth
  ctx.beginPath();
  ctx.moveTo(-15, 38);
  ctx.quadraticCurveTo(8, 48 + smirkAngle, 30, 32);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Gloves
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

function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    eyeState = 'normal',
    mouthState = 'smile',
    headBob = 0
  } = opts;

  ctx.save();
  ctx.translate(x, y + headBob);
  ctx.scale(scale, scale);

  // Arms
  drawRoundedRect(ctx, -145, 175, 45, 130, 22, PALETTE.shirt, true);
  drawRoundedRect(ctx, 100, 175, 45, 130, 22, PALETTE.shirt, true);
  // Hands
  drawRoundedRect(ctx, -145, 280, 45, 45, 22, PALETTE.skin, true);
  drawRoundedRect(ctx, 100, 280, 45, 45, 22, PALETTE.skin, true);

  // Torso
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, PALETTE.shirt, true);

  // Apron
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

  // Eyes
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.arc(-42, 25, 10, 0, Math.PI * 2);
  ctx.arc(42, 25, 10, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.outline;
  ctx.fill();

  // Cheeks
  ctx.beginPath();
  ctx.arc(-65, 55, 18, 0, Math.PI * 2);
  ctx.arc(65, 55, 18, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cheeks;
  ctx.fill();

  // Smile
  ctx.beginPath();
  ctx.arc(0, 55, 32, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

module.exports = {
  drawRoundedRect,
  drawOllie,
  drawSam,
  PALETTE
};
