/**
 * create_thumbnail_v2.js - Standalone Thumbnail Generator for Video #2
 * Topic: "Why is the Sky Blue?"
 * Creates 1080x1920 high-res thumbnail matching the first screen of the video.
 */

const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_2');

function generateThumbnail() {
  console.log('Generating high-res thumbnail for Video #2...');
  const canvas = renderFrame(0.0);

  const pngPath = path.join(__dirname, 'thumbnail_video_2.png');
  const jpgPath = path.join(__dirname, 'thumbnail_video_2.jpg');

  fs.writeFileSync(pngPath, canvas.toBuffer('image/png'));
  fs.writeFileSync(jpgPath, canvas.toBuffer('image/jpeg'));

  console.log('✅ Video #2 Thumbnail generated successfully!');
  console.log(`PNG: ${pngPath}`);
  console.log(`JPG: ${jpgPath}`);

  return { pngPath, jpgPath };
}

if (require.main === module) {
  generateThumbnail();
}

module.exports = { generateThumbnail };
