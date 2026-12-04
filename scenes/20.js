/** Drawings for #20 (goosebumps). Keys are line numbers in the script. */

const { mix, ease, camera, label } = require('../scene_engine');

const SURFACE = 600;
const HAIRS = [130, 540, 950];
const n = (v) => v.toFixed(1);

const DEFS = `<defs>
  <linearGradient id="cold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b2a5b"/><stop offset="1" stop-color="#4aa3d8"/></linearGradient>
  <linearGradient id="calm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123047"/><stop offset="1" stop-color="#3f8f93"/></linearGradient>
  <linearGradient id="feel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1052"/><stop offset="1" stop-color="#a04bb5"/></linearGradient>
  <linearGradient id="dermis" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2a08e"/><stop offset="0.45" stop-color="#d9706c"/><stop offset="1" stop-color="#7d2f4a"/></linearGradient>
  <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdcc0"/><stop offset="1" stop-color="#f3b08f"/></linearGradient>
  <linearGradient id="muscle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a5c"/><stop offset="1" stop-color="#b3122c"/></linearGradient>
  <linearGradient id="hair" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b1710"/><stop offset="0.5" stop-color="#7a4a2c"/><stop offset="1" stop-color="#2b1710"/></linearGradient>
  <radialGradient id="bulb"><stop offset="0" stop-color="#ffd9a8"/><stop offset="1" stop-color="#c06a45"/></radialGradient>
  <radialGradient id="spark"><stop offset="0" stop-color="#fff"/><stop offset="0.3" stop-color="#ffe94a"/><stop offset="1" stop-color="#ffb300" stop-opacity="0"/></radialGradient>
  <radialGradient id="warm"><stop offset="0" stop-color="#ffd07a" stop-opacity="0.95"/><stop offset="1" stop-color="#ff7a2e" stop-opacity="0"/></radialGradient>
  <filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16"/></filter>
</defs>`;

const skinY = (x, lift) => SURFACE - HAIRS.reduce((sum, hx) => sum + 78 * lift * Math.exp(-(((x - hx) / 74) ** 2)), 0);

/** Closed shape under the skin line, `down` pixels below the surface. */
function under(lift, down) {
  let d = `M0 ${H_BOTTOM}`;
  for (let x = 0; x <= 1080; x += 12) d += ` L${x} ${n(skinY(x, lift) + down)}`;
  return `${d} L1080 ${H_BOTTOM} Z`;
}
const H_BOTTOM = 1920;

function follicle(x, lift, glow, hairLength) {
  const a = mix(42, 5, lift) * Math.PI / 180;
  const top = [x, skinY(x, lift)];
  const at = (len, side = 0) => [top[0] - Math.sin(a) * len + Math.cos(a) * side, top[1] + Math.cos(a) * len + Math.sin(a) * side];
  const pt = (len, side) => at(len, side).map(n).join(' ');
  const [fx, fy] = at(250, 20);
  const [ax, ay] = [x + 205, SURFACE + 92];
  const [dx, dy] = [ax - fx, ay - fy];
  const len = Math.hypot(dx, dy);
  const fat = 9500 / len; // a muscle gets thicker as it shortens
  const [nx, ny] = [-dy / len * fat, dx / len * fat];
  const q = (k, s) => `${n(fx + dx * k + nx * s)} ${n(fy + dy * k + ny * s)}`;
  const body = `M${q(0, 0.25)} C${q(0.25, 1)} ${q(0.75, 1)} ${q(1, 0.3)} L${q(1, -0.3)} C${q(0.75, -1)} ${q(0.25, -1)} ${q(0, -0.25)} Z`;
  const fibres = [-0.4, 0, 0.4].map((s) => `<path d="M${q(0.06, s * 0.4)} C${q(0.3, s)} ${q(0.7, s)} ${q(0.95, s * 0.5)}" stroke="#ffb1a1" stroke-opacity="0.65" stroke-width="4" fill="none"/>`).join('');
  return `
    ${glow > 0 ? `<path d="${body}" fill="#ffe14a" stroke="#ffe14a" stroke-width="46" opacity="${n(glow)}" filter="url(#blur)"/>` : ''}
    <path d="${body}" fill="url(#muscle)" stroke="#7a0c20" stroke-width="5"/>${fibres}
    <path d="M${pt(-4, -30)} L${pt(330, -24)} L${pt(330, 24)} L${pt(-4, 30)} Z" fill="#f7c2a3" stroke="#a9523f" stroke-width="5"/>
    <circle cx="${n(at(345)[0])}" cy="${n(at(345)[1])}" r="46" fill="url(#bulb)" stroke="#a9523f" stroke-width="5"/>
    <path d="M${pt(335, -11)} L${pt(0, -12)} Q${pt(-hairLength * 0.6, -14)} ${pt(-hairLength, 18)} Q${pt(-hairLength * 0.6, 10)} ${pt(0, 12)} L${pt(335, 11)} Z" fill="url(#hair)"/>`;
}

