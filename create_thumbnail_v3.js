/**
 * create_thumbnail_v3.js - High-CTR Shorts Thumbnail Generator for Video #3
 * Topic: "Why Does Ice Float On Water? 🧊"
 */

const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_3');

console.log('Rendering high-resolution thumbnail for Video #3...');

// Render frame at t = 1.2s where the title badge, floating ice, and Sam are all pristine
const canvas = renderFrame(1.2);

const pngPath = path.join(__dirname, 'thumbnail_video_3.png');
const jpgPath = path.join(__dirname, 'thumbnail_video_3.jpg');

// Save PNG
const pngBuffer = canvas.toBuffer('image/png');
fs.writeFileSync(pngPath, pngBuffer);
console.log(`Saved PNG: ${pngPath}`);

// Save JPG
const jpgBuffer = canvas.toBuffer('image/jpeg', { quality: 0.95 });
fs.writeFileSync(jpgPath, jpgBuffer);
console.log(`Saved JPG: ${jpgPath}`);

console.log('Thumbnail generation complete!');
