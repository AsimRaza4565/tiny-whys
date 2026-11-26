const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_3');

const testTimes = [
  { name: 'v3_preview_s1_hook.png', t: 1.0 },
  { name: 'v3_preview_s3_water.png', t: 17.5 },
  { name: 'v3_preview_s5_lattice.png', t: 33.0 },
  { name: 'v3_preview_s7_lake.png', t: 46.0 },
  { name: 'v3_preview_s8_outro.png', t: 54.0 }
];

console.log('Rendering Video #3 preview frames...');
for (const item of testTimes) {
  const canvas = renderFrame(item.t);
  const buf = canvas.toBuffer('image/png');
  fs.writeFileSync(item.name, buf);
  console.log(`Saved: ${item.name} at t=${item.t}s`);
}
console.log('All preview frames rendered successfully!');
