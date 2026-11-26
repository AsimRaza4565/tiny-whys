/**
 * generate_thumbnail_v5.js - Generates thumbnail for Video #5
 * Topic: "Why Do You Get Goosebumps? 🥶"
 */

const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_5');

console.log('Generating high-retention thumbnail for Video #5...');
const canvas = renderFrame(0.8); // Frame inside 0-2.8s with title banner, macro skin bumps, howling wolf, and hook caption

const pngBuffer = canvas.toBuffer('image/png');
const pngPath = path.join(__dirname, 'thumbnail_video_5.png');
fs.writeFileSync(pngPath, pngBuffer);
console.log(`✓ Saved ${pngPath}`);

const jpgBuffer = canvas.toBuffer('image/jpeg');
const jpgPath = path.join(__dirname, 'thumbnail_video_5.jpg');
fs.writeFileSync(jpgPath, jpgBuffer);
console.log(`✓ Saved ${jpgPath}`);

console.log('Thumbnail generation complete!');
