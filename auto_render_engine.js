/**
 * auto_render_engine.js - Universal Parametric 2D Flat-Vector Video Renderer
 * Renders ANY Tiny Whys storyboard_video_<id>.json + captions_video_<id>.json +
 * scene_timings_video_<id>.json while enforcing Rules 1-29 mechanically.
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;
const FONT_FAMILY = "system-ui, -apple-system, 'Liberation Sans', 'DejaVu Sans', 'Noto Color Emoji', sans-serif";

const BASE_PALETTE = {
  navyDark: '#0F172A',
  bgCard: '#FFFFFF',
  skin: '#FCD5B5',
  skinShade: '#F4B28C',
  hair: '#4A3728',
  teal: '#0D9488',
  tealDark: '#0F766E',
  tealCollar: '#CCFBF1',
  cheeks: 'rgba(244, 63, 94, 0.35)',
  gold: '#FFC93C',
  amber: '#F59E0B',
  amberDeep: '#D97706',
  red: '#EF4444',
  redDark: '#B91C1C',
  blue: '#38BDF8',
  blueDeep: '#0284C7',
  green: '#22C55E',
  greenDark: '#15803D',
  purple: '#A855F7',
  strokeWidth: 8
};

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke = true, strokeColor = BASE_PALETTE.navyDark, lineWidth = BASE_PALETTE.strokeWidth) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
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

/**
 * Auto-Padded & Auto-Fitting Pill Badge (Rule 21 & Rule 25):
 * Dynamically computes width with generous padding and automatically shrinks font if needed
 * so text never touches or overflows parent container borders.
 */
function drawPillBadge(ctx, text, cx, cy, maxAllowedWidth = 880, bgColor = '#FFFFFF', textColor = '#0F172A', fontSize = 28, customPadX = null) {
  ctx.save();
  let fs = fontSize;
  let padX = customPadX !== null ? customPadX : Math.max(26, Math.round(fs * 1.1));
  ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
  let textW = ctx.measureText(text).width;

  while (textW + padX * 2 > maxAllowedWidth && fs > 15) {
    fs -= 2;
    padX = customPadX !== null ? Math.max(14, Math.round(customPadX * (fs / fontSize))) : Math.max(20, Math.round(fs * 1.0));
    ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
    textW = ctx.measureText(text).width;
  }

  const w = Math.round(textW + padX * 2);
  const h = fs + 30;
  const x = cx - w / 2;
  const y = cy - h / 2;

  drawRoundedRect(ctx, x + 4, y + 6, w, h, h / 2, 'rgba(15, 23, 42, 0.15)', false);
  drawRoundedRect(ctx, x, y, w, h, h / 2, bgColor, true, BASE_PALETTE.navyDark, 6);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, cx, cy);

  ctx.restore();
  return { w, h, left: x, right: x + w, top: y, bottom: y + h };
}

/**
 * Title Banner for Frame 0 - 2.8s (Rule 18)
 */
