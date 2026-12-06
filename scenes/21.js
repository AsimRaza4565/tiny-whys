/** Drawings for #21 (bread). Keys are line numbers in the script. */

const { mix, ease, camera, label } = require('../scene_engine');
const { n, grad, ball, glow, stage, circle, bubble, BUBBLE, flow } = require('./parts');

const DEFS = `<defs>${BUBBLE}
  ${grad('dough', [[0, '#8a4b1f'], [0.5, '#d18b45'], [1, '#7a3d17']])}${grad('kitchen', [[0, '#13405a'], [1, '#2f8f8b']])}${grad('oven', [[0, '#1a0a08'], [0.6, '#5c1d0c'], [1, '#c2410c']])}
  ${ball('yeast', [[0, '#fffbe0'], [0.5, '#ffe08a'], [1, '#e39a2d']])}${ball('loaf', [[0, '#ffeec9'], [0.7, '#f6cf8d'], [1, '#e0a355']])}
  ${grad('crust', [[0, '#e08a35'], [1, '#93480f']])}${grad('bowl', [[0, '#f4f7fb'], [1, '#93a9c4']])}${glow('heat', '#ff9a3c')}</defs>`;

const back = () => stage('dough') + Array.from({ length: 22 }, (_, i) => circle((i * 211) % 1150 - 30, (i * 307) % 1920, 70 + (i % 5) * 34, '#f3bf76', 'opacity="0.13"')).join('');

/** One yeast cell. awake: 0 asleep, 1 awake; mouth: 0 closed, 1 wide open. */
function yeast(x, y, r, { awake = 1, mouth = 0.2 } = {}) {
  const eye = (dx) => (awake ? circle(x + dx * r, y - r * 0.18, r * 0.13, '#3b1d08') + circle(x + dx * r + r * 0.04, y - r * 0.23, r * 0.045, '#fff')
    : `<path d="M${n(x + dx * r - r * 0.13)} ${n(y - r * 0.18)} q${n(r * 0.13)} ${n(r * 0.14)} ${n(r * 0.26)} 0" stroke="#3b1d08" stroke-width="${n(r * 0.05)}" stroke-linecap="round" fill="none"/>`);
  return `${circle(x + r * 0.86, y - r * 0.62, r * 0.42, 'url(#yeast)', 'stroke="#a5601a" stroke-width="7"')}${circle(x, y, r, 'url(#yeast)', 'stroke="#a5601a" stroke-width="7"')}
    ${eye(-0.32)}${eye(0.32)}<ellipse cx="${n(x)}" cy="${n(y + r * 0.3)}" rx="${n(r * 0.22)}" ry="${n(r * (0.04 + 0.2 * mouth))}" fill="#7a2413"/>`;
}

const crystal = (x, y, s, turn) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${n(s)})"><path d="M0 -44 L40 -22 L40 24 L0 46 L-40 24 L-40 -22 Z" fill="#fff" stroke="#9cc3dd" stroke-width="6"/><path d="M0 2 L40 -22 M0 2 L-40 -22 M0 2 L0 46" stroke="#b9d8ea" stroke-width="5"/></g>`;
const CELLS = [[540, 640, 235], [140, 330, 120], [930, 300, 110], [150, 1010, 125], [930, 1000, 130]];

function eating(p, t) {
  let food = '';
  for (let i = 0; i < 9; i++) {
    const k = flow(t, 1.9, i / 9);
    const a = i * 2.4;
    food += k < 0.97 ? crystal(mix(540 + Math.cos(a) * 760, 540, k), mix(640 + Math.sin(a) * 760, 712, k), mix(1.5, 0.25, k ** 3), t * 80 + i * 40) : '';
  }
  return DEFS + back() + CELLS.map(([x, y, r], i) => yeast(x, y, r, { mouth: 0.5 + 0.5 * Math.sin(t * 13 + i) })).join('') + food;
}

