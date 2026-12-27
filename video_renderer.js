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
const CAPTION_Y = 1360; // lower third, safely above the Shorts title/buttons area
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
    words: g.map((w) => ({ ...w, show: w.text.replace(/[.,!?;:()"“”]+/g, '').toUpperCase() })),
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

const THUMB_STOP = new Set([
  'A', 'AN', 'THE', 'AND', 'OR', 'BUT', 'IF', 'IN', 'ON', 'AT', 'TO', 'FOR', 'OF', 'BY', 'FROM',
  'WITH', 'INTO', 'OVER', 'UNDER', 'AFTER', 'BEFORE', 'THROUGH', 'DURING', 'BETWEEN', 'WITHOUT',
  'ABOUT', 'AS', 'THAN', 'SO', 'WHY', 'HOW', 'WHAT', 'WHEN', 'WHERE', 'WHO', 'WHICH',
  'YOU', 'YOUR', 'YOURS', 'YOURE', 'YOULL', 'WE', 'OUR', 'I', 'IM', 'IVE', 'MY', 'ME',
  'THEY', 'THEIR', 'THEM', 'THEYRE', 'IT', 'ITS',
  'THIS', 'THAT', 'THESE', 'THOSE', 'SOME', 'PEOPLE', 'ONE', 'OWN', 'YOURSELF',
  'DO', 'DOES', 'DID', 'DONT', 'DOESNT', 'DIDNT', 'CAN', 'CANT', 'COULD', 'COULDNT',
  'WILL', 'WONT', 'WOULD', 'WOULDNT', 'SHOULD', 'SHOULDNT',
  'IS', 'ISNT', 'ARE', 'ARENT', 'WAS', 'WASNT', 'WERE', 'WERENT', 'BE', 'BEEN', 'BEING',
  'HAVE', 'HAS', 'HAD', 'HAVENT', 'HASNT',
  'GET', 'MAKE', 'MAKES', 'MADE', 'FEEL', 'FEELS', 'SEEM', 'LOOK', 'SEE', 'READ',
  'HAPPEN', 'HAPPENS', 'ACTUALLY', 'REALLY', 'EVER', 'ALWAYS', 'NEVER', 'STILL',
  'JUST', 'EVEN', 'ONLY', 'TOO', 'FAST', 'MUCH', 'MORE', 'MOST', 'RIGHT', 'NOW', 'LIKE'
]);
const THUMB_BOOST = /^(ONLY|FIRST|REAL|TRUE|SECRET|HIDDEN|NEVER|ALWAYS|TWO|THREE|FOUR|FIVE|BRAIN|100|\d+)$/;
const stripThumbToken = (s) => String(s || '')
  .toUpperCase()
  .replace(/['’]/g, '')
  .replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, '')
  .trim();

/**
 * Mark key phrases in a thumbnail title for yellow (#FFE600) emphasis instead of
 * coloring the entire last line. Uses AI-chosen phrases (`explicitKeywords`) when
 * present in the title, falling back to a structural/content-word extractor.
 */
function selectThumbHighlights(lines, explicitKeywords = []) {
  const flat = [];
  (lines || []).forEach((line, lineIdx) => {
    String(line || '').split(/\s+/).filter(Boolean).forEach((raw) => {
      flat.push({ lineIdx, raw, bare: stripThumbToken(raw), highlight: false });
    });
  });
  if (!flat.length) return [];

  let marked = 0;
  for (const kw of Array.isArray(explicitKeywords) ? explicitKeywords : []) {
    const parts = String(kw || '').split(/\s+/).map(stripThumbToken).filter(Boolean);
    if (!parts.length) continue;
    for (let i = 0; i <= flat.length - parts.length; i++) {
      if (parts.every((p, off) => flat[i + off].bare === p)) {
        for (let off = 0; off < parts.length; off++) {
          if (!flat[i + off].highlight) { flat[i + off].highlight = true; marked++; }
        }
        break;
      }
    }
  }

  if (!marked) {
    const colonIdx = flat.findIndex((t) => /[:：—]$/.test(t.raw));
    const afterStart = colonIdx >= 0 && colonIdx < flat.length - 1 ? colonIdx + 1 : 0;
    if (colonIdx >= 0 && colonIdx < flat.length - 1) {
      for (let i = 0; i <= colonIdx; i++) { flat[i].highlight = true; marked++; }
    }

    const runs = [];
    let cur = null;
    for (let i = afterStart; i < flat.length; i++) {
      const b = flat[i].bare;
      const numberBridge = b === 'ONE' && i + 1 < flat.length && Boolean(flat[i + 1].bare) && !THUMB_STOP.has(flat[i + 1].bare);
      const ampBridge = flat[i].raw === '&' && cur && cur.end === i && i + 1 < flat.length && Boolean(flat[i + 1].bare) && !THUMB_STOP.has(flat[i + 1].bare);
      const isContent = ampBridge || (Boolean(b) && (!THUMB_STOP.has(b) || numberBridge));
      if (isContent) {
        if (!cur) cur = { start: i, end: i + 1 };
        else cur.end = i + 1;
      } else if (cur) {
        runs.push(cur);
        cur = null;
      }
    }
    if (cur) runs.push(cur);

    if (runs.length) {
      const scored = runs.map((r, idx) => {
        const toks = flat.slice(r.start, r.end);
        const len = toks.length;
        const hasDigit = toks.some((t) => /\d+/.test(t.bare));
        const hasBoost = toks.some((t) => THUMB_BOOST.test(t.bare));
        const score = len * 3 + (hasBoost ? 4 : 0) + (hasDigit ? 2 : 0) + (idx === 0 && colonIdx < 0 ? 1 : 0);
        return { ...r, len, score };
      });
      const sorted = [...scored].sort((a, b) => b.score - a.score || a.start - b.start);
      const maxSpans = colonIdx >= 0 ? 1 : Math.min(2, sorted.length);
      const maxWords = Math.max(2, Math.ceil(flat.length * 0.5));
      let picked = 0;
      for (const r of sorted) {
        if (picked >= maxSpans) break;
        if (marked > 0 && marked + r.len > maxWords && sorted.length > 1) continue;
        for (let i = r.start; i < r.end; i++) { flat[i].highlight = true; marked++; }
        picked++;
      }
      if (!marked) {
        for (let i = sorted[0].start; i < sorted[0].end; i++) { flat[i].highlight = true; marked++; }
      }
    }
    if (!marked) flat[flat.length - 1].highlight = true;
  }

  return lines.map((_, lineIdx) => {
    const segs = [];
    for (const tok of flat.filter((t) => t.lineIdx === lineIdx)) {
      const last = segs[segs.length - 1];
      if (last && last.highlight === tok.highlight) last.text += ' ' + tok.raw;
      else segs.push({ text: tok.raw, highlight: tok.highlight });
    }
    return segs;
  });
}

function wrapThumbLines(ctx, title, maxW = MAX_TEXT_W, baseSize = 130) {
  const words = String(title || '').toUpperCase().replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return { lines: [], fontSize: baseSize };

  let fontSize = baseSize;
  ctx.font = `${fontSize}px Anton`;
  while (words.some((w) => ctx.measureText(w).width > maxW) && fontSize > 48) {
    fontSize -= 4;
    ctx.font = `${fontSize}px Anton`;
  }

  const greedy = (fsz) => {
    ctx.font = `${fsz}px Anton`;
    const out = [];
    for (const word of words) {
      const last = out[out.length - 1];
      if (last && ctx.measureText(`${last} ${word}`).width <= maxW) out[out.length - 1] = `${last} ${word}`;
      else out.push(word);
    }
    return out;
  };

  let lines = greedy(fontSize);
  while (lines.length > 4 && fontSize > 72) {
    fontSize -= 6;
    lines = greedy(fontSize);
  }

  const k = lines.length;
  if (k > 1 && words.length <= 16) {
    ctx.font = `${fontSize}px Anton`;
    let best = null;
    const splits = (start, left) => {
      if (left === 1) {
        const line = words.slice(start).join(' ');
        const w = ctx.measureText(line).width;
        return w <= maxW ? [{ lines: [line], widths: [w] }] : [];
      }
      const res = [];
      for (let end = start + 1; end <= words.length - left + 1; end++) {
        const line = words.slice(start, end).join(' ');
        const w = ctx.measureText(line).width;
        if (w > maxW) break;
        for (const rest of splits(end, left - 1)) {
          res.push({ lines: [line, ...rest.lines], widths: [w, ...rest.widths] });
        }
      }
      return res;
    };
    for (const cand of splits(0, k)) {
      const worst = Math.max(...cand.widths);
      const spread = worst - Math.min(...cand.widths);
      if (!best || worst < best.worst - 1 || (Math.abs(worst - best.worst) <= 1 && spread < best.spread)) {
        best = { worst, spread, lines: cand.lines };
      }
    }
    if (best) lines = best.lines;
  }

  return { lines, fontSize };
}

async function renderVideo({ timing, clips, workDir, outputPath, thumbPath, title, thumbKeywords = [] }) {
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

  await renderThumbnail(base, title, workDir, thumbPath, thumbKeywords);
  return { duration: timing.duration, sizeMB: (fs.statSync(outputPath).size / 1048576).toFixed(1) };
}

async function renderThumbnailFromImage(imagePath, title, thumbPath, thumbKeywords = []) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(await loadImage(imagePath), 0, 0, W, H);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const { lines, fontSize } = wrapThumbLines(ctx, title, MAX_TEXT_W, 130);
  const segments = selectThumbHighlights(lines, thumbKeywords);
  const lineGap = Math.round(fontSize * 1.27);

  ctx.font = `${fontSize}px Anton`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = fontSize * 0.2;
  ctx.strokeStyle = '#000';
  const space = ctx.measureText(' ').width;

  segments.forEach((lineSegs, i) => {
    const y = H / 2 + (i - (segments.length - 1) / 2) * lineGap;
    const widths = lineSegs.map((s) => ctx.measureText(s.text).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + space * Math.max(0, lineSegs.length - 1);
    let x = W / 2 - totalW / 2;
    const positions = lineSegs.map((_, idx) => {
      const pos = x;
      x += widths[idx] + space;
      return pos;
    });

    // Two-pass stroke then fill so adjacent black outlines never overlap a neighbor word's fill
    lineSegs.forEach((seg, idx) => ctx.strokeText(seg.text, positions[idx], y));
    lineSegs.forEach((seg, idx) => {
      ctx.fillStyle = seg.highlight ? YELLOW : '#FFF';
      ctx.fillText(seg.text, positions[idx], y);
    });
  });

  const buf = canvas.toBuffer('image/jpeg', 90);
  if (thumbPath) fs.writeFileSync(thumbPath, buf);
  return buf;
}

async function renderThumbnail(base, title, workDir, thumbPath, thumbKeywords = []) {
  const still = path.join(workDir, 'thumb.png');
  ffmpeg(['-i', base, '-frames:v', '1', still]);
  return renderThumbnailFromImage(still, title, thumbPath, thumbKeywords);
}

module.exports = {
  renderVideo,
  renderThumbnail,
  renderThumbnailFromImage,
  selectThumbHighlights,
  wrapThumbLines,
  captionGroups,
  ffmpeg,
  resolveFFmpeg,
  W,
  H,
  FPS
};
