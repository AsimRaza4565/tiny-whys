/**
 * scene_engine.js - Animated drawings and AI vertical illustrations with varied smooth motion.
 * A scene is a function (p, t) => SVG markup on a 1080x1920 stage; p runs 0..1 over the line, t is seconds.
 */

const { spawn } = require('child_process');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { resolveFFmpeg, W, H, FPS } = require('./video_renderer');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
/** Smooth 0..1 progress between two moments of the scene. */
const ease = (p, from = 0, to = 1) => {
  const k = clamp((p - from) / (to - from));
  return k * k * (3 - 2 * k);
};

const MOTIONS = ['push-in', 'pan-right', 'pull-out', 'pan-left', 'tilt-up'];

/** Moves the camera in on a point of the drawing. */
const camera = (zoom, x, y, inner) => `<g transform="translate(540 680) scale(${zoom.toFixed(3)}) translate(${-x} ${-y})">${inner}</g>`;

/** A short label with a pointer to the part it names. */
function label(text, x, y, toX, toY, show = 1) {
  const w = text.length * 33 + 56;
  return `<g opacity="${show.toFixed(2)}"><path d="M${x} ${y} L${toX} ${toY}" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="${toX}" cy="${toY}" r="13" fill="#fff"/>
    <rect x="${x - w / 2}" y="${y - 48}" width="${w}" height="96" rx="26" fill="#fff"/><text x="${x}" y="${y + 24}" font-family="Anton" font-size="66" text-anchor="middle" fill="#14213d">${text}</text></g>`;
}

async function drawFrame(ctx, scene, p, t) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${scene(p, t)}</svg>`;
  const img = await loadImage(Buffer.from(svg));
  const zoom = 1 + 0.05 * p; // slow push-in, so a drawing never feels like a still picture
  ctx.drawImage(img, (W - W * zoom) / 2, (H - H * zoom) * 0.35, W * zoom, H * zoom);
}

/** Draws a raster image scaled to cover the 9:16 stage with smooth varied camera motion. */
function drawCoverImage(ctx, img, p = 0, w = W, h = H, motion = 'push-in') {
  const baseScale = Math.max(w / img.width, h / img.height);
  const k = clamp(p, 0, 1);
  const smooth = k * k * (3 - 2 * k);
  let zoom = 1.0;
  let tx = 0.5; // 0 = left edge aligned, 1 = right edge aligned
  let ty = 0.4; // 0 = top edge aligned, 1 = bottom edge aligned

  switch (motion) {
    case 'pull-out':
      zoom = mix(1.10, 1.01, smooth);
      break;
    case 'pan-right':
      zoom = 1.08;
      tx = mix(0.2, 0.8, smooth);
      break;
    case 'pan-left':
      zoom = 1.08;
      tx = mix(0.8, 0.2, smooth);
      break;
    case 'tilt-up':
      zoom = 1.08;
      ty = mix(0.75, 0.25, smooth);
      break;
    case 'push-in':
    default:
      zoom = mix(1.0, 1.09, smooth);
      break;
  }

  const dw = img.width * baseScale * zoom;
  const dh = img.height * baseScale * zoom;
  ctx.drawImage(img, (w - dw) * tx, (h - dh) * ty, dw, dh);
}

/** Streams rendered RGBA frames to FFmpeg and encodes a clip matching video_renderer specs. */
async function streamFrames(total, file, drawAtFrame) {
  const ctx = createCanvas(W, H).getContext('2d');
  const ff = spawn(resolveFFmpeg(), ['-hide_banner', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-pix_fmt', 'yuv420p', file]);
  let log = '';
  ff.stderr.on('data', (d) => { log = (log + d).slice(-1500); });
  ff.stdin.on('error', () => {}); // a crash is reported through the exit code below
  const done = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Scene render failed: ${log.slice(-400)}`))));
  });
  const write = async () => {
    for (let f = 0; f < total && ff.exitCode === null; f++) {
      await drawAtFrame(ctx, f / total, f / FPS);
      if (!ff.stdin.write(Buffer.from(ctx.getImageData(0, 0, W, H).data.buffer))) {
        await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), done.catch(() => {})]);
      }
    }
    ff.stdin.end();
  };
  await Promise.all([done, write()]);
  return file;
}

/** Renders an SVG scene to a clip that the video renderer treats like any other footage. */
async function renderScene(scene, seconds, file) {
  return streamFrames(Math.ceil(seconds * FPS), file, (ctx, p, t) => drawFrame(ctx, scene, p, t));
}

/** Renders a static image buffer (or optional before->after pair) into a smoothly animated 9:16 clip. */
async function renderImageClip(imageBuffer, seconds, file, { motion = 'push-in', imageAfter = null } = {}) {
  const img = await loadImage(imageBuffer);
  const afterImg = imageAfter ? await loadImage(imageAfter) : null;
  return streamFrames(Math.ceil(seconds * FPS), file, (ctx, p) => {
    drawCoverImage(ctx, img, p, W, H, motion);
    if (afterImg && p > 0.42) {
      const alpha = ease(p, 0.42, 0.62);
      ctx.save();
      ctx.globalAlpha = alpha;
      drawCoverImage(ctx, afterImg, p, W, H, motion);
      ctx.restore();
    }
  });
}

/** Vertical 9:16 preview of a generated image, matching the exact crop viewers will see. */
async function imagePreviewSheet(imageBuffer, w = 540) {
  const h = Math.round(w * H / W);
  const canvas = createCanvas(w, h);
  const img = await loadImage(imageBuffer);
  drawCoverImage(canvas.getContext('2d'), img, 0, w, h, 'push-in');
  return canvas.toBuffer('image/jpeg', 88);
}

/** Frames side by side, for reviewing a scene without watching it. */
async function sceneSheet(scene, seconds = 3, moments = [0.05, 0.5, 0.95], w = 360) {
  const h = Math.round(w * H / W);
  const sheet = createCanvas(w * moments.length, h);
  const full = createCanvas(W, H);
  for (const [i, p] of moments.entries()) {
    await drawFrame(full.getContext('2d'), scene, p, p * seconds);
    sheet.getContext('2d').drawImage(full, i * w, 0, w, h);
  }
  return sheet.toBuffer('image/jpeg', 88);
}

module.exports = { renderScene, renderImageClip, drawCoverImage, imagePreviewSheet, sceneSheet, camera, label, clamp, mix, ease, MOTIONS };