const NERVE = { y: 1035, to: (x) => [x + 70, SURFACE + 190] };

function nerves(t, power) {
  const branch = (x) => { const [bx, by] = NERVE.to(x); return `M${x - 40} ${NERVE.y} C${x + 60} ${NERVE.y} ${bx} ${by + 220} ${bx} ${by}`; };
  const lines = `M-20 ${NERVE.y} L1100 ${NERVE.y} ${HAIRS.map(branch).join(' ')}`;
  let sparks = '';
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.85 + i / 3) % 1;
    sparks += `<circle cx="${n(k * 1180 - 50)}" cy="${NERVE.y}" r="46" fill="url(#spark)"/>`;
    HAIRS.forEach((x) => {
      const [bx, by] = NERVE.to(x);
      const u = 1 - k;
      const bez = (a, b, c, d) => u ** 3 * a + 3 * u * u * k * b + 3 * u * k * k * c + k ** 3 * d;
      sparks += `<circle cx="${n(bez(x - 40, x + 60, bx, bx))}" cy="${n(bez(NERVE.y, NERVE.y, by + 220, by))}" r="40" fill="url(#spark)"/>`;
    });
  }
  return `<path d="${lines}" stroke="#6b4a00" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path d="${lines}" stroke="#ffd64a" stroke-width="11" fill="none" stroke-linecap="round"/><g opacity="${n(power)}">${sparks}</g>`;
}

function snow(t) {
  let s = '';
  for (let i = 0; i < 34; i++) {
    const x = (i * 197 + t * 60 * (1 + i % 3)) % 1120 - 20;
    const y = (i * 131 + t * 110 * (1 + (i % 4) / 3)) % 620;
    s += `<circle cx="${n(x)}" cy="${n(y)}" r="${4 + i % 5 * 2}" fill="#fff" opacity="${n(0.35 + (i % 4) * 0.15)}"/>`;
  }
  return s;
}

function notes(t) {
  return [0, 1, 2, 3, 4].map((i) => {
    const k = (t * 0.28 + i / 5) % 1;
    const x = 110 + i * 205 + Math.sin(t * 2 + i) * 22;
    return `<g transform="translate(${n(x)} ${n(520 - k * 420)}) scale(1.5) rotate(${n(Math.sin(t * 2 + i) * 12)})" opacity="${n(Math.sin(k * Math.PI))}" fill="#ffe14a">
      <ellipse cx="0" cy="0" rx="20" ry="15" transform="rotate(-20)"/><rect x="13" y="-78" width="7" height="78"/><path d="M13 -78 q34 12 30 46 q-8 -22 -30 -24 Z"/></g>`;
  }).join('');
}

const CELLS = Array.from({ length: 50 }, (_, i) => {
  const row = Math.floor(i / 10);
  return `<circle cx="${(i % 10) * 122 + (row % 2) * 61 - 10}" cy="${1400 + row * 108}" r="${58 + (i * 7) % 5}" fill="#f9bd5c" stroke="#b0683a" stroke-width="6"/>`;
}).join('');

/** A slice through the skin: hairs, their muscles and (optionally) the nerves. */
function skin({ lift = 0, glow = 0, nerve = null, sky = 'calm', air = '', hairLength = 360 }, t) {
  return `${DEFS}<rect width="1080" height="1920" fill="url(#${sky})"/>${air}
    <path d="${under(lift, 0)}" fill="url(#skin)" stroke="#fff1e2" stroke-width="8"/>
    <path d="${under(lift, 62)}" fill="url(#dermis)"/>${CELLS}
    ${nerve === null ? '' : nerves(t, nerve)}
    ${HAIRS.map((x) => follicle(x, lift, glow, hairLength)).join('')}`;
}