function gas(p, t) {
  let b = '';
  for (let i = 0; i < 14; i++) {
    const k = flow(t, 2.6, i / 14);
    const [x, y, r] = CELLS[i % 5];
    b += bubble(x + Math.sin(i * 3 + k * 5) * 60, y - r * 0.7 - k * 560, (22 + (i % 4) * 16) * (0.4 + k), Math.min(1, (1 - k) * 4));
  }
  return DEFS + back() + CELLS.map(([x, y, r], i) => yeast(x, y, r * (1 + 0.025 * Math.sin(t * 8 + i)), { mouth: 0.8 })).join('') + b;
}

/** Holes in the dough: x, y (0 = bottom, 1 = top) and size. */
const HOLES = [[-250, 0.28, 46], [-130, 0.6, 62], [-20, 0.25, 54], [60, 0.72, 58], [150, 0.4, 66], [270, 0.3, 44], [-270, 0.55, 34], [-60, 0.46, 34], [235, 0.6, 40], [-160, 0.2, 30], [60, 0.12, 28]];

function bowl(rise, { gluten = 1, gasSize = 1, leak = 0 }, t) {
  const top = mix(800, 420, rise);
  const body = `M150 ${top + 110} C${mix(160, 90, rise)} ${top - mix(45, 130, rise)} ${mix(920, 990, rise)} ${top - mix(45, 130, rise)} 930 ${top + 110} L880 1020 Q850 1100 740 1100 L340 1100 Q230 1100 200 1020 Z`;
  const y = (k) => 1060 - k * (1060 - top);
  const clip = `<clipPath id="in"><path d="${body}"/></clipPath>`;
  const strands = [0, 1, 2, 3, 4, 5].map((i) => {
    const k = 0.1 + i * 0.15;
    const wave = 40 * Math.sin(t * 1.5 + i);
    return `<path d="M180 ${n(y(k))} C380 ${n(y(k) - 90 + wave)} 660 ${n(y(k) + 90 - wave)} 900 ${n(y(k + 0.04))} M${230 + i * 115} 1090 C${200 + i * 130} ${n(y(0.35) + wave)} ${290 + i * 110} ${n(y(0.6))} ${220 + i * 128} ${n(top + 50)}" stroke="#a8622a" stroke-width="13" stroke-linecap="round" fill="none" stroke-dasharray="1400" stroke-dashoffset="${n(1400 * (1 - gluten))}"/>`;
  }).join('');
  const holes = HOLES.map(([x, k, r], i) => bubble(540 + x, y(k), r * gasSize * (0.95 + 0.05 * Math.sin(t * 4 + i)))).join('');
  let out = '';
  if (leak) for (let i = 0; i < 12; i++) { const k = flow(t, 1.8, i / 12); out += bubble(240 + (i * 193) % 620, 1030 - k * 860, 24 + (i % 4) * 12, Math.min(1, (1 - k) * 4)); }
  return `${DEFS}${stage('kitchen')}<ellipse cx="540" cy="1120" rx="480" ry="50" fill="#0b2c3a" opacity="0.5"/>
    <path d="${body}" fill="url(#loaf)" stroke="#a8622a" stroke-width="9"/>${clip}<g clip-path="url(#in)">${strands}</g>${leak ? out : holes}
    <path d="M95 830 L985 830 Q960 1140 720 1140 L360 1140 Q120 1140 95 830 Z" fill="url(#bowl)" fill-opacity="0.3" stroke="#e8f1fb" stroke-width="14"/>`;
}

