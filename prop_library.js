/**
 * prop_library.js - Multi-Layer Flat-Vector Scientific & Everyday Prop Library
 * Synchronous, zero-dependency @napi-rs/canvas artwork within [-90..90] bounds
 * (scaled by size / 180) with consistent thick dark-navy outlines (#0F172A)
 * and zero silent molecule fallbacks for unmapped names.
 */

const FONT_FAMILY = "system-ui, -apple-system, 'Liberation Sans', 'DejaVu Sans', 'Noto Color Emoji', sans-serif";

const BASE_PALETTE = {
  navyDark: '#0F172A',
  bgCard: '#FFFFFF',
  skin: '#FCD5B5',
  skinShade: '#F4B28C',
  hair: '#4A3728',
  teal: '#0D9488',
  tealDark: '#0F766E',
  tealCollar: '#CCFBF1',
  cheeks: 'rgba(244, 63, 94, 0.35)',
  gold: '#FFC93C',
  amber: '#F59E0B',
  amberDeep: '#D97706',
  red: '#EF4444',
  redDark: '#B91C1C',
  blue: '#38BDF8',
  blueDeep: '#0284C7',
  green: '#22C55E',
  greenDark: '#15803D',
  purple: '#A855F7',
  strokeWidth: 8
};

const NAVY = BASE_PALETTE.navyDark;

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke = true, strokeColor = NAVY, lineWidth = BASE_PALETTE.strokeWidth) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/**
 * Shared 4-point sparkle burst for ice, magic, stars, and curiosity hooks.
 */
function drawFourPointSparkle(ctx, cx, cy, r, fill = '#FFFFFF', stroke = NAVY) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r, 0);
  ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r, 0);
  ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw authentic curved banana (both fresh yellow & naturally bruised browning variants).
 * Uses true slender crescent curvature, woody pedicel stem, blossom tip, longitudinal ridge,
 * and organic scalloped bruise clusters clipped inside the peel silhouette.
 */
