/** Shapes shared by several videos. */

const n = (v) => Number(v).toFixed(1);
const grad = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const ball = (id, stops, pos = 'cx="0.38" cy="0.32" r="0.75"') => `<radialGradient id="${id}" ${pos}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const glow = (id, color) => ball(id, [[0, color, 0.95], [0.35, color, 0.5], [1, color, 0]], 'cx="0.5" cy="0.5" r="0.5"');
const stage = (id) => `<rect x="-200" y="-200" width="1480" height="2320" fill="url(#${id})"/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(Math.max(r, 0))}" fill="${fill}" ${extra}/>`;

/** A clear bubble with a highlight. */
const bubble = (x, y, r, o = 1) => `<g opacity="${n(o * 10) / 10}">${circle(x, y, r, 'url(#bub)', 'stroke="#fff" stroke-width="5"')}<ellipse cx="${n(x - r * 0.36)}" cy="${n(y - r * 0.42)}" rx="${n(r * 0.24)}" ry="${n(r * 0.14)}" fill="#fff" transform="rotate(-35 ${n(x - r * 0.36)} ${n(y - r * 0.42)})"/></g>`;
const BUBBLE = ball('bub', [[0, '#ffffff', 0.65], [0.7, '#cfeeff', 0.3], [1, '#ffffff', 0.6]]);

/** A head in profile with shoulders, facing left. */
const HEAD = 'M1100 2000 C1080 1240 700 1160 625 1010 L600 800 C720 740 800 620 800 440 C800 200 640 60 430 60 C240 60 130 190 130 340 C130 390 110 420 90 460 C70 500 40 545 35 565 C35 592 70 595 92 598 C80 625 68 640 78 655 C95 665 98 668 98 672 C88 690 80 702 92 718 C102 735 102 750 96 775 C96 832 150 848 230 832 C290 822 320 850 320 900 C325 1090 250 1130 60 1200 C-60 1260 -120 1500 -140 2000 Z';

/** Evenly spread but unordered 0..1 value for item i. */
const scatter = (i) => (i * 0.618034) % 1;

/** Moves 0..1 through a loop, shifted per item. */
const flow = (t, seconds, shift) => (((t / seconds + shift) % 1) + 1) % 1;

module.exports = { n, grad, ball, glow, stage, circle, bubble, BUBBLE, HEAD, flow, scatter };
