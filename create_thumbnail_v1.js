/**
 * create_thumbnail_v1.js - Standalone Thumbnail Generator for Video 1
 * Creates high-resolution 1080x1920 thumbnail with title at upper side of shadow circle.
 */

const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const { renderFrame } = require('./render_engine');
const { drawRoundedRect, drawOllie, drawSam, PALETTE } = require('./mascots');

const WIDTH = 1080;
const HEIGHT = 1920;

function drawThumbnailTitle(ctx, x, y) {
  ctx.save();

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
  ctx.fillStyle = 'rgba(31, 42, 68, 0.25)';
  ctx.beginPath();
  ctx.roundRect(badgeX + 8, badgeY + 12, badgeW, badgeH, 30);
  ctx.fill();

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

function generateThumbnail() {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // 1. Background
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 2. Center Shadow Circle
  const bgCircleY = 840;
  const bgCircleR = 490;
  ctx.fillStyle = '#F3EDE2';
  ctx.beginPath();
  ctx.arc(WIDTH / 2, bgCircleY, bgCircleR, 0, Math.PI * 2);
  ctx.fill();

  // 3. Title at the upper side of the shadow circle (centered at Y = 350)
  drawThumbnailTitle(ctx, WIDTH / 2, 340);

  // 4. Cutting Board
  drawRoundedRect(ctx, 160, 960, 760, 220, 35, PALETTE.boardWood, true);
  drawRoundedRect(ctx, 185, 985, 710, 170, 25, PALETTE.boardShadow, false);

  // 5. Sam on the LEFT with knife
  drawSam(ctx, 360, 680, 0.95, {
    eyeState: 'watering',
    holdingKnife: true,
    headBob: 0
  });

  // 6. Ollie on the RIGHT on cutting board with boxing gloves
  drawOllie(ctx, 680, 980, 0.95, {
    glovePose: 'ready',
    bob: 0,
    gloveBob: 0,
    eyeState: 'smug'
  });

  // Export PNG and JPG
  const pngPath = path.join(__dirname, 'thumbnail_video_1.png');
  const jpgPath = path.join(__dirname, 'thumbnail_video_1.jpg');

  fs.writeFileSync(pngPath, canvas.toBuffer('image/png'));
  fs.writeFileSync(jpgPath, canvas.toBuffer('image/jpeg'));

  console.log(`✅ Thumbnail generated successfully!`);
  console.log(`PNG: ${pngPath}`);
  console.log(`JPG: ${jpgPath}`);

  return { pngPath, jpgPath };
}

if (require.main === module) {
  generateThumbnail();
}

module.exports = {
  drawThumbnailTitle,
  generateThumbnail
};