function drawBananaShape(ctx, t, isBrown) {
  ctx.save();
  ctx.translate(-6, 4);

  const traceBody = () => {
    ctx.beginPath();
    ctx.moveTo(-44, -56);
    ctx.bezierCurveTo(-92, 6, -30, 88, 76, 54);
    ctx.quadraticCurveTo(84, 48, 72, 42);
    ctx.bezierCurveTo(-4, 30, -42, -6, -28, -58);
    ctx.quadraticCurveTo(-36, -61, -44, -56);
    ctx.closePath();
  };

  // Subtle drop shadow behind banana so it separates cleanly from light & dark cards
  ctx.save();
  ctx.translate(4, 6);
  traceBody();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.fill();
  ctx.restore();

  // Woody cut stem stalk (pedicel) at top-left neck
  ctx.beginPath();
  ctx.moveTo(-44, -54);
  ctx.quadraticCurveTo(-50, -70, -56, -80);
  ctx.quadraticCurveTo(-48, -87, -38, -83);
  ctx.quadraticCurveTo(-32, -70, -28, -56);
  ctx.closePath();
  ctx.fillStyle = isBrown ? '#5C2D0C' : '#92400E';
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Pale cut-wood face inside top of stem
  ctx.beginPath();
  ctx.ellipse(-47, -80, 6, 3.5, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = isBrown ? '#A16207' : '#FDE68A';
  ctx.fill();

  // Clipped multi-layer peel shading
  traceBody();
  ctx.save();
  ctx.clip();

  const peelGrad = ctx.createLinearGradient(-70, -50, 70, 65);
  if (isBrown) {
    peelGrad.addColorStop(0, '#EAB308');
    peelGrad.addColorStop(0.5, '#D97706');
    peelGrad.addColorStop(1, '#92400E');
  } else {
    peelGrad.addColorStop(0, '#FEF08A');
    peelGrad.addColorStop(0.45, '#FACC15');
    peelGrad.addColorStop(1, '#EAB308');
  }
  ctx.fillStyle = peelGrad;
  ctx.fillRect(-100, -100, 200, 200);

  // Subtle unripe green-gold neck blush on fresh banana
  if (!isBrown) {
    const neckGlow = ctx.createRadialGradient(-36, -54, 4, -36, -54, 34);
    neckGlow.addColorStop(0, 'rgba(132, 204, 22, 0.52)');
    neckGlow.addColorStop(1, 'rgba(132, 204, 22, 0)');
    ctx.fillStyle = neckGlow;
    ctx.fillRect(-75, -90, 80, 80);
  }

  // Lower belly underside shading ribbon
  ctx.beginPath();
  ctx.moveTo(-62, 12);
  ctx.bezierCurveTo(-45, 76, 20, 80, 78, 52);
  ctx.lineTo(84, 90);
  ctx.lineTo(-90, 90);
  ctx.closePath();
  ctx.fillStyle = isBrown ? 'rgba(69, 26, 3, 0.36)' : 'rgba(202, 138, 4, 0.34)';
  ctx.fill();

  // Characteristic banana peel ridge facet highlight
  ctx.beginPath();
  ctx.moveTo(-40, -34);
  ctx.bezierCurveTo(-56, 8, -22, 52, 54, 46);
  ctx.strokeStyle = isBrown ? 'rgba(254, 240, 138, 0.32)' : 'rgba(254, 252, 232, 0.72)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (isBrown) {
    // Organic multi-lobed bruised blotches (asymmetrical irregular patches, never uniform seed circles)
    const drawBruiseCluster = (ox, oy, rot, scaleX, scaleY, color, alpha) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rot);
      ctx.scale(scaleX, scaleY);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.bezierCurveTo(-18, -14, -2, -16, 4, -10);
      ctx.bezierCurveTo(14, -13, 22, -2, 15, 7);
      ctx.bezierCurveTo(18, 16, 2, 17, -6, 11);
      ctx.bezierCurveTo(-15, 14, -22, 5, -16, -2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawBruiseCluster(-42, -6, 0.4, 1.15, 0.85, '#78350F', 0.82);
    drawBruiseCluster(-16, 34, -0.35, 1.45, 0.9, '#78350F', 0.88);
    drawBruiseCluster(26, 48, 0.25, 1.25, 0.8, '#451A03', 0.84);
    drawBruiseCluster(-54, 16, 0.7, 0.85, 0.65, '#451A03', 0.76);
    drawBruiseCluster(-34, -36, -0.5, 0.75, 0.55, '#78350F', 0.72);

    // Fine sugar-spot micro-speckles scattered organically near the ridge & curves
    const speckles = [
      [-48, -22, 2.6], [-28, 12, 3.2], [-34, 24, 2.2], [-2, 42, 3.0],
      [10, 36, 2.4], [42, 48, 3.3], [-48, 34, 2.5], [-18, 52, 2.8],
      [-32, -16, 2.0], [18, 54, 2.3], [52, 46, 2.6], [-56, 2, 2.2]
    ];
    ctx.fillStyle = '#451A03';
    for (const [sx, sy, sr] of speckles) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dark woody blossom nub at bottom tip
  ctx.beginPath();
  ctx.arc(75, 50, 7, 0, Math.PI * 2);
  ctx.fillStyle = isBrown ? '#290F02' : '#78350F';
  ctx.fill();

  ctx.restore(); // remove clip

  // Crisp thick outer navy contour stroke
  traceBody();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Gentle browning pulse sparkles for oxidized spots (subtle, non-distracting)
  if (isBrown) {
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.globalAlpha = pulse;
    drawFourPointSparkle(ctx, 18, -14, 9, '#F59E0B', NAVY);
  }

  ctx.restore();
}

const PROP_RENDERERS = {
  germ(ctx, t) {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + t * 0.4;
      const x1 = Math.cos(ang) * 66;
      const y1 = Math.sin(ang) * 66;
      const x2 = Math.cos(ang) * 90;
      const y2 = Math.sin(ang) * 90;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x2, y2, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#4ADE80';
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    const grad = ctx.createRadialGradient(-20, -24, 10, 0, 0, 76);
    grad.addColorStop(0, '#4ADE80');
    grad.addColorStop(0.65, '#22C55E');
    grad.addColorStop(1, '#15803D');
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Inner subtle spore dimples
    for (const [dx, dy, dr] of [[-38, 22, 8], [36, 26, 7], [8, -42, 6]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(21, 128, 61, 0.45)';
      ctx.fill();
    }

    // Sneering eyes (isolated paths - Rule 1)
    for (const ex of [-24, 24]) {
      ctx.beginPath();
      ctx.arc(ex, -10, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex > 0 ? ex - 2 : ex + 2, -10, 6, 0, Math.PI * 2);
      ctx.fillStyle = NAVY;
      ctx.fill();
    }

    // Brow scowl (isolated paths - Rule 1)
    ctx.beginPath();
    ctx.moveTo(-36, -26);
    ctx.lineTo(-12, -20);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(36, -26);
    ctx.lineTo(12, -20);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-26, 24);
    ctx.lineTo(-8, 34);
    ctx.lineTo(10, 22);
    ctx.lineTo(28, 32);
    ctx.lineWidth = 7;
    ctx.stroke();
  },

  soap_pin(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(36, 22, 0, 56);
    ctx.quadraticCurveTo(-30, 82, 10, 92);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(36, 22, 0, 56);
    ctx.quadraticCurveTo(-30, 82, 10, 92);
    ctx.strokeStyle = BASE_PALETTE.amber;
    ctx.lineWidth = 15;
    ctx.stroke();

    const headGrad = ctx.createRadialGradient(-16, -50, 6, 0, -36, 52);
    headGrad.addColorStop(0, '#7DD3FC');
    headGrad.addColorStop(0.55, BASE_PALETTE.blue);
    headGrad.addColorStop(1, BASE_PALETTE.blueDeep);
    ctx.beginPath();
    ctx.arc(0, -36, 50, 0, Math.PI * 2);
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Specular gleam
    ctx.beginPath();
    ctx.ellipse(-20, -56, 12, 7, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();

    // Upright H2O label (Rule 22)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('H2O', 0, -36);
  },

  micelle(ctx, t) {
    const coreGrad = ctx.createRadialGradient(-10, -10, 6, 0, 0, 48);
    coreGrad.addColorStop(0, '#FEF08A');
    coreGrad.addColorStop(1, '#F59E0B');
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.strokeStyle = BASE_PALETTE.amberDeep;
    ctx.lineWidth = 5;
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + t * 0.5;
      const hx = Math.cos(ang) * 76;
      const hy = Math.sin(ang) * 76;
      const tx = Math.cos(ang) * 40;
      const ty = Math.sin(ang) * 40;

      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = BASE_PALETTE.amber;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hx, hy, 16, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.blue;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  },

  hand_bubbles(ctx, t) {
    // Cluster of glossy soap foam bubbles (distinct from surfactant micelle)
    const bubbles = [
      [-30, 12, 42, '#BAE6FD', 0],
      [28, 16, 36, '#E0F2FE', 1.2],
      [2, -32, 40, '#7DD3FC', 2.4],
      [-48, -32, 24, '#F0F9FF', 0.7],
      [48, -28, 22, '#BAE6FD', 1.8],
      [0, 44, 26, '#E0F2FE', 3.0]
    ];
    for (const [bx, by, br, col, ph] of bubbles) {
      const dy = Math.sin(t * 2.5 + ph) * 3;
      const r = br + Math.sin(t * 3 + ph) * 1.5;
      const bGrad = ctx.createRadialGradient(bx - r * 0.3, by + dy - r * 0.3, r * 0.1, bx, by + dy, r);
      bGrad.addColorStop(0, '#FFFFFF');
      bGrad.addColorStop(0.55, col);
      bGrad.addColorStop(1, '#38BDF8');

      ctx.beginPath();
      ctx.arc(bx, by + dy, r, 0, Math.PI * 2);
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(bx - r * 0.34, by + dy - r * 0.34, r * 0.25, r * 0.13, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
    }
  },

  water_drop(ctx) {
    const traceDrop = () => {
      ctx.beginPath();
      ctx.moveTo(0, -86);
      ctx.bezierCurveTo(64, -18, 78, 48, 0, 84);
      ctx.bezierCurveTo(-78, 48, -64, -18, 0, -86);
      ctx.closePath();
    };
    traceDrop();
    const grad = ctx.createLinearGradient(-40, -70, 50, 80);
    grad.addColorStop(0, '#7DD3FC');
    grad.addColorStop(0.5, BASE_PALETTE.blue);
    grad.addColorStop(1, BASE_PALETTE.blueDeep);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner bottom shade rim
    ctx.save();
    traceDrop();
    ctx.clip();
    ctx.beginPath();
    ctx.arc(14, 10, 74, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(3, 105, 161, 0.28)';
    ctx.fill();
    ctx.restore();

    traceDrop();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-22, 8, 12, 26, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-14, 42, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();
  },

  oil_drop(ctx) {
    const traceOil = () => {
      ctx.beginPath();
      ctx.moveTo(0, -84);
      ctx.bezierCurveTo(64, -14, 76, 48, 0, 82);
      ctx.bezierCurveTo(-76, 48, -64, -14, 0, -84);
      ctx.closePath();
    };
    traceOil();
    const grad = ctx.createLinearGradient(-30, -60, 40, 80);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.45, '#FACC15');
    grad.addColorStop(1, '#D97706');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-22, 10, 11, 24, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fill();
  },

  skin_cell(ctx) {
    // Organic cushioned hexagonal cell membrane + glowing nucleus
    ctx.beginPath();
    ctx.moveTo(-78, -28);
    ctx.quadraticCurveTo(-84, -64, -36, -66);
    ctx.quadraticCurveTo(4, -74, 44, -64);
    ctx.quadraticCurveTo(86, -60, 84, -18);
    ctx.quadraticCurveTo(92, 30, 56, 56);
    ctx.quadraticCurveTo(6, 74, -46, 58);
    ctx.quadraticCurveTo(-88, 42, -78, -28);
    ctx.closePath();

    const cellGrad = ctx.createRadialGradient(-10, -10, 15, 0, 0, 90);
    cellGrad.addColorStop(0, '#FEF3C7');
    cellGrad.addColorStop(0.75, '#FDE2C8');
    cellGrad.addColorStop(1, '#FDBA74');
    ctx.fillStyle = cellGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Inner subtle membrane rim
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 42, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Nucleus + dark nucleolus
    const nucGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, 32);
    nucGrad.addColorStop(0, '#F9A8D4');
    nucGrad.addColorStop(1, '#DB2777');
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fillStyle = nucGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(6, 4, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#831843';
    ctx.fill();
  },

  pepper_bowl(ctx, t) {
    // White ceramic outer bowl rim
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Inner cyan water pool
    const waterGrad = ctx.createRadialGradient(-12, -12, 8, 0, 0, 74);
    waterGrad.addColorStop(0, '#F0F9FF');
    waterGrad.addColorStop(1, '#BAE6FD');
    ctx.beginPath();
    ctx.arc(0, 0, 73, 0, Math.PI * 2);
    ctx.fillStyle = waterGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Expanding surface-tension wave ripple
    const rRipple = 24 + ((t * 28) % 34);
    ctx.beginPath();
    ctx.arc(0, 0, rRipple, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Irregular angular pepper flakes forced to outer rim
    const rEdge = 56 + Math.abs(Math.sin(t * 2.2)) * 10;
    ctx.fillStyle = '#1E293B';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.1;
      const px = Math.cos(a) * rEdge;
      const py = Math.sin(a) * rEdge;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-5, -3);
      ctx.lineTo(4, -5);
      ctx.lineTo(5, 4);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Soap drop at center
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.blue;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 5;
    ctx.stroke();
  },

  banana(ctx, t) {
    drawBananaShape(ctx, t, false);
  },

  banana_brown(ctx, t) {
    drawBananaShape(ctx, t, true);
  },

  ethylene_gas(ctx, t) {
    // Mint-teal gaseous vapor plume rising cleanly with upright C2H4 pill (Rule 22)
    const rise = (offset) => ((t * 18 + offset) % 24) - 12;

    const puffs = [
      [-26, 22 - rise(0), 28, 'rgba(52, 211, 153, 0.42)'],
      [28, 16 - rise(8), 26, 'rgba(110, 231, 183, 0.45)'],
      [0, -4 - rise(16), 34, 'rgba(16, 185, 129, 0.38)'],
      [-24, -46 - rise(6), 24, 'rgba(167, 243, 208, 0.55)'],
      [26, -42 - rise(14), 24, 'rgba(110, 231, 183, 0.55)']
    ];
    for (const [px, py, pr, col] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = BASE_PALETTE.tealDark;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Wavy gas scent ribbons
    for (const xOff of [-46, 0, 46]) {
      ctx.beginPath();
      const shift = Math.sin(t * 3 + xOff) * 5;
      ctx.moveTo(xOff, 72);
      ctx.quadraticCurveTo(xOff - 12 + shift, 38, xOff + 8, 8);
      ctx.quadraticCurveTo(xOff + 20 + shift, -22, xOff - 4, -56);
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Crisp central upright chemical formula badge (Rule 22)
    drawRoundedRect(ctx, -46, -14, 92, 44, 22, '#0F766E', true, NAVY, 6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('C2H4', 0, 9);
  },

  bread(ctx) {
    // Classic golden bakery loaf + sliced crumb view (not stacked rectangles!)
    // Rear crust loaf silhouette
    ctx.beginPath();
    ctx.moveTo(-74, 0);
    ctx.bezierCurveTo(-92, -38, -56, -78, 0, -78);
    ctx.bezierCurveTo(56, -78, 92, -38, 74, 0);
    ctx.lineTo(68, 66);
    ctx.quadraticCurveTo(68, 76, 56, 76);
    ctx.lineTo(-56, 76);
    ctx.quadraticCurveTo(-68, 76, -68, 66);
    ctx.closePath();

    const crustGrad = ctx.createLinearGradient(0, -78, 0, 76);
    crustGrad.addColorStop(0, '#B45309');
    crustGrad.addColorStop(0.5, '#D97706');
    crustGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = crustGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Soft toasted crumb inner slice on front face
    ctx.beginPath();
    ctx.moveTo(-58, 6);
    ctx.bezierCurveTo(-72, -26, -42, -56, 0, -56);
    ctx.bezierCurveTo(42, -56, 72, -26, 58, 6);
    ctx.lineTo(54, 60);
    ctx.quadraticCurveTo(54, 66, 46, 66);
    ctx.lineTo(-46, 66);
    ctx.quadraticCurveTo(-54, 66, -54, 60);
    ctx.closePath();
    ctx.fillStyle = '#FEF3C7';
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Diagonal score marks across dome crust highlight & soft crumb air pores
    for (const [px, py, pr] of [[-22, 16, 4], [18, 4, 5], [4, 34, 4.5], [-16, 44, 3.5], [26, 42, 4]]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
    }
  },

  yeast_bubbles(ctx, t) {
    // Rising aerated bread dough dome + expanding translucent CO2 bubbles inside
    PROP_RENDERERS.bread(ctx);
    const bubbles = [
      [-26, 8, 13, 0],
      [18, -10, 15, 1.3],
      [6, 30, 12, 2.2],
      [-18, 44, 9, 0.7]
    ];
    for (const [bx, by, br, ph] of bubbles) {
      const r = br + Math.sin(t * 4 + ph) * 2;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#BAE6FD';
      ctx.fill();
    }
  },

  ear_spiral(ctx, t) {
    // Recognizable human outer ear + ear canal + glowing blue vestibular semicircular canals!
    ctx.save();
    // Outer Pinna Ear silhouette (left side)
    ctx.beginPath();
    ctx.moveTo(-22, -68);
    ctx.bezierCurveTo(-82, -74, -88, 10, -56, 36);
    ctx.bezierCurveTo(-48, 72, -16, 84, -8, 60);
    ctx.bezierCurveTo(-4, 40, -18, 22, -12, -2);
    ctx.bezierCurveTo(-6, -24, 0, -58, -22, -68);
    ctx.closePath();
    const earGrad = ctx.createLinearGradient(-80, -60, -10, 65);
    earGrad.addColorStop(0, BASE_PALETTE.skin);
    earGrad.addColorStop(1, BASE_PALETTE.skinShade);
    ctx.fillStyle = earGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner antihelix cartilage ridge
    ctx.beginPath();
    ctx.moveTo(-34, -46);
    ctx.bezierCurveTo(-64, -42, -64, 8, -40, 22);
    ctx.strokeStyle = '#C27D56';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Ear canal tube leading to inner ear on right
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.lineTo(14, 6);
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Vestibular Semicircular Balance Loops + Swirling Endolymph Fluid (animated!)
    const loopCenters = [[28, -32, 22], [52, -14, 20]];
    for (const [lx, ly, lr] of loopCenters) {
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 14;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.strokeStyle = BASE_PALETTE.blue;
      ctx.lineWidth = 7;
      ctx.stroke();
    }

    // Snail Cochlea spiral filled with swirling fluid highlight
    ctx.beginPath();
    ctx.arc(40, 26, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#E0F2FE';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.8; a += 0.2) {
      const r = a * 2.1;
      const px = 40 + Math.cos(a + t * 3) * r;
      const py = 26 + Math.sin(a + t * 3) * r;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = BASE_PALETTE.blueDeep;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  },

  dizzy_spiral(ctx, t) {
    // Rotating purple vertigo spiral + orbiting golden stars
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.fill();

    ctx.strokeStyle = BASE_PALETTE.purple;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.15) {
      const rad = a * 4.5;
      const px = Math.cos(a + t * 3) * rad;
      const py = Math.sin(a + t * 3) * rad;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const ang = t * 2.6 + (i / 3) * Math.PI * 2;
      drawFourPointSparkle(ctx, Math.cos(ang) * 74, Math.sin(ang) * 74, 14, BASE_PALETTE.gold, NAVY);
    }
  },

  brain(ctx) {
    // Ridged pink cerebral cortex lobes + brainstem base + gyri fold lines (not 2 plain circles!)
    // Brainstem
    drawRoundedRect(ctx, -16, 26, 32, 48, 12, '#FBCFE8', true, NAVY, 7);

    // Scalloped brain hemisphere outline
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.bezierCurveTo(34, -74, 68, -56, 70, -24);
    ctx.bezierCurveTo(86, -10, 86, 26, 56, 40);
    ctx.bezierCurveTo(44, 58, 14, 54, 0, 38);
    ctx.bezierCurveTo(-14, 54, -44, 58, -56, 40);
    ctx.bezierCurveTo(-86, 26, -86, -10, -70, -24);
    ctx.bezierCurveTo(-68, -56, -34, -74, 0, -64);
    ctx.closePath();

    const brGrad = ctx.createRadialGradient(-16, -24, 10, 0, -6, 86);
    brGrad.addColorStop(0, '#FBCFE8');
    brGrad.addColorStop(0.6, '#F9A8D4');
    brGrad.addColorStop(1, '#F472B6');
    ctx.fillStyle = brGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Central split & cortex fold lines (isolated paths - Rule 1)
    ctx.strokeStyle = '#9D174D';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const folds = [
      [0, -62, 0, 36],
      [-28, -40, -48, -14],
      [-52, 8, -22, 24],
      [-42, -16, -12, -2],
      [28, -40, 48, -14],
      [52, 8, 22, 24],
      [42, -16, 12, -2]
    ];
    for (const [x1, y1, x2, y2] of folds) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 10, x2, y2);
      ctx.stroke();
    }
  },

  lightning(ctx) {
    ctx.beginPath();
    ctx.moveTo(18, -86);
    ctx.lineTo(-46, 6);
    ctx.lineTo(4, 6);
    ctx.lineTo(-20, 86);
    ctx.lineTo(52, -12);
    ctx.lineTo(2, -12);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-30, -80, 40, 80);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.5, BASE_PALETTE.gold);
    grad.addColorStop(1, BASE_PALETTE.amber);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // White inner electric flash streak
    ctx.beginPath();
    ctx.moveTo(6, -54);
    ctx.lineTo(-22, -4);
    ctx.lineTo(6, -4);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
  },

  sun(ctx, t) {
    // Alternating tapered triangular rays
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + t * 0.35;
      const rTip = i % 2 === 0 ? 88 : 74;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-10, -56);
      ctx.lineTo(0, -rTip);
      ctx.lineTo(10, -56);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.amber;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    const grad = ctx.createRadialGradient(-12, -14, 8, 0, 0, 52);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.65, BASE_PALETTE.gold);
    grad.addColorStop(1, BASE_PALETTE.amber);
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();
  },

  prism(ctx) {
    // Incident white light entering left -> refracted rainbow spectrum beams exiting right!
    ctx.beginPath();
    ctx.moveTo(-88, 22);
    ctx.lineTo(-20, 0);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-88, 22);
    ctx.lineTo(-20, 0);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 3;
    ctx.stroke();

    const rainbow = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
    rainbow.forEach((col, i) => {
      const yEnd = -32 + i * 16;
      ctx.beginPath();
      ctx.moveTo(18, -4);
      ctx.lineTo(86, yEnd);
      ctx.strokeStyle = col;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.stroke();
    });

    // Translucent glass prism triangle
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(66, 64);
    ctx.lineTo(-66, 64);
    ctx.closePath();
    const pGrad = ctx.createLinearGradient(-40, -40, 40, 60);
    pGrad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
    pGrad.addColorStop(1, 'rgba(125, 211, 252, 0.78)');
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-4, -52);
    ctx.lineTo(-42, 46);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();
  },

  wave(ctx, t) {
    // Dashed center equilibrium line + animated harmonic transverse wave
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(-84, 0);
    ctx.lineTo(84, 0);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    for (let x = -82; x <= 82; x += 4) {
      const y = Math.sin(x * 0.08 - t * 4) * 52;
      if (x === -82) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = BASE_PALETTE.blue;
    ctx.lineWidth = 9;
    ctx.stroke();

    for (const xDot of [-56, 0, 56]) {
      const yDot = Math.sin(xDot * 0.08 - t * 4) * 52;
      ctx.beginPath();
      ctx.arc(xDot, yDot, 10, 0, Math.PI * 2);
      ctx.fillStyle = BASE_PALETTE.gold;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  },

  ice_cube(ctx) {
    // 3D isometric faceted crystal ice cube
    // Top face
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(68, -40);
    ctx.lineTo(0, -4);
    ctx.lineTo(-68, -40);
    ctx.closePath();
    ctx.fillStyle = '#F0F9FF';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Left shaded face
    ctx.beginPath();
    ctx.moveTo(-68, -40);
    ctx.lineTo(0, -4);
    ctx.lineTo(0, 76);
    ctx.lineTo(-68, 40);
    ctx.closePath();
    ctx.fillStyle = '#BAE6FD';
    ctx.fill();
    ctx.stroke();

    // Right deeper crystal face
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(68, -40);
    ctx.lineTo(68, 40);
    ctx.lineTo(0, 76);
    ctx.closePath();
    ctx.fillStyle = '#7DD3FC';
    ctx.fill();
    ctx.stroke();

    // Diagonal glass/ice reflection streaks
    ctx.beginPath();
    ctx.moveTo(-48, -14);
    ctx.lineTo(-22, 16);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    drawFourPointSparkle(ctx, 56, -54, 14, '#FFFFFF', NAVY);
  },

  snowflake(ctx, t) {
    ctx.save();
    ctx.rotate(t * 0.25);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -78);
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 7;
      ctx.stroke();

      for (const yBar of [-36, -58]) {
        ctx.beginPath();
        ctx.moveTo(0, yBar);
        ctx.lineTo(-16, yBar - 14);
        ctx.strokeStyle = NAVY;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, yBar);
        ctx.lineTo(16, yBar - 14);
        ctx.strokeStyle = NAVY;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#7DD3FC';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  },

  kernel(ctx) {
    // Classic maize corn kernel: wide flat-domed sunny top tapering to creamy pedicel tip at base
    ctx.beginPath();
    ctx.moveTo(-42, -52);
    ctx.quadraticCurveTo(0, -74, 42, -52);
    ctx.bezierCurveTo(64, -22, 48, 42, 16, 68);
    ctx.quadraticCurveTo(0, 78, -16, 68);
    ctx.bezierCurveTo(-48, 42, -64, -22, -42, -52);
    ctx.closePath();

    const kGrad = ctx.createLinearGradient(0, -68, 0, 74);
    kGrad.addColorStop(0, '#FEF08A');
    kGrad.addColorStop(0.55, '#F59E0B');
    kGrad.addColorStop(0.82, '#D97706');
    kGrad.addColorStop(1, '#FEF3C7');
    ctx.fillStyle = kGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner x-ray steam water droplet inside kernel
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.bezierCurveTo(22, -2, 24, 26, 0, 36);
    ctx.bezierCurveTo(-24, 26, -22, -2, 0, -26);
    ctx.closePath();
    ctx.fillStyle = BASE_PALETTE.blue;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 5;
    ctx.stroke();
  },

  popcorn(ctx) {
    // Fluffy popped cloud lobes with golden toasted hull base
    const lobes = [
      [-34, 18, 34, '#FEF9C3'],
      [34, 18, 34, '#FEF3C7'],
      [-26, -24, 34, '#FFFFFF'],
      [28, -22, 32, '#FFFFFF'],
      [0, -34, 38, '#FFFFFF'],
      [0, 12, 36, '#FFFBEB']
    ];
    for (const [lx, ly, lr, col] of lobes) {
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    // Inner buttery fluff re-fill to unify silhouette interior
    for (const [lx, ly, lr, col] of lobes) {
      ctx.beginPath();
      ctx.arc(lx, ly, lr - 4, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }
    // Buttery yellow crease & crispy hull base
    ctx.beginPath();
    ctx.moveTo(-16, 42);
    ctx.quadraticCurveTo(0, 66, 18, 42);
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();
  },

  beaker(ctx, t) {
    // Flared pouring rim + lab vessel + curved liquid meniscus + rising bubbles
    // Liquid body clipped to beaker interior
    drawRoundedRect(ctx, -56, -64, 112, 140, 16, 'rgba(240, 249, 255, 0.92)', true, NAVY, 8);
    // Flared pouring lip at top
    drawRoundedRect(ctx, -68, -74, 136, 18, 9, '#E2E8F0', true, NAVY, 7);

    // Blue liquid fill
    drawRoundedRect(ctx, -48, 0, 96, 68, 10, BASE_PALETTE.blue, false);
    ctx.beginPath();
    ctx.ellipse(0, 2, 48, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7DD3FC';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Animated rising bubbles
    for (let i = 0; i < 3; i++) {
      const bx = -22 + i * 22;
      const by = 52 - ((t * 24 + i * 16) % 44);
      ctx.beginPath();
      ctx.arc(bx, by, 5 + (i % 2) * 2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    // Measurement graduated ticks (isolated paths - Rule 1)
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const ty of [-34, -14, 12, 34]) {
      ctx.beginPath();
      ctx.moveTo(-46, ty);
      ctx.lineTo(-28, ty);
      ctx.stroke();
    }
  },

  timer(ctx, t) {
    // Top plunger + diagonal reset button
    drawRoundedRect(ctx, -18, -86, 36, 20, 8, BASE_PALETTE.red, true, NAVY, 6);
    ctx.beginPath();
    ctx.arc(0, 10, 74, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Subtle 12 dial tick marks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 56, 10 + Math.sin(a) * 56);
      ctx.lineTo(Math.cos(a) * 63, 10 + Math.sin(a) * 63);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    const handA = -Math.PI / 2 + t * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(Math.cos(handA) * 48, 10 + Math.sin(handA) * 48);
    ctx.strokeStyle = BASE_PALETTE.red;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 10, 9, 0, Math.PI * 2);
    ctx.fillStyle = NAVY;
    ctx.fill();
  },

  gauge(ctx, t) {
    ctx.beginPath();
    ctx.arc(0, 4, 74, 0, Math.PI * 2);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 4, 60, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    const startA = 0.75 * Math.PI;
    const sweep = 1.5 * Math.PI;
    const zones = [
      [0, 0.45, '#22C55E'],
      [0.45, 0.75, '#FACC15'],
      [0.75, 1.0, '#EF4444']
    ];
    for (const [z0, z1, col] of zones) {
      ctx.beginPath();
      ctx.arc(0, 4, 46, startA + sweep * z0, startA + sweep * z1);
      ctx.strokeStyle = col;
      ctx.lineWidth = 10;
      ctx.stroke();
    }

    const needleA = startA + sweep * (0.55 + Math.sin(t * 3.5) * 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(Math.cos(needleA) * 44, 4 + Math.sin(needleA) * 44);
    ctx.strokeStyle = BASE_PALETTE.redDark;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 4, 10, 0, Math.PI * 2);
    ctx.fillStyle = NAVY;
    ctx.fill();
  },

  headphones(ctx, t) {
    // Headband arch
    ctx.beginPath();
    ctx.arc(0, 12, 66, Math.PI, 0);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = BASE_PALETTE.teal;
    ctx.lineWidth = 11;
    ctx.stroke();

    // Left & right ear cups
    for (const sx of [-1, 1]) {
      drawRoundedRect(ctx, sx < 0 ? -78 : 50, -6, 28, 64, 14, BASE_PALETTE.teal, true, NAVY, 7);
      drawRoundedRect(ctx, sx < 0 ? -56 : 36, 0, 20, 52, 10, '#334155', true, NAVY, 6);
    }

    // Subtle music energy wave between cups
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.globalAlpha = 0.45 + pulse * 0.45;
    for (const r of [16, 28]) {
      ctx.beginPath();
      ctx.arc(0, 26, r, -0.7, 0.7);
      ctx.strokeStyle = BASE_PALETTE.gold;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 26, r, Math.PI - 0.7, Math.PI + 0.7);
      ctx.stroke();
    }
  },

  wolf(ctx) {
    // Stylized wolf silhouette with sharp ears, fierce amber eyes & muzzle
    // Left & right upright ears
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 24, -44);
      ctx.lineTo(sx * 54, -82);
      ctx.lineTo(sx * 64, -22);
      ctx.closePath();
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(sx * 34, -42);
      ctx.lineTo(sx * 50, -68);
      ctx.lineTo(sx * 54, -30);
      ctx.closePath();
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
    }

    // Angular fur cheeks + tapered snout head
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(54, -34);
    ctx.lineTo(80, 6);
    ctx.lineTo(56, 22);
    ctx.lineTo(68, 42);
    ctx.lineTo(24, 62);
    ctx.lineTo(0, 80);
    ctx.lineTo(-24, 62);
    ctx.lineTo(-68, 42);
    ctx.lineTo(-56, 22);
    ctx.lineTo(-80, 6);
    ctx.lineTo(-54, -34);
    ctx.closePath();
    ctx.fillStyle = '#64748B';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Pale snout mask
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(32, 34);
    ctx.lineTo(0, 76);
    ctx.lineTo(-32, 34);
    ctx.closePath();
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();

    // Fierce amber eyes
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 16, -6);
      ctx.lineTo(sx * 38, -16);
      ctx.lineTo(sx * 32, 2);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.gold;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Nose
    ctx.beginPath();
    ctx.arc(0, 56, 11, 0, Math.PI * 2);
    ctx.fillStyle = NAVY;
    ctx.fill();
  },

  leaf(ctx) {
    // Asymmetric vibrant leaf with central midrib & branching lateral veins
    const traceLeaf = () => {
      ctx.beginPath();
      ctx.moveTo(-58, 56);
      ctx.bezierCurveTo(-84, -8, -18, -84, 72, -72);
      ctx.bezierCurveTo(80, 14, 12, 82, -58, 56);
      ctx.closePath();
    };
    traceLeaf();
    ctx.fillStyle = '#22C55E';
    ctx.fill();

    ctx.save();
    traceLeaf();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-64, 62);
    ctx.lineTo(74, -74);
    ctx.lineTo(-84, -84);
    ctx.closePath();
    ctx.fillStyle = '#4ADE80';
    ctx.fill();
    ctx.restore();

    traceLeaf();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Stem + midrib + branching veins (isolated paths - Rule 1)
    ctx.strokeStyle = '#14532D';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-78, 76);
    ctx.quadraticCurveTo(-20, 20, 48, -46);
    ctx.lineWidth = 7;
    ctx.stroke();

    for (const [vx, vy, tx, ty] of [[-18, 18, -32, -8], [4, -4, -10, -28], [-12, 12, 16, 22], [10, -10, 34, 4]]) {
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(tx, ty);
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  },

  shield(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(72, -52);
    ctx.quadraticCurveTo(72, 36, 0, 86);
    ctx.quadraticCurveTo(-72, 36, -72, -52);
    ctx.closePath();

    const sGrad = ctx.createLinearGradient(-50, -60, 50, 70);
    sGrad.addColorStop(0, '#7DD3FC');
    sGrad.addColorStop(0.55, BASE_PALETTE.blue);
    sGrad.addColorStop(1, BASE_PALETTE.blueDeep);
    ctx.fillStyle = sGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner metallic rim highlight
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(52, -38);
    ctx.quadraticCurveTo(52, 26, 0, 64);
    ctx.quadraticCurveTo(-52, 26, -52, -38);
    ctx.closePath();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 5;
    ctx.stroke();
  },

  lock(ctx) {
    ctx.beginPath();
    ctx.arc(0, -32, 38, Math.PI, 0);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 10;
    ctx.stroke();

    drawRoundedRect(ctx, -62, -22, 124, 96, 22, BASE_PALETTE.gold, true, NAVY, 8);
    // Keyhole
    ctx.beginPath();
    ctx.arc(0, 16, 13, 0, Math.PI * 2);
    ctx.fillStyle = NAVY;
    ctx.fill();
    drawRoundedRect(ctx, -6, 20, 12, 26, 4, NAVY, false);
  },

  magnifier(ctx) {
    // Handle
    ctx.save();
    ctx.rotate(0.78);
    drawRoundedRect(ctx, 42, -12, 66, 24, 12, '#475569', true, NAVY, 7);
    drawRoundedRect(ctx, 34, -10, 14, 20, 4, BASE_PALETTE.gold, true, NAVY, 5);
    ctx.restore();

    // Thick rim + glossy pale-blue lens
    ctx.beginPath();
    ctx.arc(-14, -14, 54, 0, Math.PI * 2);
    ctx.fillStyle = '#E0F2FE';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Diagonal reflection streak
    ctx.beginPath();
    ctx.moveTo(-42, -26);
    ctx.lineTo(-18, -48);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
  },

  flame(ctx, t) {
    const sway = Math.sin(t * 7) * 5;
    ctx.beginPath();
    ctx.moveTo(sway, -86);
    ctx.bezierCurveTo(64, -20, 72, 46, 0, 82);
    ctx.bezierCurveTo(-72, 46, -64, -20, sway, -86);
    ctx.closePath();
    const fGrad = ctx.createLinearGradient(0, -80, 0, 82);
    fGrad.addColorStop(0, '#F97316');
    fGrad.addColorStop(0.5, BASE_PALETTE.red);
    fGrad.addColorStop(1, '#B91C1C');
    ctx.fillStyle = fGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sway * 0.5, -24);
    ctx.bezierCurveTo(34, 10, 36, 54, 0, 70);
    ctx.bezierCurveTo(-36, 54, -34, 10, sway * 0.5, -24);
    ctx.closePath();
    ctx.fillStyle = BASE_PALETTE.gold;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, 44, 12, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF9C3';
    ctx.fill();
  },

  heart(ctx, t) {
    const s = 1 + Math.sin(t * 5) * 0.05;
    ctx.save();
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.bezierCurveTo(22, -78, 84, -68, 80, -10);
    ctx.bezierCurveTo(78, 34, 30, 62, 0, 82);
    ctx.bezierCurveTo(-30, 62, -78, 34, -80, -10);
    ctx.bezierCurveTo(-84, -68, -22, -78, 0, -32);
    ctx.closePath();
    const hGrad = ctx.createRadialGradient(-20, -24, 10, 0, 10, 88);
    hGrad.addColorStop(0, '#F87171');
    hGrad.addColorStop(0.5, BASE_PALETTE.red);
    hGrad.addColorStop(1, BASE_PALETTE.redDark);
    ctx.fillStyle = hGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-36, -28, 14, 8, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
    ctx.restore();
  },

  battery(ctx) {
    // Copper + nub
    drawRoundedRect(ctx, -18, -84, 36, 18, 6, BASE_PALETTE.amber, true, NAVY, 6);
    // Casing
    drawRoundedRect(ctx, -46, -68, 92, 144, 18, '#1E293B', true, NAVY, 8);
    // Green charge bars
    drawRoundedRect(ctx, -32, 32, 64, 30, 6, '#22C55E', false);
    drawRoundedRect(ctx, -32, -4, 64, 30, 6, '#4ADE80', false);
    drawRoundedRect(ctx, -32, -40, 64, 30, 6, '#86EFAC', false);

    // Bolt accent across center
    ctx.beginPath();
    ctx.moveTo(8, -44);
    ctx.lineTo(-18, 4);
    ctx.lineTo(2, 4);
    ctx.lineTo(-8, 44);
    ctx.lineTo(20, -6);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fillStyle = BASE_PALETTE.gold;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 5;
    ctx.stroke();
  },

  apple(ctx) {
    // Brown curved stem + green leaf
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.quadraticCurveTo(4, -68, 16, -78);
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, -58);
    ctx.quadraticCurveTo(32, -78, 46, -54);
    ctx.quadraticCurveTo(24, -40, 4, -58);
    ctx.closePath();
    ctx.fillStyle = '#22C55E';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Red dipped-top apple body
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.bezierCurveTo(34, -64, 78, -32, 68, 22);
    ctx.bezierCurveTo(60, 64, 24, 80, 0, 66);
    ctx.bezierCurveTo(-24, 80, -60, 64, -68, 22);
    ctx.bezierCurveTo(-78, -32, -34, -64, 0, -42);
    ctx.closePath();
    const aGrad = ctx.createRadialGradient(-22, -16, 8, 0, 12, 82);
    aGrad.addColorStop(0, '#F87171');
    aGrad.addColorStop(0.55, BASE_PALETTE.red);
    aGrad.addColorStop(1, '#B91C1C');
    ctx.fillStyle = aGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-32, -12, 10, 20, 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();
  },

  rocket(ctx, t) {
    // Animated exhaust flame underneath
    const exLen = 22 + Math.sin(t * 14) * 8;
    ctx.beginPath();
    ctx.moveTo(-16, 48);
    ctx.quadraticCurveTo(0, 48 + exLen + 14, 16, 48);
    ctx.closePath();
    ctx.fillStyle = BASE_PALETTE.gold;
    ctx.fill();

    // Swept red side fins
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 32, 14);
      ctx.lineTo(sx * 64, 54);
      ctx.lineTo(sx * 28, 48);
      ctx.closePath();
      ctx.fillStyle = BASE_PALETTE.red;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Fuselage body
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.bezierCurveTo(44, -46, 42, 14, 28, 52);
    ctx.lineTo(-28, 52);
    ctx.bezierCurveTo(-42, 14, -44, -46, 0, -86);
    ctx.closePath();
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Red nose cap
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.bezierCurveTo(44, -46, 42, 14, 28, 52);
    ctx.lineTo(-28, 52);
    ctx.bezierCurveTo(-42, 14, -44, -46, 0, -86);
    ctx.clip();
    ctx.fillStyle = BASE_PALETTE.red;
    ctx.fillRect(-50, -90, 100, 44);
    ctx.restore();

    // Re-stroke outline over clipped nose
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.bezierCurveTo(44, -46, 42, 14, 28, 52);
    ctx.lineTo(-28, 52);
    ctx.bezierCurveTo(-42, 14, -44, -46, 0, -86);
    ctx.closePath();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Blue porthole
    ctx.beginPath();
    ctx.arc(0, -10, 19, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.blue;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();
  },

  molecule(ctx) {
    ctx.strokeStyle = NAVY;
    ctx.lineCap = 'round';
    for (const [ax, ay] of [[-54, -44], [54, -44]]) {
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(ax, ay);
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ax, ay, 28, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.stroke();
    }

    const cGrad = ctx.createRadialGradient(-12, -2, 6, 0, 14, 46);
    cGrad.addColorStop(0, '#7DD3FC');
    cGrad.addColorStop(1, BASE_PALETTE.blueDeep);
    ctx.beginPath();
    ctx.arc(0, 14, 44, 0, Math.PI * 2);
    ctx.fillStyle = cGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();
  },

  onion(ctx) {
    // Ollie-inspired layered golden-brown onion bulb with top green shoots & crisp root tuft
    for (const ang of [-0.25, 0, 0.25]) {
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.quadraticCurveTo(Math.sin(ang) * 28, -68, Math.sin(ang) * 20, -84);
      ctx.strokeStyle = '#65A30D';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.bezierCurveTo(64, -24, 78, 36, 40, 68);
    ctx.quadraticCurveTo(0, 82, -40, 68);
    ctx.bezierCurveTo(-78, 36, -64, -24, 0, -54);
    ctx.closePath();
    const oGrad = ctx.createRadialGradient(-16, 4, 8, 0, 16, 78);
    oGrad.addColorStop(0, '#FBBF24');
    oGrad.addColorStop(0.65, '#D97706');
    oGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = oGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Vertical papery skin ribs (isolated paths - Rule 1)
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
    ctx.lineWidth = 4;
    for (const rx of [-28, 0, 28]) {
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.quadraticCurveTo(rx * 1.4, 14, rx * 0.7, 68);
      ctx.stroke();
    }
  },

  eye(ctx) {
    // Clean anatomical eye with centered iris & pupil at (0, 0) per Rule 3
    ctx.beginPath();
    ctx.moveTo(-84, 0);
    ctx.quadraticCurveTo(0, -58, 84, 0);
    ctx.quadraticCurveTo(0, 58, -84, 0);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.blue;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = NAVY;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-11, -11, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  },

  bone(ctx) {
    ctx.save();
    ctx.rotate(-0.45);
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.lineTo(36, -12);
    ctx.bezierCurveTo(44, -36, 78, -30, 68, 0);
    ctx.bezierCurveTo(78, 30, 44, 36, 36, 12);
    ctx.lineTo(-36, 12);
    ctx.bezierCurveTo(-44, 36, -78, 30, -68, 0);
    ctx.bezierCurveTo(-78, -30, -44, -36, -36, -12);
    ctx.closePath();

    const bGrad = ctx.createLinearGradient(0, -24, 0, 24);
    bGrad.addColorStop(0, '#FFFFFF');
    bGrad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  },

  thermometer(ctx, t) {
    drawRoundedRect(ctx, -20, -82, 40, 128, 20, '#F1F5F9', true, NAVY, 8);
    ctx.beginPath();
    ctx.arc(0, 52, 32, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.red;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Animated rising mercury column
    const colH = 52 + Math.sin(t * 3) * 18;
    drawRoundedRect(ctx, -9, 44 - colH, 18, colH + 6, 9, BASE_PALETTE.red, false);
    ctx.beginPath();
    ctx.arc(0, 52, 22, 0, Math.PI * 2);
    ctx.fillStyle = BASE_PALETTE.red;
    ctx.fill();

    // Degree tick marks
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 4;
    for (const ty of [-54, -34, -14, 6]) {
      ctx.beginPath();
      ctx.moveTo(10, ty);
      ctx.lineTo(20, ty);
      ctx.stroke();
    }
  },

  star(ctx, t) {
    ctx.save();
    ctx.rotate(Math.sin(t * 2) * 0.12);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 78 : 34;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const sGrad = ctx.createRadialGradient(-10, -14, 6, 0, 0, 76);
    sGrad.addColorStop(0, '#FEF08A');
    sGrad.addColorStop(1, BASE_PALETTE.amber);
    ctx.fillStyle = sGrad;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  },

  moon(ctx) {
    ctx.beginPath();
    ctx.arc(-8, 0, 68, -Math.PI * 0.42, Math.PI * 0.42, true);
    ctx.bezierCurveTo(-32, 36, -32, -36, 9, -66);
    ctx.closePath();
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    drawFourPointSparkle(ctx, 48, -36, 14, '#FFFFFF', NAVY);
    drawFourPointSparkle(ctx, 56, 22, 10, BASE_PALETTE.gold, NAVY);
  },

  question_spark(ctx, t) {
    // High-contrast golden curiosity "?" emblem + sparkles (never a random molecule fallback)
    const bounce = Math.sin(t * 4) * 3;
    ctx.save();
    ctx.translate(0, bounce);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 138px ${FONT_FAMILY}`;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 18;
    ctx.strokeStyle = NAVY;
    ctx.strokeText('?', 0, 6);
    ctx.fillStyle = BASE_PALETTE.gold;
    ctx.fillText('?', 0, 6);

    drawFourPointSparkle(ctx, -56, -42, 16, '#FFFFFF', NAVY);
    drawFourPointSparkle(ctx, 58, -36, 14, BASE_PALETTE.blue, NAVY);
    drawFourPointSparkle(ctx, 52, 46, 12, '#FFFFFF', NAVY);
    ctx.restore();
  }
};

// Backwards-compatible aliases
const PROP_ALIASES = {
  virus: 'germ',
  germs: 'germ',
  bacteria: 'germ',
  bananas: 'banana',
  ripening_banana: 'banana_brown',
  brown_banana: 'banana_brown',
  spotted_banana: 'banana_brown',
  ethylene: 'ethylene_gas',
  c2h4: 'ethylene_gas',
  bread_loaf: 'bread',
  dough: 'yeast_bubbles',
  yeast: 'yeast_bubbles',
  inner_ear: 'ear_spiral',
  vestibular: 'ear_spiral',
  ear: 'ear_spiral',
  vertigo: 'dizzy_spiral',
  dizzy: 'dizzy_spiral',
  soap: 'soap_pin',
  bubbles: 'hand_bubbles',
  foam: 'hand_bubbles',
  water: 'water_drop',
  droplet: 'water_drop',
  oil: 'oil_drop',
  grease: 'oil_drop',
  cell: 'skin_cell',
  ice: 'ice_cube',
  snow: 'snowflake',
  frost: 'snowflake',
  rainbow: 'prism',
  sound_wave: 'wave',
  magnifying_glass: 'magnifier',
  zoom: 'magnifier',
  temperature: 'thermometer',
  heat: 'flame',
  fire: 'flame',
  fire_flame: 'flame',
  spark: 'question_spark',
  question: 'question_spark',
  knuckle: 'bone',
  knuckles: 'bone',
  joint: 'bone'
};

const ALLOWED_PROPS = Object.keys(PROP_RENDERERS);

/**
 * Resolve exact, aliased, or keyword-matched prop names cleanly without dropping to random atoms.
 */
function resolvePropName(rawName, fallback = 'question_spark') {
  if (!rawName) return fallback;
  const norm = String(rawName).toLowerCase().trim().replace(/[\s-]+/g, '_');
  if (!norm) return fallback;

  if (PROP_ALIASES[norm]) return PROP_ALIASES[norm];
  if (PROP_RENDERERS[norm]) return norm;

  const rules = [
    [/brown.*banana|banana.*brown|bruis|spot.*banana|overripe/, 'banana_brown'],
    [/banana/, 'banana'],
    [/ethylene|c2h4/, 'ethylene_gas'],
    [/(?:^|_)ear(?:$|_|drum|canal|lobe)|cochlea|vestibular/, 'ear_spiral'],
    [/dizz|spin|vertigo|swirl/, 'dizzy_spiral'],
    [/yeast|ferment|co2|dough/, 'yeast_bubbles'],
    [/bread|loaf|toast|gluten/, 'bread'],
    [/virus|germ|bacteri|microbe|pathogen/, 'germ'],
    [/soap/, 'soap_pin'],
    [/micelle/, 'micelle'],
    [/bubble|foam|lather|suds/, 'hand_bubbles'],
    [/pepper/, 'pepper_bowl'],
    [/(?:^|_)skin(?:$|_)|(?:^|_)cells?(?:$|_)|epidermis|membrane/, 'skin_cell'],
    [/(?:^|_)oil(?:$|_)|grease|lipid|(?:^|_)fat(?:$|_|ty)/, 'oil_drop'],
    [/water|rain|drop|sweat|moisture|(?:^|_)tears?(?:$|_)|liquid/, 'water_drop'],
    [/brain|neuron|dopamine|mind/, 'brain'],
    [/(?:^|_)eyes?(?:$|_|ball)|iris|pupil|vision|retina/, 'eye'],
    [/bone|knuckle|joint|skeleton/, 'bone'],
    [/onion/, 'onion'],
    [/snow|frost|crystal|lattice/, 'snowflake'],
    [/temp|thermo|celsius|degree/, 'thermometer'],
    [/(?:^|_)ice(?:$|_|cube|berg|crystal)|freez/, 'ice_cube'],
    [/kernel|corn|maize/, 'kernel'],
    [/popcorn/, 'popcorn'],
    [/prism|rainbow|spectrum|refract/, 'prism'],
    [/wave|sound|freq/, 'wave'],
    [/beaker|flask|acid|chem|solution/, 'beaker'],
    [/flame|fire|burn|(?:^|_)hot(?:$|_)|chili/, 'flame'],
    [/(?:^|_)sun(?:light|beam|ray|rise|set)?(?:$|_)|solar|(?:^|_)uv(?:$|_)/, 'sun'],
    [/lightn|bolt|shock|static|electric/, 'lightning'],
    [/gauge|pressure|psi|meter/, 'gauge'],
    [/timer|clock|watch|second/, 'timer'],
    [/headphone|music|song|audio/, 'headphones'],
    [/wolf|predator|fur/, 'wolf'],
    [/leaf|plant|tree/, 'leaf'],
    [/lock|seal|trap/, 'lock'],
    [/shield|protect|defen/, 'shield'],
    [/magnif|microscop|lens/, 'magnifier'],
    [/heart|cardiac|pulse|blood/, 'heart'],
    [/batter|charge|energy/, 'battery'],
    [/apple|(?:^|_)fruit(?:$|_)/, 'apple'],
    [/rocket|space|launch/, 'rocket'],
    [/(?:^|_)stars?(?:$|_)|twinkl/, 'star'],
    [/(?:^|_)moon(?:light)?(?:$|_)|night/, 'moon'],
    [/(?:^|_)atom(?:$|_|s)|molecul|particle/, 'molecule']
  ];

  for (const [pattern, target] of rules) {
    if (pattern.test(norm)) return target;
  }

  return fallback;
}

/**
 * Unified parametric Canvas prop entry point (maintains exact signature for auto_render_engine.js).
 */
function drawVectorProp(ctx, propName, cx, cy, size = 180, t = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 180;
  ctx.scale(s, s);
  const bob = Math.sin(t * 3.5) * 5;
  ctx.translate(0, bob);

  const key = resolvePropName(propName, 'question_spark');
  const fn = PROP_RENDERERS[key] || PROP_RENDERERS.question_spark;
  fn.call(PROP_RENDERERS, ctx, t);

  ctx.restore();
}

module.exports = {
  FONT_FAMILY,
  BASE_PALETTE,
  ALLOWED_PROPS,
  PROP_ALIASES,
  drawRoundedRect,
  drawVectorProp,
  resolvePropName
};
