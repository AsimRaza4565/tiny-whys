/** Drawings for #22 (rain smell). Keys are line numbers in the script. */

const { mix, ease, label } = require('../scene_engine');
const { n, grad, ball, glow, stage, circle, bubble, BUBBLE, HEAD, flow, scatter } = require('./parts');

const DEFS = `<defs>${BUBBLE}
  ${grad('storm', [[0, '#26415f'], [1, '#7fa9bd']])}${grad('soil', [[0, '#7b4a28'], [0.3, '#56311a'], [1, '#24130a']])}${grad('germ', [[0, '#b9f27c'], [1, '#3f9b3a']])}
  ${ball('drop', [[0, '#e9faff', 0.95], [0.55, '#7fd0f5', 0.75], [1, '#2b86c4', 0.9]])}${ball('stone', [[0, '#b99b80'], [1, '#5e4330']])}${glow('smell', '#b6ff5c')}${grad('face', [[0, '#f3bd98'], [1, '#c97f5d']])}</defs>`;

const stones = (top) => Array.from({ length: 26 }, (_, i) => `<ellipse cx="${(i * 227) % 1120 - 20}" cy="${top + 50 + (i * 149) % 1150}" rx="${26 + (i % 4) * 15}" ry="${18 + (i % 4) * 10}" fill="url(#stone)" opacity="0.8"/>`).join('');
const ground = (top) => {
  let d = `M-20 1920 L-20 ${top}`;
  for (let x = 0; x <= 1100; x += 55) d += ` Q${x - 27} ${top - 22 + (x * 7) % 26} ${x} ${top + (x * 3) % 14}`;
  return `<path d="${d} L1100 1920 Z" fill="url(#soil)" stroke="#a06a3d" stroke-width="10"/>${stones(top)}`;
};
const puff = (x, y, r, o = 1) => `<g opacity="${o.toFixed(2)}">${circle(x, y, r * 2.4, 'url(#smell)')}${circle(x, y, r * 0.6, '#e6ffc2')}</g>`;

