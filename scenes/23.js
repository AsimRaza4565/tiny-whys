/** Drawings for #23 (chili). Keys are line numbers in the script. */

const { mix, ease, label } = require('../scene_engine');
const { n, grad, ball, glow, stage, circle, HEAD, flow, scatter } = require('./parts');

const DEFS = `<defs>
  ${grad('night', [[0, '#2b0f3a'], [1, '#7a2048']])}${grad('green', [[0, '#0f3d3a'], [1, '#3a8f5c']])}${grad('tongue', [[0, '#ff9aa5'], [0.25, '#e8596f'], [1, '#7e1f3c']])}
  ${grad('chili', [[0, '#ff5a3c'], [1, '#b80f1a']])}${grad('flesh', [[0, '#ffd9a6'], [1, '#ffb37a']])}${ball('cap', [[0, '#fff3b0'], [0.4, '#ffa51f'], [1, '#d9480f']])}${ball('water', [[0, '#f0fbff'], [0.5, '#6cc5f5'], [1, '#1f78c1']])}
  ${ball('milk', [[0, '#ffffff'], [0.7, '#f3f4fb'], [1, '#b9c2dd']])}${grad('gate', [[0, '#8fd3ff'], [1, '#2a62b8']])}${grad('hot', [[0, '#ffe14a'], [1, '#f0441f']])}${glow('fire', '#ff7a1f')}${glow('spark', '#ffe94a')}
  ${grad('face', [[0, '#f3bd98'], [1, '#c97f5d']])}${ball('brain', [[0, '#ffc9d4'], [1, '#dd6f8d']])}</defs>`;

const capsaicin = (x, y, s = 1) => circle(x, y, 92 * s, 'url(#fire)', 'opacity="0.8"') + circle(x, y, 44 * s, 'url(#cap)', 'stroke="#8f2c06" stroke-width="6"');

