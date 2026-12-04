/**
 * video_renderer.js - Full-screen footage, word-by-word captions, 1080x1920 @ 30 fps.
 */

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');

GlobalFonts.registerFromPath(path.join(__dirname, 'assets', 'fonts', 'Anton-Regular.ttf'), 'Anton');

const W = 1080;
const H = 1920;
const FPS = 30;
const CAPTION_Y = 1230; // above the Shorts title/buttons area
const MAX_TEXT_W = 860;
const YELLOW = '#FFE600';

function resolveFFmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) return process.env.FFMPEG_PATH;
  const bundled = require('ffmpeg-static');
  return bundled && fs.existsSync(bundled) ? bundled : 'ffmpeg';
}

function ffmpeg(args) {
  const r = spawnSync(resolveFFmpeg(), ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${String(r.stderr).slice(-500)}`);
  return r.stderr;
}

/** Removes black cinema bars: equal dark strips along the top and bottom of a clip. */
function withoutBars(clip) {
  const log = ffmpeg(['-ss', String(clip.start), '-i', clip.file, '-t', '1', '-an', '-vf', 'cropdetect=limit=20:round=2:reset=0', '-f', 'null', '-']);
  const size = log.match(/Video:.*?, (\d{3,5})x(\d{3,5})/);
  const found = [...log.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].pop();
  if (!size || !found) return '';
  const height = Number(size[2]);
  const [, , h, , top] = found.map(Number);
  const bottom = height - h - top;
  const isBar = top > height * 0.01 && top < height * 0.16 && Math.abs(top - bottom) <= height * 0.006;
  return isBar ? `crop=iw:${h - 4}:0:${top + 2},` : '';
}

/** Cut every clip to its beat, crop it around the subject, and join them without drift. */
function buildBase(clips, timing, workDir) {
  const total = Math.round(timing.duration * FPS);
  const parts = clips.map((clip, i) => {
    const from = Math.round(timing.beats[i].start * FPS);
    const to = i === clips.length - 1 ? total : Math.round(timing.beats[i + 1].start * FPS);
    const frames = to - from;
    const out = path.join(workDir, `part_${i + 1}.mp4`);
    ffmpeg(['-ss', String(clip.start), '-i', clip.file, '-an', '-vf',
      `${clip.drawn ? '' : withoutBars(clip)}fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,` +
      `crop=${W}:${H}:'min(max(iw*${clip.focusX}-${W / 2},0),iw-${W})':'(ih-${H})/2',` +
      `eq=contrast=1.06:saturation=1.15,unsharp=5:5:0.5,tpad=stop_mode=clone:stop_duration=2,setsar=1,format=yuv420p`,
      '-frames:v', String(frames), '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', out]);
    return out;
  });
  const list = path.join(workDir, 'parts.txt');
  fs.writeFileSync(list, parts.map((p) => `file '${path.basename(p)}'`).join('\n'));
  const base = path.join(workDir, 'base.mp4');
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', base]);
  return { base, total };
}

/** Groups of up to 3 words that never cross a beat or a sentence end. */
function captionGroups(words) {
  const groups = [];
  let cur = [];
  const flush = () => { if (cur.length) groups.push(cur); cur = []; };
  for (const w of words) {
    const length = [...cur, w].map((x) => x.text).join(' ').length;
    if (cur.length && (cur.length >= 3 || cur[0].beat !== w.beat || length > 17)) flush();
    cur.push(w);
    if (/[.,!?;:]$/.test(w.text)) flush();
  }
  flush();
  return groups.map((g, i) => ({
    words: g.map((w) => ({ ...w, show: w.text.replace(/[.,!?;:"“”]+/g, '').toUpperCase() })),
    start: i === 0 ? 0 : g[0].start - 0.04,
    end: groups[i + 1] ? groups[i + 1][0].start - 0.04 : Infinity
  }));
}

function fitFont(ctx, text, size) {
  let s = size;
  do { ctx.font = `${s}px Anton`; s -= 4; } while (ctx.measureText(text).width > MAX_TEXT_W && s > 40);
  return s + 4;
}

function outlined(ctx, text, x, y, size, color) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = '#000';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const pop = (age) => (age < 0.12 ? 0.86 + 1.5 * age * (1 - age / 0.24) : 1);

function drawOverlay(ctx, t, groups) {
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  const g = groups.find((x) => t >= x.start && t < x.end);
  if (g) {
    const line = g.words.map((w) => w.show).join(' ');
    const size = fitFont(ctx, line, 128);
    const space = ctx.measureText(' ').width;
    const widths = g.words.map((w) => ctx.measureText(w.show).width);
    ctx.save();
    ctx.translate(W / 2, CAPTION_Y);
    const k = g.start === 0 ? 1 : pop(t - g.start);
    ctx.scale(k, k);
    let x = -(widths.reduce((a, b) => a + b, 0) + space * (widths.length - 1)) / 2;
    const active = g.words.reduce((best, w, i) => (t >= w.start - 0.04 ? i : best), 0);
    g.words.forEach((w, i) => {
      outlined(ctx, w.show, x, 0, size, i === active ? YELLOW : '#FFF');
      x += widths[i] + space;
    });
    ctx.restore();
  }
}

async function renderVideo({ timing, clips, workDir, outputPath, thumbPath, title }) {
  const { base, total } = buildBase(clips, timing, workDir);
  const groups = captionGroups(timing.words);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  const ff = spawn(resolveFFmpeg(), ['-hide_banner', '-y', '-i', base,
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-i', path.join(workDir, 'audio.m4a'),
    '-filter_complex', '[0:v][1:v]overlay=format=auto,format=yuv420p[v]', '-map', '[v]', '-map', '2:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '14M', '-bufsize', '28M',
    '-c:a', 'copy', '-movflags', '+faststart', '-frames:v', String(total), outputPath]);
  let log = '';
  ff.stderr.on('data', (d) => { log = (log + d).slice(-2000); });
  ff.stdin.on('error', () => {}); // a crash is reported through the exit code below
  const done = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Render failed: ${log.slice(-500)}`))));
  });
  const write = async () => {
    for (let f = 0; f < total && ff.exitCode === null; f++) {
      drawOverlay(ctx, f / FPS, groups);
      if (!ff.stdin.write(Buffer.from(ctx.getImageData(0, 0, W, H).data.buffer))) {
        await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), done.catch(() => {})]);
      }
    }
    ff.stdin.end();
  };
  await Promise.all([done, write()]);

  await renderThumbnail(base, title, workDir, thumbPath);
  return { duration: timing.duration, sizeMB: (fs.statSync(outputPath).size / 1048576).toFixed(1) };
}

async function renderThumbnail(base, title, workDir, thumbPath) {
  const still = path.join(workDir, 'thumb.png');
  ffmpeg(['-i', base, '-frames:v', '1', still]);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(await loadImage(still), 0, 0);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const lines = [];
  ctx.font = '130px Anton';
  for (const word of title.toUpperCase().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && ctx.measureText(`${last} ${word}`).width <= MAX_TEXT_W) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  lines.forEach((l, i) => outlined(ctx, l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * 165, 130, i === lines.length - 1 ? YELLOW : '#FFF'));
  fs.writeFileSync(thumbPath, canvas.toBuffer('image/jpeg', 90));
}

module.exports = { renderVideo, captionGroups, ffmpeg, resolveFFmpeg, W, H, FPS };