/** Fur lying flat, then standing up and holding warm air. */
function fur(p, t) {
  const up = ease(p, 0.1, 0.55);
  let back = '';
  let front = '';
  for (let i = 0; i < 64; i++) {
    const x = -160 + i * 21;
    const a = (mix(66, 12, up) + Math.sin(i * 2.3) * 7 + Math.sin(t * 2 + i) * 1.5) * Math.PI / 180;
    const len = 430 + (i * 37) % 90;
    const tip = [x + Math.sin(a) * len, 1030 - Math.cos(a) * len];
    const mid = [x + Math.sin(a * 0.6) * len * 0.5, 1030 - Math.cos(a * 0.6) * len * 0.5];
    const hair = `<path d="M${x - 11} 1040 Q${n(mid[0] - 10)} ${n(mid[1])} ${n(tip[0])} ${n(tip[1])} Q${n(mid[0] + 10)} ${n(mid[1])} ${x + 11} 1040 Z" fill="${['#8a4f24', '#b9713a', '#d99a5b'][i % 3]}"/>`;
    if (i % 2) front += hair; else back += hair;
  }
  let warm = '';
  for (let i = 0; i < 16; i++) {
    const x = 40 + (i * 271) % 1000 + Math.sin(t * 1.4 + i) * 26;
    const y = 1000 - ((i * 67) % 330) * up - Math.sin(t * 1.8 + i * 2) * 16;
    warm += `<circle cx="${n(x)}" cy="${n(y)}" r="${90 + i % 3 * 22}" fill="url(#warm)" opacity="${n(0.25 + up * 0.6)}"/>`;
  }
  const wind = [0, 1, 2, 3].map((i) => {
    const x = ((t * 320 + i * 370) % 1500) - 350;
    const y = 190 + i * 82;
    return `<path d="M${n(x)} ${y} q80 -42 160 0 t160 0" stroke="#d9f1ff" stroke-width="13" stroke-linecap="round" fill="none" opacity="0.75"/>`;
  }).join('');
  return `${DEFS}<rect width="1080" height="1920" fill="url(#cold)"/>${snow(t)}${wind}${back}${warm}${front}
    <rect y="1025" width="1080" height="900" fill="url(#dermis)"/><rect y="1025" width="1080" height="60" fill="url(#skin)"/>${CELLS}`;
}

const pulse = (t) => 0.7 + 0.25 * Math.sin(t * 7);

/** Goosebumps popping up across bare skin, seen from above. */
function bumps(p) {
  let out = '';
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 9; col++) {
      const x = col * 140 + (row % 2) * 70 - 20 + Math.sin(row * 5 + col * 3) * 16;
      const y = row * 136 + Math.cos(row * 3 + col * 7) * 14;
      const up = ease(p, 0.05 + col * 0.02 + row * 0.012, 0.3 + col * 0.02 + row * 0.012);
      const r = 54 * up;
      out += `<circle cx="${n(x + 13 * up)}" cy="${n(y + 17 * up)}" r="${n(r * 1.05)}" fill="url(#shade)"/><circle cx="${n(x - 5 * up)}" cy="${n(y - 7 * up)}" r="${n(r * 0.95)}" fill="url(#bump)"/>
        <path d="M${n(x)} ${n(y)} q${n(mix(38, 8, up))} ${n(mix(-14, -44, up))} ${n(mix(88, 20, up))} ${n(mix(-18, -92, up))}" stroke="#6b3d24" stroke-width="5" stroke-linecap="round" fill="none"/>`;
    }
  }
  return `<defs><linearGradient id="arm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8cfae"/><stop offset="1" stop-color="#d98f6c"/></linearGradient>
    <radialGradient id="bump" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff1e0" stop-opacity="0.95"/><stop offset="0.45" stop-color="#fbd6b8" stop-opacity="0.7"/><stop offset="1" stop-color="#f3bd98" stop-opacity="0"/></radialGradient>
    <radialGradient id="shade"><stop offset="0" stop-color="#9a5236" stop-opacity="0.6"/><stop offset="1" stop-color="#8f4a30" stop-opacity="0"/></radialGradient></defs>
    <rect width="1080" height="1920" fill="url(#arm)"/>${out}`;
}

module.exports = {
  2: bumps,
  3: (p, t) => camera(mix(1.05, 1.75, ease(p, 0, 0.35)), 540, 690, skin({ glow: ease(p, 0.35, 0.6) * pulse(t) }, t)) + label('TINY MUSCLE', 600, 1010, 590, 735, ease(p, 0.3, 0.42)),
  4: (p, t) => camera(1.2, 540, 730, skin({ sky: 'cold', air: snow(t), nerve: ease(p, 0.1, 0.3), lift: 0.12 * ease(p, 0.7, 1), glow: 0.8 * ease(p, 0.6, 0.9) }, t)),
  5: (p, t) => camera(1.45, 540, 640, skin({ sky: 'cold', air: snow(t), lift: mix(0.12, 1, ease(p, 0.05, 0.6)), glow: 0.8 - 0.3 * ease(p, 0.6, 1) }, t)),
  7: fur,
  10: (p, t) => camera(1.6, 540, 690, skin({ hairLength: 150, glow: ease(p, 0.2, 0.45) * pulse(t) }, t)) + label('STILL HERE', 600, 1010, 590, 730, ease(p, 0.28, 0.4)),
  12: (p, t) => camera(1.15, 540, 720, skin({ sky: 'feel', air: notes(t), nerve: 1, hairLength: 260, lift: ease(p, 0.35, 0.8), glow: 0.8 * ease(p, 0.2, 0.5) }, t))
};