function oven(p, t) {
  const g = ease(p, 0.05, 0.8);
  const w = mix(330, 420, g);
  const h = mix(250, 480, g);
  const bars = [230, 1090].map((y) => `<rect x="80" y="${y}" width="920" height="26" rx="13" fill="#ffb14a"/><ellipse cx="540" cy="${y + 13}" rx="560" ry="150" fill="url(#heat)" opacity="${n(0.65 + 0.2 * Math.sin(t * 5))}"/>`).join('');
  const waves = [200, 420, 660, 880].map((x, i) => { const k = flow(t, 1.6, i / 4); return `<path d="M${x} ${n(1060 - k * 160)} q34 -34 0 -68 t0 -68" stroke="#ffc46b" stroke-width="12" stroke-linecap="round" fill="none" opacity="${n(Math.sin(k * Math.PI))}"/>`; }).join('');
  const holes = HOLES.map(([x, k, r]) => circle(540 + x * mix(0.85, 1.12, g), 985 - k * h, r * mix(0.45, 1.02, g), '#fff3d6', 'stroke="#d99a4e" stroke-width="7"')).join('');
  return `${DEFS}${stage('oven')}${bars}${waves}<rect x="60" y="1020" width="960" height="16" fill="#8d8f98"/>
    <path d="M${540 - w} 1015 C${540 - w - 70} ${n(1015 - h * 1.35)} ${540 + w + 70} ${n(1015 - h * 1.35)} ${540 + w} 1015 Z" fill="url(#loaf)" stroke="url(#crust)" stroke-width="34" stroke-linejoin="round"/>${holes}`;
}

/** A heaped spoon of dried yeast; the camera dives in and the grains turn out to be sleeping cells. */
function spoonful(p, t) {
  const dive = ease(p, 0.1, 0.85);
  const k = ease(p, 0.3, 0.6);
  let grains = '';
  let cells = '';
  for (let i = 0; i < 140; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt((i + 0.5) / 140);
    const x = 540 + Math.cos(a) * d * 285;
    const y = 690 + Math.sin(a) * d * 165;
    grains += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="17" ry="11" fill="#d9a24e" stroke="#9a6220" stroke-width="3" transform="rotate(${(i * 47) % 180} ${n(x)} ${n(y)})"/>`;
    if (i % 2 === 0) cells += yeast(x, y + Math.sin(t * 2 + i) * 2, 19, { awake: 0, mouth: 0.1 });
  }
  const spoon = `<path d="M700 840 L1010 1500" stroke="#c9d3df" stroke-width="70" stroke-linecap="round"/>
    <ellipse cx="540" cy="700" rx="340" ry="230" fill="url(#bowl)" stroke="#e8f1fb" stroke-width="14"/>
    <ellipse cx="540" cy="690" rx="300" ry="180" fill="#b8792f"/>`;
  return DEFS + stage('kitchen') + camera(mix(1.4, 4.2, dive), 540, 690, `${spoon}<g opacity="${n(1 - k)}">${grains}</g><g opacity="${n(k)}">${cells}</g>`)
    + label('BILLIONS OF CELLS', 540, 1400, 540, 1200, ease(p, 0.6, 0.72));
}

module.exports = {
  2: (p, t) => camera(mix(1.5, 1, ease(p, 0, 0.7)), 540, 660, DEFS + back() + CELLS.map(([x, y, r], i) => yeast(x, y + Math.sin(t * 2 + i) * 10, r, { awake: 0, mouth: 0.1 })).join('')) + label('YEAST', 540, 1030, 540, 890, ease(p, 0.28, 0.4)),
  3: spoonful,
  5: eating,
  6: (p, t) => gas(p, t) + label('CARBON DIOXIDE', 540, 250, 540, 400, ease(p, 0.2, 0.35)),
  8: (p, t) => bowl(0, { gluten: 0, leak: 1 }, t),
  9: (p, t) => bowl(0.15, { gluten: ease(p, 0.05, 0.8), gasSize: 0 }, t) + label('GLUTEN', 540, 480, 540, 800, ease(p, 0.3, 0.42)),
  10: (p, t) => bowl(mix(0.15, 1, ease(p, 0.1, 0.9)), { gasSize: mix(0.3, 1.15, ease(p, 0, 0.9)) }, t),
  11: oven
};
