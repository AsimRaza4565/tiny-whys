/**
 * render_preview_v5.js - Generates preview frames for all 8 scenes of Video #5
 */

const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine_video_5');

const timings = JSON.parse(fs.readFileSync(path.join(__dirname, 'scene_timings_video_5.json'), 'utf8'));

const previewNames = [
  'v5_preview_s1_hook.png',
  'v5_preview_s2_useless_bumps.png',
  'v5_preview_s3_arrector_pili.png',
  'v5_preview_s4_adrenaline_zap.png',
  'v5_preview_s5_trapped_air.png',
  'v5_preview_s6_predator_puff.png',
  'v5_preview_s7_music_chills.png',
  'v5_preview_s8_outro.png'
];

console.log('Rendering preview frames for Video #5...');
timings.forEach((sc, idx) => {
  const t = sc.start + Math.min(1.5, sc.duration * 0.35);
  const canvas = renderFrame(t);
  const buffer = canvas.toBuffer('image/png');
  const outPath = path.join(__dirname, previewNames[idx]);
  fs.writeFileSync(outPath, buffer);
  console.log(`✓ Rendered Scene ${sc.scene_id} (t=${t.toFixed(2)}s) -> ${previewNames[idx]}`);
});
console.log('Done rendering previews!');
