/**
 * generate_thumbnail_v4.js - Generates thumbnail for Video #4
 * Topic: "Why Does Popcorn Pop? 🍿"
 */

const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_4');

console.log('Generating high-retention thumbnail for Video #4...');
const canvas = renderFrame(1.0); // 1.0s has title card, burst anomaly, Sam startled, hook caption

// Save PNG
const pngBuffer = canvas.toBuffer('image/png');
const pngPath = path.join(__dirname, 'thumbnail_video_4.png');
fs.writeFileSync(pngPath, pngBuffer);
console.log(`✓ Saved ${pngPath}`);

// Save JPG
const jpgBuffer = canvas.toBuffer('image/jpeg');
const jpgPath = path.join(__dirname, 'thumbnail_video_4.jpg');
fs.writeFileSync(jpgPath, jpgBuffer);
console.log(`✓ Saved ${jpgPath}`);

console.log('Thumbnail generation complete!');
