/**
 * auto_render_engine.js - Universal Parametric 2D Flat-Vector Video Renderer
 * Renders ANY Tiny Whys storyboard_video_<id>.json + captions_video_<id>.json +
 * scene_timings_video_<id>.json while enforcing Rules 1-29 mechanically.
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const {
  FONT_FAMILY,
  BASE_PALETTE,
  drawRoundedRect,
  drawVectorProp
} = require('./prop_library');

const WIDTH = 1080;
const HEIGHT = 1920;

// Unified outer container locked across ALL 8 scenes (Rule 34: zero height jumping, encloses 2-line captions, leaves bottom safe slot for CTA)
const MAIN_CARD = { x: 60, y: 220, w: WIDTH - 120, h: 1165, radius: 48 };
const CAPTION_Y = 1265;
const SUBSCRIBE_Y = 1448;

function drawMainContainer(ctx) {
  drawRoundedRect(ctx, MAIN_CARD.x, MAIN_CARD.y, MAIN_CARD.w, MAIN_CARD.h, MAIN_CARD.radius, BASE_PALETTE.bgCard, true);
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

  // Soft feathered oval blush cheeks placed naturally lower/wider on cheekbones (Rule 1)
  for (const cx of [-76, 76]) {
    ctx.save();
    ctx.translate(cx, 68);
    ctx.scale(1.65, 1.0);
    const blush = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
    blush.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
    blush.addColorStop(0.55, 'rgba(244, 63, 94, 0.16)');
    blush.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = blush;
    ctx.fill();
    ctx.restore();
  }

  // Eyes (strictly isolated beginPath per stroke - Rule 1)
  ctx.strokeStyle = BASE_PALETTE.navyDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';

  if (eyeState === 'shocked') {
    for (const ex of [-42, 42]) {
      ctx.beginPath();
      ctx.arc(ex, 24, 21, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex, 24, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.navyDark;
      ctx.fill();

      // White eye catchlight so shocked eyes match Sam's lively normal gaze
      ctx.beginPath();
      ctx.arc(ex - 3.5, 20.5, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Eyebrow clearly spaced between bangs and eye rim
      ctx.beginPath();
      ctx.arc(ex, -2, 18, 1.22 * Math.PI, 1.78 * Math.PI);
      ctx.stroke();
    }

    // Expressive shocked "O" mouth with inner coral tongue
    ctx.save();
    ctx.translate(0, 82);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.navyDark;
    ctx.fill();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(0, 14, 13, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FB7185';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(0, 82, 14, 18, 0, 0, Math.PI * 2);
    ctx.strokeStyle = BASE_PALETTE.navyDark;
    ctx.lineWidth = 5;
    ctx.stroke();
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
  drawMainContainer(ctx);

  // Rule 18 + Safe Zone: Title Banner anchored inside container below top Shorts player chrome (0..220px)
  const titleAlpha = t < 2.4 ? 1.0 : Math.max(0, 1.0 - (t - 2.4) / 0.4);
  drawTitleBadge(ctx, WIDTH / 2, 318, storyboard.titleLines, titleAlpha);

  if (titleAlpha < 0.6) {
    drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 295, 860, theme.badgeBg, theme.badgeText, 28);
  }

  // Frame 1 Active Shockwaves + Focal Anomaly on left-center
  const blastR = 170 + Math.sin(t * 5) * 14;
  ctx.save();
  ctx.beginPath();
  ctx.arc(410, 655, blastR, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(410, 655, blastR * 1.25, 0, Math.PI * 2);
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  drawVectorProp(ctx, v.propCenter, 410, 655, 245, t);
  if (v.propAccent && v.propAccent !== v.propCenter) {
    drawVectorProp(ctx, v.propAccent, 210, 485, 110, t * 1.4);
  }

  // Sam reacting cleanly on right side without overlapping prop
  drawSam(ctx, 800, 730, 0.68, {
    wardrobe: storyboard.wardrobe,
    eyeState: v.samMood === 'happy' ? 'happy' : 'shocked',
    handsUp: true,
    headBob: Math.sin(t * 4) * 5
  });

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1075, 860, BASE_PALETTE.red, '#FFFFFF', 26);
}

function renderSplitVs(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawMainContainer(ctx);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 295, 860, theme.badgeBg, theme.badgeText, 28);

  const cardW = 410;
  const cardH = 630;
  const topY = 365;

  // Left card (Rule 25: >=35px clearance inside card)
  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.leftTitle, 305, topY + 58, 340, '#FEE2E2', '#B91C1C', 22);
  drawVectorProp(ctx, v.leftProp, 305, topY + cardH / 2, 190, t);
  drawPillBadge(ctx, v.leftFooter, 305, topY + cardH - 58, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  // Gap connector strictly narrower than 60px gap
  drawPillBadge(ctx, v.connectorText || 'VS', WIDTH / 2, topY + cardH / 2, 56, BASE_PALETTE.gold, BASE_PALETTE.navyDark, 22, 12);

  // Right card
  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.rightTitle, 775, topY + 58, 340, theme.badgeBg, theme.badgeText, 22);
  drawVectorProp(ctx, v.rightProp, 775, topY + cardH / 2, 190, t + 1.0);
  drawPillBadge(ctx, v.rightFooter, 775, topY + cardH - 58, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1085, 860, theme.badgeBg, theme.badgeText, 25);
}

function renderMacroZoom(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawMainContainer(ctx);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 295, 860, theme.badgeBg, theme.badgeText, 28);

  const cx = WIDTH / 2;
  const cy = 605;
  // Magnifying Chamber Card
  drawRoundedRect(ctx, cx - 380, cy - 220, 760, 440, 44, '#F8FAFC', true);

  // Subtle concentric highlight circle (Rule 2)
  ctx.beginPath();
  ctx.arc(cx, cy, 170, 0, Math.PI * 2);
  ctx.fillStyle = theme.badgeBg;
  ctx.fill();

  drawVectorProp(ctx, v.propCenter, cx - (v.propAccent ? 95 : 0), cy, 220, t);
  if (v.propAccent) {
    drawVectorProp(ctx, v.propAccent, cx + 125, cy, 170, t + 1.5);
  }

  if (v.subBadgeLeft && v.subBadgeRight) {
    drawPillBadge(ctx, v.subBadgeLeft, cx - 225, 905, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
    drawPillBadge(ctx, v.subBadgeRight, cx + 225, 905, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
  } else if (v.leftFooter || v.subBadgeLeft) {
    drawPillBadge(ctx, v.leftFooter || v.subBadgeLeft, cx, 905, 820, '#FFFFFF', BASE_PALETTE.navyDark, 24);
  }

  drawPillBadge(ctx, v.footerBadge, cx, 1065, 860, theme.badgeBg, theme.badgeText, 26);
}

function renderGaugeBurst(ctx, storyboard, scene, t, progress) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawMainContainer(ctx);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 295, 860, '#FEE2E2', '#B91C1C', 28);

  const animVal = Math.round(v.gaugeValue * Math.min(1, 0.55 + progress * 0.55));
  drawGauge(ctx, WIDTH / 2, 510, 135, animVal, v.gaugeMax, v.gaugeUnit);

  drawVectorProp(ctx, v.propCenter, WIDTH / 2, 815, 185, t);

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1065, 860, BASE_PALETTE.red, '#FFFFFF', 26);
}

function renderWaveSpectrum(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawMainContainer(ctx);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 295, 860, theme.badgeBg, theme.badgeText, 28);

  const cx = WIDTH / 2;
  drawRoundedRect(ctx, cx - 390, 375, 780, 440, 40, '#F8FAFC', true);

  // Animated Sine Wave across chamber
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 370, 385, 740, 420);
  ctx.clip();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = cx - 350; x <= cx + 350; x += 12) {
    const y = 595 + Math.sin((x * 0.025) - t * 6) * 82;
    if (x === cx - 350) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  drawVectorProp(ctx, v.propCenter, cx - 190, 595, 150, t);
  drawVectorProp(ctx, v.propAccent || v.rightProp, cx + 190, 595, 150, t + 1.0);

  const leftLbl = v.leftFooter || v.subBadgeLeft;
  const rightLbl = v.rightFooter || v.subBadgeRight;
  if (leftLbl) {
    drawPillBadge(ctx, leftLbl, cx - 220, 895, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
  }
  if (rightLbl) {
    drawPillBadge(ctx, rightLbl, cx + 220, 895, 400, '#FFFFFF', BASE_PALETTE.navyDark, 22);
  }
  drawPillBadge(ctx, v.footerBadge, cx, 1065, 860, theme.badgeBg, theme.badgeText, 26);
}

function renderTryThisExperiment(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawMainContainer(ctx);

  drawPillBadge(ctx, 'TRY THIS AT HOME! 💡', WIDTH / 2, 295, 860, '#FEF3C7', '#92400E', 28);

  const cardW = 410;
  const cardH = 625;
  const topY = 365;

  drawRoundedRect(ctx, 100, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.leftTitle || 'STEP 1: TEST', 305, topY + 58, 340, theme.badgeBg, theme.badgeText, 22);
  drawVectorProp(ctx, v.leftProp, 305, topY + cardH / 2, 190, t);
  drawPillBadge(ctx, v.leftFooter, 305, topY + cardH - 58, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  drawPillBadge(ctx, '➡️', WIDTH / 2, topY + cardH / 2, 52, BASE_PALETTE.gold, BASE_PALETTE.navyDark, 22, 12);

  drawRoundedRect(ctx, 570, topY, cardW, cardH, 36, '#F8FAFC', true);
  drawPillBadge(ctx, v.rightTitle || 'STEP 2: RESULT', 775, topY + 58, 340, '#FEF3C7', '#92400E', 22);
  drawVectorProp(ctx, v.rightProp, 775, topY + cardH / 2, 190, t + 1.0);
  drawPillBadge(ctx, v.rightFooter, 775, topY + cardH - 58, 340, '#FFFFFF', BASE_PALETTE.navyDark, 21);

  drawPillBadge(ctx, v.footerBadge, WIDTH / 2, 1085, 860, theme.badgeBg, theme.badgeText, 25);
}

function renderOutroCta(ctx, storyboard, scene, t) {
  const v = scene.visual;
  const theme = storyboard.theme;
  drawMainContainer(ctx);

  drawPillBadge(ctx, v.headerBadge, WIDTH / 2, 295, 860, '#FEF3C7', '#92400E', 27);

  // Sam in Upper Center inside container (Rule 26: zero overlap with Next teaser or Subscribe CTA)
  drawSam(ctx, WIDTH / 2, 510, 0.80, {
    wardrobe: storyboard.wardrobe,
    eyeState: 'happy',
    headBob: Math.sin(t * 3) * 5,
    waving: true
  });

  drawVectorProp(ctx, v.propCenter, 185, 510, 125, t);
  drawVectorProp(ctx, v.propAccent || v.propCenter, 895, 510, 125, t + 1.2);

  drawPillBadge(ctx, v.nextTeaser, WIDTH / 2, 955, 860, theme.badgeBg, theme.badgeText, 25);

  // Pulsing Subscribe CTA strictly below MAIN_CARD bottom border and above bottom 22% YouTube UI overlay
  const pulse = 1.0 + Math.sin(t * 4) * 0.035;
  ctx.save();
  ctx.translate(WIDTH / 2, SUBSCRIBE_Y);
  ctx.scale(pulse, pulse);
  drawPillBadge(ctx, 'SUBSCRIBE FOR DAILY WHYS! 🔔', 0, 0, 860, BASE_PALETTE.red, '#FFFFFF', 30);
  ctx.restore();
}

function drawCaptions(ctx, captions, t) {
  const activeCard = captions.find((c) => t >= c.start && t < c.end);
  if (!activeCard) return;

  ctx.save();
  const cardY = CAPTION_Y;
  const lines = activeCard.lines || [];
  const maxBoxWidth = MAIN_CARD.w - 80; // Enforce >=40px horizontal clearance inside MAIN_CARD

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = 46;
  ctx.font = `900 ${fs}px ${FONT_FAMILY}`;

  const measureLongest = () => lines.reduce((m, line) => Math.max(m, ctx.measureText(line).width), 0);
  let maxW = measureLongest();
  while (maxW + 90 > maxBoxWidth && fs > 26) {
    fs -= 2;
    ctx.font = `900 ${fs}px ${FONT_FAMILY}`;
    maxW = measureLongest();
  }

  const badgeW = Math.min(maxBoxWidth, Math.max(460, maxW + 90));
  const badgeH = lines.length === 1 ? Math.max(76, fs + 38) : Math.max(126, fs * 2 + 50);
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
  } else if (lines.length >= 2) {
    const offset = Math.round(fs * 0.61);
    ctx.strokeText(lines[0], WIDTH / 2, cardY - offset);
    ctx.fillText(lines[0], WIDTH / 2, cardY - offset);
    ctx.strokeText(lines[1], WIDTH / 2, cardY + offset);
    ctx.fillText(lines[1], WIDTH / 2, cardY + offset);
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
 * Dispatch a single scene onto the active Canvas context inside unified MAIN_CARD bounds.
 */
function renderSceneLayout(ctx, storyboard, scene, t, sceneProgress = 0.0) {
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
    renderSceneLayout(ctx, storyboard, scene, t, sceneProgress);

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

    drawVectorProp(ctx, scene1Visual.propCenter || 'question_spark', 330, 1135, 310, 0.35);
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
  MAIN_CARD,
  CAPTION_Y,
  SUBSCRIBE_Y,
  createVideoRenderer,
  renderSceneLayout,
  drawPillBadge,
  drawCaptions,
  drawSam,
  drawVectorProp
};
