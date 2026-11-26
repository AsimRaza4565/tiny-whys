/**
 * render_preview_v4.js - Generates preview frames for all 8 scenes of Video #4
 */

const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_4');

const previewTimes = [
  { scene: 1, t: 1.2, name: 'v4_preview_s1_hook.png' },
  { scene: 2, t: 10.0, name: 'v4_preview_s2_sweetcorn.png' },
  { scene: 3, t: 15.5, name: 'v4_preview_s3_pressure_hull.png' },
  { scene: 4, t: 23.5, name: 'v4_preview_s4_water_drop.png' },
  { scene: 5, t: 31.5, name: 'v4_preview_s5_135psi_burst.png' },
  { scene: 6, t: 39.5, name: 'v4_preview_s6_40x_expansion.png' },
  { scene: 7, t: 47.0, name: 'v4_preview_s7_soak_tip.png' },
  { scene: 8, t: 54.0, name: 'v4_preview_s8_outro.png' }
];

console.log('Rendering preview frames for Video #4...');
for (const p of previewTimes) {
  const canvas = renderFrame(p.t);
  const buffer = canvas.toBuffer('image/png');
  const outPath = path.join(__dirname, p.name);
  fs.writeFileSync(outPath, buffer);
  console.log(`✓ Rendered Scene ${p.scene} (t=${p.t}s) -> ${p.name}`);
}
console.log('Done rendering previews!');
