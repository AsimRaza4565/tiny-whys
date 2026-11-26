const fs = require('fs');
const path = require('path');
const { renderFrame } = require('./render_engine');

const CHECK_FRAMES = [
  // Scene 1
  { scene: 1, name: 'scene1_first', t: 0.2, desc: 'Sam & Ollie at cutting board, opening shot' },
  { scene: 1, name: 'scene1_mid',   t: 3.0, desc: 'Ollie bobs boxing gloves, Sam eyes begin watering' },
  { scene: 1, name: 'scene1_last',  t: 5.8, desc: 'End of scene 1, transition to cells' },

  // Scene 2
  { scene: 2, name: 'scene2_first', t: 6.2, desc: 'Cell cutaway appears' },
  { scene: 2, name: 'scene2_mid',   t: 9.7, desc: '9 cells with blue & orange dots in separate corners' },
  { scene: 2, name: 'scene2_last',  t: 13.3, desc: 'Cells stable before knife approaches' },

  // Scene 3
  { scene: 3, name: 'scene3_first', t: 13.7, desc: 'Knife approaches onion cutaway' },
  { scene: 3, name: 'scene3_mid',   t: 16.7, desc: 'Knife slices down, cells pop, chemicals rush & mix' },
  { scene: 3, name: 'scene3_last',  t: 19.8, desc: 'Chemicals blended into green droplet with spark' },

  // Scene 4
  { scene: 4, name: 'scene4_first', t: 20.2, desc: 'Ollie at bottom, gas begins to form' },
  { scene: 4, name: 'scene4_mid',   t: 23.2, desc: 'Soft green gas wisps drift up to Sam\'s face' },
  { scene: 4, name: 'scene4_last',  t: 26.3, desc: 'Sam squints as gas reaches eyes' },

  // Scene 5
  { scene: 5, name: 'scene5_first', t: 26.7, desc: 'Close-up of eye, stinging alert starts' },
  { scene: 5, name: 'scene5_mid',   t: 29.7, desc: 'Alert arrow travels to friendly cartoon brain' },
  { scene: 5, name: 'scene5_last',  t: 32.8, desc: 'Brain shows exclamation mark bubble' },

  // Scene 6
  { scene: 6, name: 'scene6_first', t: 33.2, desc: 'Tears begin forming to wash gas away' },
  { scene: 6, name: 'scene6_mid',   t: 37.2, desc: 'Sam wiping eyes with towel, gas washed clean' },
  { scene: 6, name: 'scene6_last',  t: 41.3, desc: 'Sam smiling happily ^_^ with clean eyes' },

  // Scene 7
  { scene: 7, name: 'scene7_first', t: 42.5, desc: 'Tip 1: Sharp knife with edge gleam' },
  { scene: 7, name: 'scene7_mid',   t: 46.5, desc: 'Tip 2: Fridge with Ollie chilling inside' },
  { scene: 7, name: 'scene7_last',  t: 50.0, desc: 'Tip 3: Small fan blowing gentle breeze' },

  // Scene 8
  { scene: 8, name: 'scene8_first', t: 51.7, desc: 'Ollie on cutting board smirks' },
  { scene: 8, name: 'scene8_mid',   t: 54.7, desc: 'Ollie waves playfully with glove on hip' },
  { scene: 8, name: 'scene8_last',  t: 57.8, desc: 'Sam returns beside Ollie for seamless loop return' },
];

const outDir = path.join(__dirname, 'quality_check_frames');
fs.mkdirSync(outDir, { recursive: true });

console.log(`Rendering ${CHECK_FRAMES.length} quality check frames...`);
CHECK_FRAMES.forEach((cf, idx) => {
  const canvas = renderFrame(cf.t);
  const filePath = path.join(outDir, `${cf.name}.png`);
  fs.writeFileSync(filePath, canvas.toBuffer('image/png'));
  console.log(`[${idx+1}/${CHECK_FRAMES.length}] Saved ${cf.name}.png (t=${cf.t}s): ${cf.desc}`);
});

console.log('All quality check frames rendered successfully!');