function chili(p, t) {
  const drops = [[300, 395], [385, 520], [455, 640], [530, 745], [615, 840], [705, 925]].map(([x, y], i) => capsaicin(x + 14, y, ease(p, 0.2 + i * 0.05, 0.4 + i * 0.05) * (0.85 + 0.08 * Math.sin(t * 5 + i)))).join('');
  const seeds = [[255, 500], [350, 635], [430, 760], [520, 865], [420, 430], [505, 560], [590, 670], [680, 780]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="30" ry="21" fill="#fff4cf" stroke="#c79a4a" stroke-width="5" transform="rotate(${i * 37} ${x} ${y})"/>`).join('');
  return `${DEFS}${stage('green')}<path d="M300 250 C270 170 200 150 130 90" stroke="#3f7d2a" stroke-width="46" stroke-linecap="round" fill="none"/>
    <path d="M160 300 C230 190 400 210 500 330 C640 500 760 720 960 1040 C700 1070 480 1010 330 840 C200 690 110 480 160 300 Z" fill="url(#chili)" stroke="#7c0812" stroke-width="10"/>
    <path d="M205 330 C270 260 380 270 455 365 C590 540 700 740 860 985 C680 985 510 930 375 790 C255 650 165 470 205 330 Z" fill="url(#flesh)"/>
    <path d="M285 320 C420 560 600 790 800 960" stroke="#fffaf0" stroke-width="56" stroke-linecap="round" fill="none"/>${seeds}${drops}`;
}

const GATES = [190, 540, 890];
/** The surface of the mouth with its heat sensors; heat 0..1 lights them up. */
function mouth(heat, above, t, bg = 'night') {
  const bumps = Array.from({ length: 12 }, (_, i) => `<ellipse cx="${i * 100 - 10}" cy="850" rx="64" ry="38" fill="#ff9aa5"/>`).join('');
  const gates = GATES.map((x, i) => `${heat > 0 ? `<ellipse cx="${x}" cy="790" rx="${n(190 + 14 * Math.sin(t * 9 + i))}" ry="190" fill="url(#fire)" opacity="${n(heat)}"/>` : ''}
    <path d="M${x} 900 L${x} 1130" stroke="${heat > 0.5 ? '#ffd64a' : '#b98aa0'}" stroke-width="24" stroke-linecap="round"/>
    <path d="M${x - 95} 720 C${x - 95} 860 ${x - 60} 930 ${x} 930 C${x + 60} 930 ${x + 95} 860 ${x + 95} 720 L${x + 54} 720 C${x + 54} 800 ${x + 30} 822 ${x} 822 C${x - 30} 822 ${x - 54} 800 ${x - 54} 720 Z" fill="url(#${heat > 0.5 ? 'hot' : 'gate'})" stroke="#1d1438" stroke-width="9" stroke-linejoin="round"/>`).join('');
  const sparks = heat > 0.5 ? GATES.map((x, i) => circle(x, 920 + flow(t, 0.7, i / 3) * 210, 46, 'url(#spark)')).join('') : '';
  return `${DEFS}${stage(bg)}<rect x="-20" y="850" width="1120" height="1300" fill="url(#tongue)"/>${bumps}<path d="M-20 1130 L1100 1130" stroke="${heat > 0.5 ? '#ffd64a' : '#b98aa0'}" stroke-width="24"/>${gates}${sparks}${above}`;
}

const flame = (x, y, s, t) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s * 10) / 10} ${(s * (1 + 0.07 * Math.sin(t * 11 + x))).toFixed(2)})"><path d="M0 -150 C30 -80 95 -50 90 30 C86 95 40 120 0 120 C-40 120 -86 95 -90 30 C-92 -20 -50 -40 -40 -90 C-20 -70 -10 -100 0 -150 Z" fill="url(#hot)" stroke="#a62a08" stroke-width="7"/><path d="M0 -20 C20 10 44 30 40 64 C36 92 20 104 0 104 C-20 104 -38 90 -40 62 C-40 30 -14 20 0 -20 Z" fill="#fff3a8"/></g>`;

function heatSensor(p, t) {
  const y = mix(220, 590, ease(p, 0.05, 0.5));
  return mouth(ease(p, 0.45, 0.6), GATES.map((x, i) => flame(x, y + Math.sin(t * 3 + i) * 10, 1.1, t)).join(''), t);
}

function dock(p, t) {
  const y = mix(180, 762, ease(p, 0.05, 0.5));
  return mouth(ease(p, 0.48, 0.6), GATES.map((x, i) => capsaicin(x + Math.sin(t * 3 + i) * 22 * (1 - ease(p, 0.2, 0.5)), y, 1.1)).join(''), t);
}

function alarm(p, t) {
  const go = (k) => { const u = 1 - k; return [u * u * 190 + 2 * u * k * 560 + k * k * 450, u * u * 690 + 2 * u * k * 760 + k * k * 400]; };
  const sparks = [0, 1, 2, 3].map((i) => circle(...go(flow(t, 0.9, i / 4)), 58, 'url(#spark)')).join('');
  const on = ease(p, 0.25, 0.45);
  const beat = 0.75 + 0.25 * Math.sin(t * 12);
  const folds = ['M300 300 q60 -70 130 -20 t130 -10', 'M270 380 q80 -50 140 10 t190 -20', 'M330 220 q80 -50 150 0 t90 30', 'M320 450 q70 -30 130 10 t150 -30'].map((d) => `<path d="${d}" stroke="#a83a5e" stroke-width="13" stroke-linecap="round" fill="none"/>`).join('');
  return `${DEFS}${stage('night')}<circle cx="560" cy="560" r="760" fill="url(#fire)" opacity="${n(0.5 * on * beat)}"/><g transform="translate(120 190)"><path d="${HEAD}" fill="url(#face)" stroke="#7d4530" stroke-width="9"/>
    <path d="M168 400 q40 -26 70 4" stroke="#5a2d1d" stroke-width="11" fill="none" stroke-linecap="round"/>
    <ellipse cx="450" cy="330" rx="330" ry="300" fill="url(#fire)" opacity="${n(on * beat)}"/><path d="M240 360 C210 220 340 130 460 140 C600 130 710 230 690 360 C690 450 620 500 540 480 C440 520 260 500 240 360 Z" fill="url(#brain)" stroke="#a83a5e" stroke-width="9"/>${folds}
    <path d="M190 690 Q560 760 450 400" stroke="#ffd64a" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M100 668 L215 662" stroke="#7d4530" stroke-width="9" stroke-linecap="round"/><ellipse cx="200" cy="692" rx="72" ry="26" fill="#e8465f" stroke="#8f1d35" stroke-width="6"/>${sparks}</g>`;
}

const stuck = (t) => GATES.map((x, i) => capsaicin(x, 762 + Math.sin(t * 6 + i) * 3, 1.1)).join('');

function waterFails(p, t) {
  const drops = Array.from({ length: 12 }, (_, i) => {
    const k = flow(t, 1.7, scatter(i));
    const x = mix(-120, 1200, k);
    const y = 400 + (i % 4) * 78 + Math.abs(Math.sin(k * 9)) * 50;
    return circle(x, y, 52 + (i % 3) * 14, 'url(#water)', 'stroke="#0f4f8a" stroke-width="6"') + `<ellipse cx="${n(x - 18)}" cy="${n(y - 22)}" rx="15" ry="9" fill="#fff"/>`;
  }).join('');
  return mouth(1, stuck(t) + drops, t);
}

function milkWorks(p, t) {
  const parts = GATES.map((x, i) => {
    const come = ease(p, 0.02 + i * 0.05, 0.35 + i * 0.05);
    const go = ease(p, 0.6 + i * 0.05, 0.98);
    const y = mix(mix(150, 690, come), 120, go);
    const cx = x + go * 120;
    const held = go > 0 ? y + 60 : 762;
    const blob = [[-70, -10, 62], [0, -62, 74], [70, -10, 62], [-40, -50, 56], [42, -50, 56]].map(([dx, dy, r]) => circle(cx + dx, y + dy + Math.sin(t * 4 + dx) * 5, r, 'url(#milk)', 'stroke="#8792b8" stroke-width="6"')).join('');
    return capsaicin(go > 0 ? cx : x, held, 1.1) + blob;
  }).join('');
  return mouth(1 - ease(p, 0.65, 0.8), parts, t);
}

module.exports = {
  4: (p, t) => chili(p, t) + label('CAPSAICIN', 760, 400, 555, 715, ease(p, 0.3, 0.42)),
  5: (p, t) => heatSensor(p, t) + label('HEAT SENSOR', 540, 1050, 540, 905, ease(p, 0.05, 0.2)),
  6: dock,
  7: alarm,
  9: waterFails,
  10: (p, t) => milkWorks(p, t) + label('MILK PROTEIN', 540, 330, 540, 560, ease(p, 0.15, 0.25) * (1 - ease(p, 0.55, 0.6)))
};
