const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs');

const captions = JSON.parse(fs.readFileSync('global_captions.json', 'utf8'));
const canvas = createCanvas(1080, 1920);
const ctx = canvas.getContext('2d');
ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';

let maxWidth = 0;
let longestLine = '';

captions.forEach((c, idx) => {
  c.lines.forEach(l => {
    const w = ctx.measureText(l).width;
    if (w > maxWidth) {
      maxWidth = w;
      longestLine = l;
    }
  });
});

console.log('Max line width in px:', maxWidth.toFixed(1), 'px');
console.log('Longest line:', longestLine);
console.log('Safe width (left margin 90 to right margin 990 = 900px):', 900);
if (maxWidth <= 900) {
  console.log('ALL CAPTIONS STRICTLY FIT INSIDE SAFE ZONE!');
} else {
  console.log('WARNING: Some captions exceed safe zone!');
}
