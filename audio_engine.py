"""
audio_engine.py - Narration, word timings and final mix for one Short.

Usage: python audio_engine.py <script.json> <work_dir>
Reads  script.json  {"beats": [{"text": ...}], "music": "assets/music/x.mp3"}
Writes work_dir/audio.m4a and work_dir/timing.json {"duration", "voice", "words", "beats"}

The whole script is spoken in ONE request, so the narrator can never change mid-video.
"""

import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import wave

import edge_tts
import numpy as np

SR = 44100
RATE = "+10%"
EDGE_VOICES = ["en-US-AvaMultilingualNeural", "en-US-EmmaMultilingualNeural"]
KOKORO_VOICE = os.environ.get("TINYWHYS_KOKORO_VOICE", "af_heart")
TARGET_LUFS = -14.0
MAX_PAUSE = 0.30  # longer silences between words are shortened to this
BASE = os.path.dirname(os.path.abspath(__file__))


def resolve_ffmpeg():
    for cand in [os.environ.get("FFMPEG_PATH"), shutil.which("ffmpeg"),
                 os.path.join(BASE, "node_modules", "ffmpeg-static", "ffmpeg.exe"),
                 os.path.join(BASE, "node_modules", "ffmpeg-static", "ffmpeg")]:
        if cand and os.path.exists(cand):
            return cand
    raise RuntimeError("ffmpeg not found")


FFMPEG = resolve_ffmpeg()


def run_ffmpeg(args):
    res = subprocess.run([FFMPEG, "-hide_banner", "-y"] + args, capture_output=True)
    log = res.stderr.decode(errors="ignore")
    if res.returncode != 0:
        raise RuntimeError("ffmpeg failed: " + log[-600:])
    return log