function bacterium(x, y, turn, t, s = 1) {
  const tail = [0, 1, 2].map((i) => `<path d="M-120 ${i * 22 - 22} q-45 ${n(34 * Math.sin(t * 6 + i))} -90 0 t-80 ${n(16 * Math.sin(t * 5 + i))}" stroke="#7fcf57" stroke-width="8" stroke-linecap="round" fill="none"/>`).join('');
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn + Math.sin(t * 2 + x) * 5)}) scale(${s})">${tail}<rect x="-130" y="-62" width="260" height="124" rx="62" fill="url(#germ)" stroke="#1f5a22" stroke-width="8"/>
    <rect x="-90" y="-42" width="150" height="22" rx="11" fill="#eaffd0" opacity="0.7"/>${[-60, 0, 58].map((dx, i) => circle(dx, 14 + (i % 2) * 8, 15, '#2c7a2c', 'opacity="0.6"')).join('')}</g>`;
}

function germs(p, t) {
  const spots = [[330, 640, -18, 1.25], [760, 820, 14, 1.35], [300, 1010, 8, 1.1], [830, 520, -8, 0.8]];
  let smell = '';
  for (let i = 0; i < 18; i++) {
    const k = flow(t, 2.4, i / 18);
    const [x, y] = spots[i % 4];
    const a = i * 2.1;
    smell += puff(x + Math.cos(a) * (70 + k * 190), y + Math.sin(a) * (50 + k * 130), 26, Math.sin(k * Math.PI) * ease(p, 0.15, 0.4));
  }
  return `${DEFS}${stage('storm')}${ground(330)}${smell}${spots.map(([x, y, r, s]) => bacterium(x, y, r, t, s)).join('')}`;
}

/** A raindrop that has just landed on the soil, seen from the side and very close. */
function landed(spread, inside, t) {
  const w = mix(190, 410, spread);
  const h = mix(520, 430, spread);
  return `${DEFS}${stage('storm')}<path d="M${n(540 - w)} 1010 C${n(540 - w - 60)} ${n(1010 - h * 1.28)} ${n(540 + w + 60)} ${n(1010 - h * 1.28)} ${n(540 + w)} 1010 Z" fill="url(#drop)" stroke="#e9faff" stroke-width="9"/>
    <ellipse cx="${n(540 - w * 0.45)}" cy="${n(1010 - h * 0.66)}" rx="56" ry="28" transform="rotate(-38 ${n(540 - w * 0.45)} ${n(1010 - h * 0.66)})" fill="#fff" opacity="0.85"/>${inside}${ground(1000)}`;
}

const SPOTS = [-290, -195, -100, 0, 95, 200, 300];

function trap(p, t) {
  if (p < 0.22) {
    const y = mix(-250, 800, (p / 0.22) ** 2);
    return `${DEFS}${stage('storm')}<path d="M540 ${n(y - 260)} C600 ${n(y - 110)} 710 ${n(y - 20)} 710 ${n(y + 60)} A170 170 0 0 1 370 ${n(y + 60)} C370 ${n(y - 20)} 480 ${n(y - 110)} 540 ${n(y - 260)} Z" fill="url(#drop)" stroke="#e9faff" stroke-width="9"/>${ground(1000)}`;
  }
  const air = SPOTS.map((x, i) => bubble(540 + x, 950 - (i % 2) * 26, (34 + (i % 3) * 11) * ease(p, 0.35 + i * 0.03, 0.55 + i * 0.03) * (1 + 0.04 * Math.sin(t * 6 + i)))).join('');
  return landed(ease(p, 0.22, 0.4), air, t);
}

function burst(p, t) {
  let air = '';
  let spray = '';
  for (let i = 0; i < 14; i++) {
    const k = flow(t, 1.5, scatter(i));
    const x = 540 + SPOTS[i % 7] * 0.9;
    const top = 1010 - 400 * Math.sqrt(Math.max(0, 1 - (SPOTS[i % 7] / 430) ** 2));
    if (k < 0.55) air += bubble(x, mix(950, top, k / 0.55), 26 + (i % 3) * 9);
    else for (let j = -1; j <= 1; j++) { const s = (k - 0.55) / 0.45; spray += puff(x + (j * 90 + SPOTS[(i * 3) % 7] * 0.3) * s, top - (300 + (i % 4) * 60 + (j ? 0 : 110)) * s + 90 * s * s, 24, 1 - s * 0.8); }
  }
  return landed(1, air, t) + spray;
}

function wind(p, t) {
  let smell = '';
  for (let i = 0; i < 24; i++) {
    const k = flow(t, 3, scatter(i));
    const lane = (i * 7) % 11 - 5;
    smell += puff(mix(-40, 585, k), mix(860 + lane * 34, 712 + lane * 7, k) + Math.sin(k * 6 + i) * 30 * (1 - k), 14 + (i % 4) * 4, Math.min(1, k * 6, (1 - k) * 8));
  }
  const gusts = [0, 1, 2, 3].map((i) => { const k = flow(t, 2.2, i / 4); return `<path d="M${n(k * 700 - 240)} ${330 + i * 120} q90 -50 180 0 t180 0" stroke="#e9f7ff" stroke-width="12" stroke-linecap="round" fill="none" opacity="${n(0.7 * Math.sin(k * Math.PI))}"/>`; }).join('');
  return `${DEFS}${stage('storm')}${gusts}${ground(1060)}<g transform="translate(545 130)"><path d="${HEAD}" fill="url(#face)" stroke="#7d4530" stroke-width="9"/><path d="M62 572 q26 -18 44 8" stroke="#7d4530" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M168 400 q44 26 84 -4" stroke="#5a2d1d" stroke-width="11" fill="none" stroke-linecap="round"/></g>${smell}`;
}

module.exports = {
  4: (p, t) => germs(p, t) + label('GEOSMIN', 560, 230, 490, 560, ease(p, 0.3, 0.42)),
  8: trap,
  9: burst,
  10: wind
};