function drawTitleBadge(ctx, x, y, titleLines, alpha = 1.0) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const l1 = String(titleLines?.[0] || 'TINY WHYS');
  const l2 = String(titleLines?.[1] || 'EXPLAINED! 🔬');

  let fs = 50;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
  let maxW = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width);
  while (maxW + 110 > 900 && fs > 30) {
    fs -= 3;
    ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
    maxW = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width);
  }

  const badgeW = maxW + 100;
  const badgeH = 166;
  const badgeX = x - badgeW / 2;
  const badgeY = y - badgeH / 2;

  drawRoundedRect(ctx, badgeX + 6, badgeY + 10, badgeW, badgeH, 32, 'rgba(15, 23, 42, 0.22)', false);
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 32, BASE_PALETTE.gold, true, BASE_PALETTE.navyDark, 8);

  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  ctx.strokeText(l1, x, y - 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(l1, x, y - 32);

  ctx.strokeText(l2, x, y + 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(l2, x, y + 32);

  ctx.restore();
}

/**
 * Sam Mascot Rig (Rule 20: Wardrobe strictly matched to topic: 'cook' vs 'casual')
 */
function drawSam(ctx, x, y, scale = 1.0, opts = {}) {
  const {
    wardrobe = 'casual',
    eyeState = 'normal',
    headBob = 0,
    waving = false,
    pointing = false,
    handsUp = false
  } = opts;

  ctx.save();
  ctx.translate(x, y + headBob);
  ctx.scale(scale, scale);

  // Torso
  drawRoundedRect(ctx, -120, 160, 240, 220, 40, BASE_PALETTE.teal, true);

  if (wardrobe === 'cook') {
    // Clean white kitchen apron (food topics only)
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-55, 160);
    ctx.lineTo(-45, 190);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(55, 160);
    ctx.lineTo(45, 190);
    ctx.stroke();
    drawRoundedRect(ctx, -75, 180, 150, 200, 22, '#FFFFFF', true, BASE_PALETTE.navyDark, 6);
    drawRoundedRect(ctx, -38, 245, 76, 55, 14, '#F1F5F9', true, BASE_PALETTE.navyDark, 4);
  } else {
    // Casual Explorer Hoodie (science/biology/physics topics)
    drawRoundedRect(ctx, -70, 265, 140, 85, 20, BASE_PALETTE.tealDark, true, BASE_PALETTE.navyDark, 6);
    drawRoundedRect(ctx, -65, 145, 130, 45, 20, BASE_PALETTE.tealCollar, true);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 185);
    ctx.lineTo(-26, 235);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(26, 185);
    ctx.lineTo(26, 235);
    ctx.stroke();
  }

  // Left arm
  if (handsUp) {
    ctx.save();
    ctx.translate(-115, 200);
    ctx.rotate(-0.85);
    drawRoundedRect(ctx, -20, -120, 45, 125, 22, BASE_PALETTE.teal, true);
    drawRoundedRect(ctx, -20, -160, 45, 45, 20, BASE_PALETTE.skin, true);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, -145, 175, 45, 130, 22, BASE_PALETTE.teal, true);
    drawRoundedRect(ctx, -145, 280, 45, 45, 22, BASE_PALETTE.skin, true);
  }

  // Right arm
  if (handsUp) {
    ctx.save();
    ctx.translate(115, 200);
    ctx.rotate(0.85);
    drawRoundedRect(ctx, -20, -120, 45, 125, 22, BASE_PALETTE.teal, true);
    drawRoundedRect(ctx, -20, -160, 45, 45, 20, BASE_PALETTE.skin, true);
    ctx.restore();
  } else if (waving) {
    ctx.save();
    ctx.translate(115, 200);
    const waveAngle = 0.75 + Math.sin(headBob * 4) * 0.25;
    ctx.rotate(waveAngle);
    drawRoundedRect(ctx, -18, -125, 45, 130, 22, BASE_PALETTE.teal, true);
    drawRoundedRect(ctx, -20, -165, 50, 48, 22, BASE_PALETTE.skin, true);
    ctx.restore();
  } else if (pointing) {
    ctx.save();
    ctx.translate(115, 200);
    ctx.rotate(0.45);
    drawRoundedRect(ctx, -18, -120, 45, 125, 22, BASE_PALETTE.teal, true);
    drawRoundedRect(ctx, -18, -155, 45, 45, 20, BASE_PALETTE.skin, true);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 100, 175, 45, 130, 22, BASE_PALETTE.teal, true);
    drawRoundedRect(ctx, 100, 280, 45, 45, 22, BASE_PALETTE.skin, true);
  }

  // Head
  ctx.beginPath();
  ctx.arc(0, 30, 125, 0, Math.PI * 2);
  ctx.fillStyle = BASE_PALETTE.skin;
  ctx.fill();
  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = BASE_PALETTE.strokeWidth;
  ctx.stroke();

  // Ears
  drawRoundedRect(ctx, -145, 15, 25, 45, 12, BASE_PALETTE.skin, true);
  drawRoundedRect(ctx, 120, 15, 25, 45, 12, BASE_PALETTE.skin, true);

  // Hair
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
  ctx.fillStyle = BASE_PALETTE.hair;
  ctx.fill();
  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = BASE_PALETTE.strokeWidth;
  ctx.stroke();

  // Cheeks (isolated paths - Rule 1)
  ctx.fillStyle = BASE_PALETTE.cheeks;
  ctx.beginPath();
  ctx.arc(-60, 55, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(60, 55, 22, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (strictly isolated beginPath per stroke - Rule 1)
  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'shocked') {
    ctx.beginPath();
    ctx.arc(-42, 22, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(42, 22, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-42, 22, 9, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.navyDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(42, 22, 9, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.navyDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-42, -14, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, -14, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 74, 18, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.navyDark;
    ctx.fill();
  } else if (eyeState === 'happy') {
    ctx.beginPath();
    ctx.arc(-42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, 26, 18, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 68, 28, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-42, 20, 15, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.navyDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(42, 20, 15, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.navyDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-46, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(38, 16, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, 0, 22, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 68, 24, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Reusable Parametric Flat-Vector Prop Library (Rule 17)
 */
function drawVectorProp(ctx, propName, cx, cy, size = 180, t = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 180;
  ctx.scale(s, s);
  const bob = Math.sin(t * 3.5) * 6;
  ctx.translate(0, bob);

  const navy = BASE_PALETTE.navyDark;

  switch (propName) {
    case 'germ':
    case 'virus': {
      // Spiky Cartoon Germ/Virus with Fatty Lipid Coat
      ctx.strokeStyle = navy;
      ctx.lineWidth = 7;
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + t * 0.4;
        const x1 = Math.cos(ang) * 68;
        const y1 = Math.sin(ang) * 68;
        const x2 = Math.cos(ang) * 95;
        const y2 = Math.sin(ang) * 95;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x2, y2, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#4ADE80';
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 72, 0, Math.PI * 2);
      ctx.fillStyle = '#22C55E';
      ctx.fill();
      ctx.stroke();
      // Sneering eyes (isolated paths - Rule 1)
      ctx.beginPath();
      ctx.arc(-24, -10, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, -10, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-22, -10, 6, 0, Math.PI * 2);
      ctx.fillStyle = navy;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(22, -10, 6, 0, Math.PI * 2);
      ctx.fillStyle = navy;
      ctx.fill();
      // Jagged smirk
      ctx.beginPath();
      ctx.moveTo(-26, 24);
      ctx.lineTo(-8, 34);
      ctx.lineTo(10, 22);
      ctx.lineTo(28, 32);
      ctx.stroke();
      break;
    }

    case 'soap_pin': {
      // Hybrid Amphiphilic Soap Molecule: Blue Hydrophilic Head + Yellow Lipophilic Tail
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      // Wiggling oil-loving tail pointing down-right
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(35, 35, 0, 65);
      ctx.quadraticCurveTo(-30, 90, 10, 110);
      ctx.strokeStyle = BASE_PALETTE.amber;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 7;
      ctx.stroke();

      // Water-loving head at top
      ctx.beginPath();
      ctx.arc(0, -35, 52, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.blue;
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();

      // Upright label (Rule 22)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 22px ${FONT_FAMILY}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('H2O', 0, -35);
      break;
    }

    case 'micelle':
    case 'hand_bubbles': {
      // Ring of soap molecules trapping grease fragment inside
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.strokeStyle = BASE_PALETTE.amberDeep;
      ctx.lineWidth = 5;
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + t * 0.5;
        const hx = Math.cos(ang) * 86;
        const hy = Math.sin(ang) * 86;
        const tx = Math.cos(ang) * 44;
        const ty = Math.sin(ang) * 44;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = BASE_PALETTE.amber;
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hx, hy, 18, 0, Math.PI * 2);
        ctx.fillStyle = BASE_PALETTE.blue;
        ctx.fill();
        ctx.strokeStyle = navy;
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      break;
    }

    case 'water_drop': {
      ctx.beginPath();
      ctx.moveTo(0, -90);
      ctx.bezierCurveTo(68, -20, 82, 52, 0, 86);
      ctx.bezierCurveTo(-82, 52, -68, -20, 0, -90);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.blue;
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-22, 8, 12, 26, -0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      break;
    }

    case 'oil_drop': {
      ctx.beginPath();
      ctx.moveTo(0, -85);
      ctx.bezierCurveTo(65, -15, 78, 52, 0, 82);
      ctx.bezierCurveTo(-78, 52, -65, -15, 0, -85);
      ctx.closePath();
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      break;
    }

    case 'skin_cell': {
      drawRoundedRect(ctx, -95, -55, 190, 110, 32, '#FDE2C8', true, navy, 8);
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fillStyle = '#F472B6';
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 6;
      ctx.stroke();
      break;
    }

    case 'pepper_bowl': {
      // Bowl of water with pepper fleeing center
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.fillStyle = '#E0F2FE';
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 9;
      ctx.stroke();
      // Pepper specks pushed outward to rim
      const rEdge = 62 + Math.abs(Math.sin(t * 2)) * 12;
      ctx.fillStyle = navy;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rEdge, Math.sin(a) * rEdge, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soap drop in center
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.blue;
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'banana':
    case 'banana_brown': {
      const isBrown = propName === 'banana_brown';
      ctx.beginPath();
      ctx.moveTo(-70, -60);
      ctx.quadraticCurveTo(20, -20, 65, 70);
      ctx.quadraticCurveTo(-20, 85, -75, 10);
      ctx.quadraticCurveTo(-95, -35, -70, -60);
      ctx.closePath();
      ctx.fillStyle = isBrown ? '#B45309' : '#FACC15';
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      if (isBrown) {
        ctx.fillStyle = '#78350F';
        for (const [bx, by, br] of [[-40, -10, 12], [-10, 25, 14], [25, 45, 10]]) {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'bread':
    case 'yeast_bubbles': {
      drawRoundedRect(ctx, -85, -45, 170, 110, 35, '#FDE68A', true, navy, 8);
      drawRoundedRect(ctx, -95, -75, 190, 55, 28, '#D97706', true, navy, 8);
      if (propName === 'yeast_bubbles') {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = navy;
        ctx.lineWidth = 4;
        for (const [bx, by, br] of [[-40, 15, 14], [0, 5, 18], [42, 20, 13]]) {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'ear_spiral':
    case 'dizzy_spiral': {
      ctx.strokeStyle = propName === 'dizzy_spiral' ? BASE_PALETTE.purple : BASE_PALETTE.blueDeep;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.15) {
        const rad = a * 5.2;
        const px = Math.cos(a + t * 2) * rad;
        const py = Math.sin(a + t * 2) * rad;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }

    case 'brain': {
      ctx.beginPath();
      ctx.arc(-28, -5, 52, 0, Math.PI * 2);
      ctx.fillStyle = '#F9A8D4';
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(28, -5, 52, 0, Math.PI * 2);
      ctx.fillStyle = '#F9A8D4';
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'lightning': {
      ctx.beginPath();
      ctx.moveTo(15, -90);
      ctx.lineTo(-45, 5);
      ctx.lineTo(5, 5);
      ctx.lineTo(-20, 90);
      ctx.lineTo(50, -10);
      ctx.lineTo(0, -10);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.gold;
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      break;
    }

    case 'sun': {
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.gold;
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + t * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 70, Math.sin(ang) * 70);
        ctx.lineTo(Math.cos(ang) * 95, Math.sin(ang) * 95);
        ctx.strokeStyle = BASE_PALETTE.amber;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      break;
    }

    case 'beaker': {
      drawRoundedRect(ctx, -65, -80, 130, 160, 18, 'rgba(255,255,255,0.9)', true, navy, 8);
      drawRoundedRect(ctx, -57, -15, 114, 87, 12, BASE_PALETTE.blue, false);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-20, 20, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(22, 5, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'timer': {
      ctx.beginPath();
      ctx.arc(0, 10, 76, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      drawRoundedRect(ctx, -20, -84, 40, 20, 8, BASE_PALETTE.red, true, navy, 6);
      const handA = -Math.PI / 2 + t * 2.0;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(Math.cos(handA) * 50, 10 + Math.sin(handA) * 50);
      ctx.strokeStyle = BASE_PALETTE.red;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    }

    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -85);
      ctx.lineTo(75, -55);
      ctx.quadraticCurveTo(75, 40, 0, 90);
      ctx.quadraticCurveTo(-75, 40, -75, -55);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.blue;
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      break;
    }

    case 'lock': {
      ctx.beginPath();
      ctx.arc(0, -30, 42, Math.PI, 0);
      ctx.strokeStyle = navy;
      ctx.lineWidth = 14;
      ctx.stroke();
      drawRoundedRect(ctx, -64, -20, 128, 100, 22, BASE_PALETTE.gold, true, navy, 8);
      break;
    }

    case 'flame': {
      ctx.beginPath();
      ctx.moveTo(0, -90);
      ctx.bezierCurveTo(65, -25, 75, 45, 0, 85);
      ctx.bezierCurveTo(-75, 45, -65, -25, 0, -90);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.red;
      ctx.fill();
      ctx.strokeStyle = navy;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.bezierCurveTo(32, 10, 36, 55, 0, 72);
      ctx.bezierCurveTo(-36, 55, -32, 10, 0, -25);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.gold;
      ctx.fill();
      break;
    }

    case 'molecule':
    default: {
      // Three-atom molecular cluster with clean upright labels (Rule 22)
      ctx.strokeStyle = navy;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-58, -46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(58, -46);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-58, -46, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(58, -46, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 14, 48, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.blue;
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Analog Circular Gauge (gauge_burst layout)
 */
function drawGauge(ctx, cx, cy, radius, value, maxVal, unit) {
  ctx.save();
  ctx.translate(cx, cy);

  drawRoundedRect(ctx, -radius + 4, -radius + 8, radius * 2, radius * 2, radius, 'rgba(15,23,42,0.16)', false);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = 4;
  ctx.stroke();

  const startAng = 0.75 * Math.PI;
  const sweep = 1.5 * Math.PI;
  const ratio = Math.min(1, Math.max(0, value / maxVal));

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, startAng, startAng + sweep * 0.45);
  ctx.strokeStyle = '#22C55E';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, startAng + sweep * 0.45, startAng + sweep * 0.72);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, startAng + sweep * 0.72, startAng + sweep);
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 14;
  ctx.stroke();

  const needleAng = startAng + ratio * sweep;
  ctx.save();
  ctx.rotate(needleAng);
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(radius * 0.74, 0);
  ctx.strokeStyle = BASE_PALETTE.redDark;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = BASE_PALETTE.navyDark;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 22px ${FONT_FAMILY}`;
  ctx.fillStyle = BASE_PALETTE.redDark;
  ctx.fillText(`${value}${unit === '%' ? '%' : ' ' + unit}`, 0, radius * 0.38);

  ctx.restore();
}

// ==========================================
// PARAMETRIC LAYOUT RENDERERS (Rules 1-29)
// ==========================================

function renderHookAnomaly(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, BASE_PALETTE.bgCard, true);

  // Rule 18: Title Banner on Frame 0 - 2.8s
  const titleAlpha = t < 2.4 ? 1.0 : Math.max(0, 1.0 - (t - 2.4) / 0.4);
  drawTitleBadge(ctx, WIDTH / 2, 230, storyboard.titleLines, titleAlpha);

  if (titleAlpha < 0.6) {
    drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 325, 860, theme.badgeBg, theme.badgeText, 28);
  }

  // Frame 1 Active Shockwaves + Focal Anomaly on left-center
  const blastR = 175 + Math.sin(t * 5) * 14;
  ctx.save();
  ctx.beginPath();
  ctx.arc(410, 690, blastR, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(410, 690, blastR * 1.25, 0, Math.PI * 2);
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  drawVectorProp(ctx, v.propCenter, 410, 690, 250, t);
  if (v.propAccent && v.propAccent !== v.propCenter) {
    drawVectorProp(ctx, v.propAccent, 210, 500, 110, t * 1.4);
  }

  // Sam reacting cleanly on right side without overlapping prop
  drawSam(ctx, 800, 770, 0.68, {
    wardrobe: storyboard.wardrobe,
    eyeState: v.samMood === 'happy' ? 'happy' : 'shocked',
    handsUp: true,
    headBob: Math.sin(t * 4) * 5
  });

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1100, 860, BASE_PALETTE.red, '#FFFFFF', 26);
}

function renderSplitVs(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, BASE_PALETTE.bgCard, true);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 325, 860, theme.badgeBg, theme.badgeText, 28);

  const cardW = 410;
  const cardH = 660;
  const topY = 405;

  // Left card (Rule 25: >=35px clearance inside card)
  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.leftTitle, 305, topY + 62, 340, '#FEE2E2', '#B91C1C', 22);
  drawVectorProp(ctx, v.leftProp, 305, topY + cardH / 2, 190, t);
  drawPillBadge(ctx, v.leftFooter, 305, topY + cardH - 62, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  // Gap connector strictly narrower than 60px gap
  drawPillBadge(ctx, v.connectorText || 'VS', WIDTH / 2, topY + cardH / 2, 56, BASE_PALETTE.gold, BASE_PALETTE.navyDark, 22, 12);

  // Right card
  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.rightTitle, 775, topY + 62, 340, theme.badgeBg, theme.badgeText, 22);
  drawVectorProp(ctx, v.rightProp, 775, topY + cardH / 2, 190, t + 1.0);
  drawPillBadge(ctx, v.rightFooter, 775, topY + cardH - 62, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1140, 860, theme.badgeBg, theme.badgeText, 25);
}

function renderMacroZoom(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, BASE_PALETTE.bgCard, true);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 325, 860, theme.badgeBg, theme.badgeText, 28);

  const cx = WIDTH / 2;
  const cy = 665;
  // Magnifying Chamber Card
  drawRoundedRect(ctx, cx - 380, cy - 225, 760, 450, 44, '#F8FAFC', true);

  // Subtle concentric highlight circle (Rule 2)
  ctx.beginPath();
  ctx.arc(cx, cy, 175, 0, Math.PI * 2);
  ctx.fillStyle = theme.badgeBg;
  ctx.fill();

  drawVectorProp(ctx, v.propCenter, cx - (v.propAccent ? 95 : 0), cy, 220, t);
  if (v.propAccent) {
    drawVectorProp(ctx, v.propAccent, cx + 125, cy, 170, t + 1.5);
  }

  if (v.subBadgeLeft && v.subBadgeRight) {
    drawPillBadge(ctx, v.subBadgeLeft, cx - 225, 980, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
    drawPillBadge(ctx, v.subBadgeRight, cx + 225, 980, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
  } else if (v.leftFooter || v.subBadgeLeft) {
    drawPillBadge(ctx, v.leftFooter || v.subBadgeLeft, cx, 980, 820, '#FFFFFF', BASE_PALETTE.navyDark, 24);
  }

  drawPillBadge(ctx, v.footerBadge, cx, 1105, 860, theme.badgeBg, theme.badgeText, 26);
}

function renderGaugeBurst(ctx, storyboard, scene, t, progress) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, BASE_PALETTE.bgCard, true);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 325, 860, '#FEE2E2', '#B91C1C', 28);

  const animVal = Math.round(v.gaugeValue * Math.min(1, 0.55 + progress * 0.55));
  drawGauge(ctx, WIDTH / 2, 540, 140, animVal, v.gaugeMax, v.gaugeUnit);

  drawVectorProp(ctx, v.propCenter, WIDTH / 2, 835, 190, t);

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1105, 860, BASE_PALETTE.red, '#FFFFFF', 26);
}

function renderWaveSpectrum(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, BASE_PALETTE.bgCard, true);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 325, 860, theme.badgeBg, theme.badgeText, 28);

  const cx = WIDTH / 2;
  drawRoundedRect(ctx, cx - 390, 420, 780, 460, 40, '#F8FAFC', true);

  // Animated Sine Wave across chamber
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 370, 430, 740, 440);
  ctx.clip();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = cx - 350; x <= cx + 350; x += 12) {
    const y = 650 + Math.sin((x * 0.025) - t * 6) * 85;
    if (x === cx - 350) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  drawVectorProp(ctx, v.propCenter, cx - 190, 650, 150, t);
  drawVectorProp(ctx, v.propAccent || v.rightProp, cx + 190, 650, 150, t + 1.0);

  const leftLbl = v.leftFooter || v.subBadgeLeft;
  const rightLbl = v.rightFooter || v.subBadgeRight;
  if (leftLbl) {
    drawPillBadge(ctx, leftLbl, cx - 220, 965, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
  }
  if (rightLbl) {
    drawPillBadge(ctx, rightLbl, cx + 220, 965, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
  }
  drawPillBadge(ctx, v.footerBadge, cx, 1110, 860, theme.badgeBg, theme.badgeText, 26);
}

function renderTryThisExperiment(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 240, WIDTH - 120, 1200, 48, BASE_PALETTE.bgCard, true);

  drawPillBadge(ctx, 'TRY THIS AT HOME! 💡', WIDTH / 2, 325, 860, '#FEF3C7', '#92400E', 28);

  const cardW = 410;
  const cardH = 650;
  const topY = 405;

  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.leftTitle || 'STEP 1: TEST', 305, topY + 62, 340, theme.badgeBg, theme.badgeText, 22);
  drawVectorProp(ctx, v.leftProp, 305, topY + cardH / 2, 190, t);
  drawPillBadge(ctx, v.leftFooter, 305, topY + cardH - 62, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  drawPillBadge(ctx, '➡️', WIDTH / 2, topY + cardH / 2, 52, BASE_PALETTE.gold, BASE_PALETTE.navyDark, 22, 12);

  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.rightTitle || 'STEP 2: RESULT', 775, topY + 62, 340, '#FEF3C7', '#92400E', 22);
  drawVectorProp(ctx, v.rightProp, 775, topY + cardH / 2, 190, t + 1.0);
  drawPillBadge(ctx, v.rightFooter, 775, topY + cardH - 62, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1135, 860, theme.badgeBg, theme.badgeText, 25);
}

function renderOutroCta(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawRoundedRect(ctx, 60, 180, WIDTH - 120, 1320, 48, BASE_PALETTE.bgCard, true);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 265, 860, '#FEF3C7', '#92400E', 27);

  // Sam in Upper Center (Rule 26: zero overlap with Next teaser or Subscribe button)
  drawSam(ctx, WIDTH / 2, 490, 0.80, {
    wardrobe: storyboard.wardrobe,
    eyeState: 'happy',
    headBob: Math.sin(t * 3) * 5,
    waving: true
  });

  drawVectorProp(ctx, v.propCenter, 185, 480, 125, t);
  drawVectorProp(ctx, v.propAccent || v.propCenter, 895, 480, 125, t + 1.2);

  drawPillBadge(ctx, v.nextTeaser, WIDTH / 2, 880, 860, theme.badgeBg, theme.badgeText, 25);

  // Pulsing Subscribe Pill cleanly anchored at bottom of content above captions (Rule 26)
  const pulse = 1.0 + Math.sin(t * 4) * 0.035;
  ctx.save();
  ctx.translate(WIDTH / 2, 1030);
  ctx.scale(pulse, pulse);
  drawPillBadge(ctx, 'SUBSCRIBE FOR DAILY WHYS! 🔔', 0, 0, 860, BASE_PALETTE.red, '#FFFFFF', 30);
  ctx.restore();
}

function drawCaptions(ctx, captions, t) {
  const activeCard = captions.find((c) => t >= c.start && t < c.end);
  if (!activeCard) return;

  ctx.save();
  const cardY = 1380;
  const lines = activeCard.lines || [];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${FONT_FAMILY}`;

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
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 24, BASE_PALETTE.navyDark, false);

  ctx.lineWidth = 10;
  ctx.strokeStyle = BASE_PALETTE.navyDark;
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

/**
 * Clean poster text (remove emojis and hashtags for crisp Everstoke-style thumbnail typography)
 */
function stripPosterNoise(text) {
  return String(text || '')
    .replace(/#[\w-]+/g, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .toUpperCase();
}

/**
 * Split a hook or topic headline into 2-3 balanced poster lines with a highlighted power word
 */
function buildPosterHeadlineLines(storyboard) {
  const source = stripPosterNoise(
    storyboard.thumbHeadline ||
    (Array.isArray(storyboard.titleLines) ? storyboard.titleLines.join(' ') : '') ||
    storyboard.topic ||
    'EVERYDAY SCIENCE?!'
  );
  const words = source.split(/\s+/).filter(Boolean);

  if (words.length <= 1) {
    return { lines: [words[0] || 'TINY WHYS', 'SCIENCE?!'], highlightIdx: 1 };
  }
  if (words.length === 2) {
    return { lines: [words[0], words[1]], highlightIdx: 1 };
  }
  if (words.length === 3) {
    return { lines: [words[0], words[1], words[2]], highlightIdx: 1 };
  }
  if (words.length === 4) {
    return { lines: [`${words[0]} ${words[1]}`, words[2], words[3]], highlightIdx: 1 };
  }

  // 5+ words: group smoothly into 3 tight poster lines, keeping middle focal line punchy
  const midStart = Math.max(1, Math.floor(words.length / 2) - 1);
  const midEnd = Math.min(words.length - 1, midStart + (words.length >= 6 ? 2 : 1));
  return {
    lines: [
      words.slice(0, midStart).join(' '),
      words.slice(midStart, midEnd).join(' '),
      words.slice(midEnd).join(' ')
    ],
    highlightIdx: 1
  };
}

/**
 * Factory: create renderFrame(t) and Everstoke-style renderThumbnailPoster() bound to a video's data
 */
function createVideoRenderer(videoId) {
  const sbPath = path.join(__dirname, `storyboard_video_${videoId}.json`);
  const capPath = path.join(__dirname, `captions_video_${videoId}.json`);
  const timPath = path.join(__dirname, `scene_timings_video_${videoId}.json`);

  const storyboard = JSON.parse(fs.readFileSync(sbPath, 'utf8'));
  const captions = JSON.parse(fs.readFileSync(capPath, 'utf8'));
  const sceneTimings = JSON.parse(fs.readFileSync(timPath, 'utf8'));

  const lastSc = sceneTimings[sceneTimings.length - 1];
  const duration = Number((lastSc.start + lastSc.duration).toFixed(2));

  function renderFrame(t) {
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = storyboard.theme.bgLight || '#EFF6FF';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    let currentSceneId = 1;
    let sceneProgress = 0.0;
    for (let i = 0; i < sceneTimings.length; i++) {
      const sc = sceneTimings[i];
      if (t >= sc.start && t < sc.start + sc.duration) {
        currentSceneId = sc.scene_id;
        sceneProgress = (t - sc.start) / sc.duration;
        break;
      }
    }

    const scene = storyboard.scenes.find((s) => s.scene_id === currentSceneId) || storyboard.scenes[0];
    const layout = scene?.visual?.layout || 'macro_zoom';

    switch (layout) {
      case 'hook_anomaly': renderHookAnomaly(ctx, storyboard, scene, t); break;
      case 'split_vs': renderSplitVs(ctx, storyboard, scene, t); break;
      case 'macro_zoom': renderMacroZoom(ctx, storyboard, scene, t); break;
      case 'gauge_burst': renderGaugeBurst(ctx, storyboard, scene, t, sceneProgress); break;
      case 'wave_spectrum': renderWaveSpectrum(ctx, storyboard, scene, t); break;
      case 'try_this_experiment': renderTryThisExperiment(ctx, storyboard, scene, t); break;
      case 'outro_cta': renderOutroCta(ctx, storyboard, scene, t); break;
      default: renderMacroZoom(ctx, storyboard, scene, t); break;
    }

    drawCaptions(ctx, captions, t);
    return canvas;
  }

  /**
   * Everstoke-style dedicated 9:16 custom poster thumbnail (no white card frame, no UI pills, no captions)
   */
  function renderThumbnailPoster() {
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // 1. Deep navy vertical gradient + bright royal-blue radial spotlight behind hero artwork
    const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bgGrad.addColorStop(0, '#060D21');
    bgGrad.addColorStop(0.55, '#0B1739');
    bgGrad.addColorStop(1, '#060D21');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = ctx.createRadialGradient(WIDTH / 2, 1140, 40, WIDTH / 2, 1140, 620);
    glow.addColorStop(0, 'rgba(37, 99, 235, 0.62)');
    glow.addColorStop(0.5, 'rgba(29, 78, 216, 0.28)');
    glow.addColorStop(1, 'rgba(6, 13, 33, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // 2. Top Everstoke eyebrow + gold accent divider bar
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 32px ${FONT_FAMILY}`;
    ctx.fillStyle = BASE_PALETTE.gold;
    ctx.fillText('EVERYDAY SCIENCE // TINY WHYS', WIDTH / 2, 165);
    ctx.restore();
    drawRoundedRect(ctx, WIDTH / 2 - 120, 206, 240, 14, 7, BASE_PALETTE.gold, false);

    // 3. Massive 2-3 line two-tone impact headline cleanly above y=790
    const { lines, highlightIdx } = buildPosterHeadlineLines(storyboard);
    const sized = lines.map((line, i) => {
      let fs = i === highlightIdx && line.length <= 8 ? 168 : 118;
      ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
      while (ctx.measureText(line).width > 910 && fs > 52) {
        fs -= 4;
        ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
      }
      return { line, fs, color: i === highlightIdx ? BASE_PALETTE.gold : '#FFFFFF' };
    });

    const lineHeights = sized.map((s) => s.fs * 1.08);
    const totalH = lineHeights.reduce((a, b) => a + b, 0);
    let cursorY = 265 + Math.max(10, (515 - totalH) / 2);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    for (let i = 0; i < sized.length; i++) {
      const { line, fs, color } = sized[i];
      const cy = cursorY + lineHeights[i] / 2;
      ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
      ctx.shadowColor = 'rgba(4, 9, 24, 0.72)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 10;
      ctx.lineWidth = Math.max(10, Math.round(fs * 0.13));
      ctx.strokeStyle = '#070E24';
      ctx.strokeText(line, WIDTH / 2, cy);
      ctx.fillStyle = color;
      ctx.fillText(line, WIDTH / 2, cy);
      cursorY += lineHeights[i];
    }
    ctx.restore();

    // 4. Focal hero flat-vector prop + amazed Sam mascot
    const scene1Visual = storyboard.scenes?.[0]?.visual || {};
    ctx.save();
    ctx.beginPath();
    ctx.arc(330, 1135, 225, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(330, 1135, 290, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 201, 60, 0.14)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    drawVectorProp(ctx, scene1Visual.propCenter || 'molecule', 330, 1135, 310, 0.35);
    if (scene1Visual.propAccent && scene1Visual.propAccent !== scene1Visual.propCenter) {
      drawVectorProp(ctx, scene1Visual.propAccent, 185, 920, 145, 0.7);
    }

    drawSam(ctx, 775, 1140, 0.86, {
      wardrobe: storyboard.wardrobe || 'casual',
      eyeState: scene1Visual.samMood === 'happy' ? 'happy' : 'shocked',
      handsUp: true,
      headBob: 0
    });

    // 5. Smooth dark bottom gradient keeping bottom ~18% Shorts safe zone empty & clean
    const bottomFade = ctx.createLinearGradient(0, 1380, 0, 1620);
    bottomFade.addColorStop(0, 'rgba(6, 13, 33, 0)');
    bottomFade.addColorStop(0.7, 'rgba(6, 13, 33, 0.90)');
    bottomFade.addColorStop(1, '#060D21');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, 1380, WIDTH, HEIGHT - 1380);

    return canvas;
  }

  return { WIDTH, HEIGHT, duration, storyboard, renderFrame, renderThumbnailPoster };
}

module.exports = {
  WIDTH,
  HEIGHT,
  createVideoRenderer,
  drawPillBadge,
  drawSam,
  drawVectorProp
};