def decode(path):
    res = subprocess.run([FFMPEG, "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                         capture_output=True)
    return np.frombuffer(res.stdout, dtype=np.int16).astype(np.float32) / 32768.0


def write_wav(path, samples):
    pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def alnum(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


async def speak_edge(text, voice, path):
    marks = []
    with open(path, "wb") as f:
        async for c in edge_tts.Communicate(text, voice, rate=RATE, boundary="WordBoundary").stream():
            if c["type"] == "audio":
                f.write(c["data"])
            elif c["type"] == "WordBoundary":
                marks.append((c["text"], c["offset"] / 1e7, (c["offset"] + c["duration"]) / 1e7))
    if os.path.getsize(path) < 2000 or not marks:
        raise RuntimeError("no audio received")
    return decode(path), marks


def speak_kokoro(text):
    from kokoro_onnx import Kokoro
    folder = os.path.join(BASE, "kokoro_models")
    k = Kokoro(os.path.join(folder, "kokoro-v1.0.onnx"), os.path.join(folder, "voices-v1.0.bin"))
    samples, sr = k.create(text, voice=KOKORO_VOICE, speed=1.05, lang="en-us")
    n = int(len(samples) * SR / sr)
    audio = np.interp(np.linspace(0, len(samples) - 1, n), np.arange(len(samples)), samples).astype(np.float32)
    words, t = text.split(), 0.0
    total = sum(len(w) + 1 for w in words)
    marks = []
    for w in words:
        d = (n / SR) * (len(w) + 1) / total
        marks.append((w, t, t + d))
        t += d
    return audio, marks


async def narrate(text, work):
    last = None
    for voice in EDGE_VOICES:
        for attempt in range(5):
            try:
                audio, marks = await speak_edge(text, voice, os.path.join(work, "voice.mp3"))
                return audio, marks, voice
            except Exception as e:  # Edge drops requests at random; wait and retry the same voice
                last = e
                print(f"  {voice} attempt {attempt + 1} failed: {e}")
                await asyncio.sleep(3 * (attempt + 1))
    try:
        audio, marks = speak_kokoro(text)
        return audio, marks, "kokoro:" + KOKORO_VOICE
    except Exception as e:
        raise RuntimeError(f"All narrators failed (edge: {last}; kokoro: {e})")


def align(tokens, marks):
    """Time every script token by character position, so split or merged TTS words still line up."""
    chars = []
    for text, start, end in marks:
        key = alnum(text)
        for i in range(len(key)):
            chars.append((start + (end - start) * i / len(key), start + (end - start) * (i + 1) / len(key)))
    total = sum(len(alnum(t)) for t in tokens)
    if not chars or abs(len(chars) - total) > max(4, total * 0.03):
        raise RuntimeError(f"Narration does not match the script ({len(chars)} vs {total} characters)")
    out, pos = [], 0
    for t in tokens:
        n = len(alnum(t))
        a = min(pos, len(chars) - 1)
        b = min(pos + max(n, 1) - 1, len(chars) - 1)
        out.append([chars[a][0], chars[b][1]])
        pos += n
    return out


def tighten(audio, spans):
    """Shorten long silences. Only removes audio that is actually quiet."""
    quiet = max(0.012, float(np.percentile(np.abs(audio), 95)) * 0.06)
    fade = int(0.004 * SR)
    parts, shifted, cursor, removed = [], [], 0, 0.0
    for i, (start, end) in enumerate(spans):
        shifted.append([start - removed, end - removed])
        if i + 1 == len(spans):
            break
        nxt = spans[i + 1][0]
        lo, hi = int((end + 0.10) * SR), int((nxt - 0.06) * SR)
        excess = int((nxt - end - MAX_PAUSE) * SR)
        if excess <= 0 or hi - lo < excess:
            continue
        seg = np.abs(audio[lo:hi])
        loud = np.where(seg > quiet)[0]
        cut_from = lo + (int(loud[-1]) + fade if len(loud) else 0)
        cut = min(excess, hi - cut_from)
        if cut < int(0.04 * SR):
            continue
        chunk = audio[cursor:cut_from].copy()
        chunk[-fade:] *= np.linspace(1, 0, fade)
        parts.append(chunk)
        cursor = cut_from + cut
        removed += cut / SR
    parts.append(audio[cursor:])
    return np.concatenate(parts), shifted


def make_sfx(duration, cuts):
    """Soft whoosh into every cut and a low hit on the first frame."""
    out = np.zeros(int(duration * SR) + SR, dtype=np.float32)
    rng = np.random.default_rng(7)
    n = int(0.34 * SR)
    t = np.linspace(0, 1, n)
    noise = rng.standard_normal(n + 64)
    bright = noise[:n]
    dark = np.convolve(noise, np.ones(48) / 48, mode="same")[:n] * 5
    whoosh = (dark * (1 - t) + (bright - np.roll(bright, 1)) * 0.25 * t) * np.sin(np.pi * t ** 1.6) ** 2
    whoosh = (whoosh / np.max(np.abs(whoosh)) * 0.16).astype(np.float32)
    for c in cuts:
        s = max(0, int((c - 0.20) * SR))
        out[s:s + n] += whoosh[: len(out[s:s + n])]
    m = int(0.7 * SR)
    th = np.arange(m) / SR
    hit = np.sin(2 * np.pi * (48 * th + 5 * (1 - np.exp(-18 * th)))) * np.exp(-6 * th)
    out[:m] += (hit * 0.30).astype(np.float32)
    return out[: int(duration * SR)]


def mix(work, music, duration):
    def p(name):
        return os.path.join(work, name)
    fade_at = max(0.1, duration - 0.5)
    graph = (
        "[0:a]highpass=f=85,acompressor=threshold=-20dB:ratio=3:attack=8:release=120,"
        "loudnorm=I=-16:TP=-2:LRA=7,aresample=44100,asplit=2[v][key];"
        f"[1:a]aresample=44100,loudnorm=I=-29:TP=-6:LRA=7,aresample=44100,atrim=0:{duration},afade=t=out:st={fade_at}:d=0.5[m];"
        "[m][key]sidechaincompress=threshold=0.03:ratio=3:attack=15:release=250[duck];"
        "[v][duck][2:a]amix=inputs=3:normalize=0:duration=first[out]"
    )
    run_ffmpeg(["-i", p("voice.wav"), "-stream_loop", "-1", "-i", music, "-i", p("sfx.wav"),
                "-filter_complex", graph, "-map", "[out]", "-ac", "2", "-t", str(duration), p("mix.wav")])
    # Two-pass loudness so the Short is as loud as the videos around it in the feed
    norm = f"loudnorm=I={TARGET_LUFS}:TP=-1.2:LRA=9"
    log = run_ffmpeg(["-i", p("mix.wav"), "-af", norm + ":print_format=json", "-f", "null", "-"])
    m = json.loads(log[log.rindex("{"): log.rindex("}") + 1])
    second = (f"{norm}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
              f":measured_thresh={m['input_thresh']}:offset={m['target_offset']},aresample=44100")
    run_ffmpeg(["-i", p("mix.wav"), "-af", second, "-c:a", "aac", "-b:a", "192k", p("audio.m4a")])


def main():
    script_path, work = sys.argv[1], sys.argv[2]
    with open(script_path, encoding="utf-8") as f:
        script = json.load(f)
    os.makedirs(work, exist_ok=True)

    tokens, owner = [], []
    for i, beat in enumerate(script["beats"]):
        for tok in beat["text"].split():
            tokens.append(tok)
            owner.append(i)
    text = " ".join(tokens)

    audio, marks, voice = asyncio.run(narrate(text, work))
    audio, spans = tighten(audio, align(tokens, marks))
    lead = max(0.0, spans[0][0] - 0.05)  # start speaking on frame one
    audio = audio[int(lead * SR):]
    spans = [[s - lead, e - lead] for s, e in spans]
    duration = round(spans[-1][1] + 0.8, 3)  # let the last word land before the video ends
    audio = np.pad(audio, (0, max(0, int(duration * SR) - len(audio))))[: int(duration * SR)]

    words = [{"text": t, "beat": b, "start": round(s, 3), "end": round(e, 3)}
             for t, b, (s, e) in zip(tokens, owner, spans)]
    starts = [0.0] + [next(w["start"] for w in words if w["beat"] == i) - 0.06 for i in range(1, len(script["beats"]))]
    beats = [{"start": round(s, 3), "end": round(e, 3)} for s, e in zip(starts, starts[1:] + [duration])]

    write_wav(os.path.join(work, "voice.wav"), audio)
    write_wav(os.path.join(work, "sfx.wav"), make_sfx(duration, starts[1:]))
    mix(work, os.path.join(BASE, script["music"]), duration)
    with open(os.path.join(work, "timing.json"), "w", encoding="utf-8") as f:
        json.dump({"duration": duration, "voice": voice, "words": words, "beats": beats}, f, indent=1)
    print(f"Audio ready: {duration}s, narrator {voice}")


if __name__ == "__main__":
    main()
