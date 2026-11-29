"""
audio_engine.py - Automated Audio Synthesis & Word-Level Caption Pipeline
Generates speech with resilient 3-tier TTS (Edge TTS -> Kokoro-82M local neural -> gTTS),
maintains a consistent narrator voice across all scenes, extracts/estimates word
boundaries, builds safe caption cards, and mixes narration with ducked lo-fi music.
"""

import asyncio
import importlib
import json
import os
import re
import shutil
import subprocess
import wave
import numpy as np
import edge_tts

SAMPLE_RATE = 44100
EDGE_VOICES = [
    "en-IN-NeerjaNeural",
    "en-IN-NeerjaExpressiveNeural",
    "en-IN-AartiNeural",
    "en-US-JennyNeural",
]
RATE = "+0%"  # Natural, easy-to-follow cadence chosen with girl_02_Neerja_in
KOKORO_VOICE = os.environ.get("TINYWHYS_KOKORO_VOICE", "af_heart")
KOKORO_SPEED = float(os.environ.get("TINYWHYS_KOKORO_SPEED", "0.96"))

_KOKORO_INSTANCE = None


def resolve_ffmpeg():
    env_ff = os.environ.get("FFMPEG_PATH")
    if env_ff and os.path.exists(env_ff):
        return env_ff
    which_ff = shutil.which("ffmpeg")
    if which_ff:
        return which_ff
    base_dir = os.path.dirname(os.path.abspath(__file__))
    for rel in ["node_modules/ffmpeg-static/ffmpeg.exe", "node_modules/ffmpeg-static/ffmpeg"]:
        cand = os.path.join(base_dir, rel)
        if os.path.exists(cand):
            return cand
    winget_ff = r"C:\Users\Asim\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe"
    if os.path.exists(winget_ff):
        return winget_ff
    return "ffmpeg"


FFMPEG = resolve_ffmpeg()


def normalize_tts_text(text):
    """Normalize smart typography and symbols that can trigger Edge SSML rejections."""
    cleaned = str(text or "")
    cleaned = re.sub(r"\s*[\u2014\u2013]\s*", ", ", cleaned)
    replacements = {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2026": "...",
        "\u00b0F": " degrees Fahrenheit",
        "\u00b0C": " degrees Celsius",
        "\u00b0": " degrees",
    }
    for src, dst in replacements.items():
        cleaned = cleaned.replace(src, dst)
    cleaned = re.sub(r"[^\x20-\x7E]", " ", cleaned)
    cleaned = re.sub(r"\s+([,.;:!?])", r"\1", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    return cleaned


def estimate_word_timings(text, duration):
    """Build smooth length-proportional word timestamps when boundary metadata is absent."""
    raw_words = [w for w in str(text or "").split() if re.search(r"[A-Za-z0-9]", w)]
    if not raw_words or duration <= 0:
        return []
    weights = [max(1, len(re.sub(r"[^A-Za-z0-9]", "", w))) + 1 for w in raw_words]
    total_w = float(sum(weights))
    cursor = 0.0
    out = []
    for word, wt in zip(raw_words, weights):
        dur = max(0.06, duration * (wt / total_w))
        end = min(duration, cursor + dur)
        out.append({
            "text": word,
            "start": round(cursor, 3),
            "duration": round(max(0.05, end - cursor), 3),
            "end": round(end, 3),
        })
        cursor = end
    return out


def chunk_words_to_safe_lines(words, max_words=5, max_chars_per_line=22):
    """Chunk words into safe cards (max 2 lines, max 22 chars per line)."""
    chunks = []
    curr = []
    for w in words:
        curr.append(w)
        if len(curr) >= max_words:
            chunks.append(curr)
            curr = []
    if curr:
        chunks.append(curr)

    cards = []
    for chunk in chunks:
        card_words = [w["text"] for w in chunk]
        total_chars = sum(len(w) for w in card_words) + len(card_words) - 1

        if total_chars <= max_chars_per_line:
            lines = [" ".join(card_words)]
        else:
            mid = len(card_words) // 2
            best_split = mid
            best_diff = 999
            for s in range(1, len(card_words)):
                l1 = " ".join(card_words[:s])
                l2 = " ".join(card_words[s:])
                if len(l1) <= max_chars_per_line and len(l2) <= max_chars_per_line:
                    diff = abs(len(l1) - len(l2))
                    if diff < best_diff:
                        best_diff = diff
                        best_split = s
            lines = [" ".join(card_words[:best_split]), " ".join(card_words[best_split:])]

        cards.append({
            "words": chunk,
            "lines": lines,
            "start": chunk[0]["start"],
            "end": chunk[-1]["end"]
        })
    return cards


def get_audio_duration(file_path):
    ffprobe_name = "ffprobe.exe" if os.name == "nt" else "ffprobe"
    sibling_probe = os.path.join(os.path.dirname(FFMPEG), ffprobe_name)
    ffprobe_bin = sibling_probe if os.path.exists(sibling_probe) else shutil.which("ffprobe")
    if ffprobe_bin:
        probe_cmd = [
            ffprobe_bin,
            "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", file_path
        ]
        res = subprocess.run(probe_cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        out = res.stdout.strip()
        if out:
            try:
                return float(out)
            except ValueError:
                pass
    dec = subprocess.run(
        [FFMPEG, "-i", file_path, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL
    )
    return round(len(dec.stdout) / (2.0 * 16000.0), 3)


def _get_kokoro():
    global _KOKORO_INSTANCE
    if _KOKORO_INSTANCE is not None:
        return _KOKORO_INSTANCE
    Kokoro = importlib.import_module("kokoro_onnx").Kokoro
    base_dir = os.path.dirname(os.path.abspath(__file__))
    for folder in [os.environ.get("KOKORO_DIR", ""), os.path.join(base_dir, "kokoro_models")]:
        if not folder:
            continue
        model = os.path.join(folder, "kokoro-v1.0.onnx")
        voices = os.path.join(folder, "voices-v1.0.bin")
        if os.path.exists(model) and os.path.exists(voices) and os.path.getsize(model) > 1_000_000:
            _KOKORO_INSTANCE = Kokoro(model, voices)
            return _KOKORO_INSTANCE
    raise RuntimeError("Kokoro model files not found in kokoro_models/")


def kokoro_available():
    try:
        _get_kokoro()
        return True
    except Exception:
        return False


def synthesize_scene_kokoro(text, wav_path):
    """Synthesize a single scene with local Kokoro-82M neural TTS (zero rate limits/IP blocks)."""
    k = _get_kokoro()
    clean_text = normalize_tts_text(text)
    lang = "en-gb" if KOKORO_VOICE.startswith("b") else "en-us"
    samples, sr = k.create(clean_text, voice=KOKORO_VOICE, speed=KOKORO_SPEED, lang=lang)
    pcm = np.clip(samples, -1.0, 1.0)
    int_pcm = (pcm * 32767.0).astype(np.int16)
    tmp_wav = wav_path + ".tmp.wav"
    with wave.open(tmp_wav, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(int(sr))
        wf.writeframes(int_pcm.tobytes())
    if os.path.exists(wav_path):
        os.remove(wav_path)
    os.rename(tmp_wav, wav_path)
    duration = len(int_pcm) / float(sr)
    words = estimate_word_timings(clean_text, duration)
    return wav_path, words, duration


def synthesize_scene_gtts(text, mp3_path):
    """Emergency fallback TTS via Google Translate Indian-English female voice."""
    gTTS = importlib.import_module("gtts").gTTS
    clean_text = normalize_tts_text(text)
    raw_mp3 = mp3_path + ".raw.mp3"
    tmp_mp3 = mp3_path + ".tmp.mp3"
    tts = gTTS(text=clean_text, lang="en", tld="co.in", slow=False)
    tts.save(raw_mp3)
    res = subprocess.run(
        [FFMPEG, "-y", "-i", raw_mp3, "-filter:a", "atempo=1.02", tmp_mp3],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    if res.returncode == 0 and os.path.exists(tmp_mp3) and os.path.getsize(tmp_mp3) > 1000:
        os.remove(raw_mp3)
    else:
        tmp_mp3 = raw_mp3
    if os.path.exists(mp3_path):
        os.remove(mp3_path)
    os.rename(tmp_mp3, mp3_path)
    duration = get_audio_duration(mp3_path)
    if duration <= 0.15:
        raise RuntimeError("gTTS produced empty audio")
    words = estimate_word_timings(clean_text, duration)
    return mp3_path, words, duration


async def synthesize_scene_edge(text, mp3_path, sc_id):
    """Try Edge TTS cleanly with sanitized text, voice failover, and estimated-word rescue."""
    clean_text = normalize_tts_text(text)
    voice_plan = [
        (EDGE_VOICES[0], 0.8),
        (EDGE_VOICES[0], 2.0),
        (EDGE_VOICES[1], 1.5),
        (EDGE_VOICES[2], 1.5),
        (EDGE_VOICES[3], 1.5),
    ]
    tmp_audio = mp3_path + ".tmp"
    last_err = None

    for attempt, (voice, delay) in enumerate(voice_plan, start=1):
        try:
            await asyncio.sleep(delay)
            communicate = edge_tts.Communicate(clean_text, voice, rate=RATE, boundary="WordBoundary")
            words = []
            with open(tmp_audio, "wb") as f:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        f.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        words.append({
                            "text": chunk["text"],
                            "start": chunk["offset"] / 1e7,
                            "duration": chunk["duration"] / 1e7,
                            "end": (chunk["offset"] + chunk["duration"]) / 1e7,
                        })
            if os.path.exists(tmp_audio) and os.path.getsize(tmp_audio) > 1000:
                raw_duration = get_audio_duration(tmp_audio)
                if raw_duration > 0.25:
                    if not words:
                        words = estimate_word_timings(clean_text, raw_duration)
                    if os.path.exists(mp3_path):
                        os.remove(mp3_path)
                    os.rename(tmp_audio, mp3_path)
                    return mp3_path, words, raw_duration, voice
            if os.path.exists(tmp_audio):
                os.remove(tmp_audio)
        except Exception as e:
            last_err = e
            if os.path.exists(tmp_audio):
                try:
                    os.remove(tmp_audio)
                except Exception:
                    pass
            print(f"  ⚠ Scene {sc_id} Edge attempt {attempt} ({voice}) failed: {e}")

    raise RuntimeError(f"Edge TTS failed for Scene {sc_id}: {last_err}")


async def _render_all_scenes_with_engine(scenes, out_dir, vid_id, engine_mode, force=False):
    scene_results = []
    for sc in scenes:
        sc_id = sc["scene_id"]
        text = sc["text"]
        ext = "wav" if engine_mode == "kokoro" else "mp3"
        audio_file = os.path.join(out_dir, f"scene_{sc_id}.{ext}")
        words_file = os.path.join(out_dir, f"scene_{sc_id}_words.json")

        words = []
        raw_duration = 0.0
        used_file = audio_file

        if not force and os.path.exists(audio_file) and os.path.getsize(audio_file) > 1000 and os.path.exists(words_file):
            try:
                with open(words_file, "r", encoding="utf-8") as wf:
                    cached = json.load(wf)
                if isinstance(cached, list) and len(cached) > 0:
                    raw_duration = get_audio_duration(audio_file)
                    if raw_duration > 0.2:
                        words = cached
                        print(f"  ✓ Scene {sc_id} (cached {engine_mode}): {raw_duration:.2f}s speech")
            except Exception:
                words = []

        if not words or raw_duration <= 0.2:
            if engine_mode == "edge":
                used_file, words, raw_duration, used_voice = await synthesize_scene_edge(text, audio_file, sc_id)
                print(f"  ✓ Scene {sc_id} (edge {used_voice}): {raw_duration:.2f}s speech")
            elif engine_mode == "kokoro":
                used_file, words, raw_duration = synthesize_scene_kokoro(text, audio_file)
                print(f"  ✓ Scene {sc_id} (kokoro {KOKORO_VOICE}): {raw_duration:.2f}s speech")
            elif engine_mode == "gtts":
                used_file, words, raw_duration = synthesize_scene_gtts(text, audio_file)
                print(f"  ✓ Scene {sc_id} (gtts): {raw_duration:.2f}s speech")
            else:
                raise ValueError(f"Unknown engine_mode: {engine_mode}")

            with open(words_file, "w", encoding="utf-8") as wf:
                json.dump(words, wf, indent=2)

        scene_results.append((sc_id, used_file, words, raw_duration))
    return scene_results


async def synthesize_all_scenes(script_data, force=False):
    vid_id = script_data.get("id") or script_data.get("video_id") or 4
    out_dir = f"audio_scenes_v{vid_id}"
    os.makedirs(out_dir, exist_ok=True)
    scenes = script_data.get("scenes", [])

    print(f"\n1. Synthesizing {len(scenes)} scenes for Video #{vid_id}...")

    # Try Edge TTS first; if blocked/throttled on ANY scene, re-run ALL scenes on Kokoro (or gTTS)
    # so the narrator voice stays 100% consistent from Scene 1 to Scene 8.
    engine_chain = ["edge"]
    if kokoro_available():
        engine_chain.append("kokoro")
    engine_chain.append("gtts")

    scene_results = None
    last_err = None
    for idx, engine_mode in enumerate(engine_chain):
        try:
            # Force clean re-synthesis when failing over to a different voice engine
            failover_force = force or idx > 0
            scene_results = await _render_all_scenes_with_engine(scenes, out_dir, vid_id, engine_mode, force=failover_force)
            break
        except Exception as err:
            last_err = err
            print(f"\n⚠️ Engine '{engine_mode}' unavailable ({err}). Failing over consistently for all {len(scenes)} scenes...")

    if not scene_results:
        raise RuntimeError(f"All TTS engines failed for Video #{vid_id}: {last_err}")

    scene_timings = []
    all_cards = []
    current_offset = 0.0

    for sc_id, audio_file, words, raw_duration in scene_results:
        scene_duration = round(raw_duration + 0.25, 2)
        cards = chunk_words_to_safe_lines(words)
        for card in cards:
            global_words = []
            for w in card["words"]:
                global_words.append({
                    "text": w["text"],
                    "start": round(w["start"] + current_offset, 3),
                    "end": round(w["end"] + current_offset, 3),
                    "duration": round(w["duration"], 3)
                })
            all_cards.append({
                "scene_id": sc_id,
                "lines": card["lines"],
                "words": global_words,
                "start": round(card["start"] + current_offset, 3),
                "end": round(card["end"] + current_offset, 3)
            })

        scene_timings.append({
            "scene_id": sc_id,
            "start": round(current_offset, 3),
            "duration": round(scene_duration, 3),
            "file": audio_file
        })
        current_offset += scene_duration

    total_duration = round(current_offset, 2)
    print(f"\nTotal video speech timeline: {total_duration}s")

    with open("global_captions.json", "w", encoding="utf-8") as f:
        json.dump(all_cards, f, indent=2)
    with open(f"captions_video_{vid_id}.json", "w", encoding="utf-8") as f:
        json.dump(all_cards, f, indent=2)
    with open("scene_timings.json", "w", encoding="utf-8") as f:
        json.dump(scene_timings, f, indent=2)
    with open(f"scene_timings_video_{vid_id}.json", "w", encoding="utf-8") as f:
        json.dump(scene_timings, f, indent=2)

    return total_duration, scene_timings


def synthesize_lofi_music(total_duration):
    """Generate subtle warm lo-fi background track with NumPy."""
    total_samples = int(total_duration * SAMPLE_RATE)
    music = np.zeros(total_samples, dtype=np.float32)

    progression = [
        [130.81, 196.00, 246.94, 293.66],  # Cmaj7
        [110.00, 164.81, 196.00, 246.94],  # Am7
        [87.31, 130.81, 164.81, 220.00],   # Fmaj7
        [98.00, 146.83, 174.61, 246.94]    # G7
    ]
    bar_sec = 3.0
    total_bars = int(np.ceil(total_duration / bar_sec))

    for bar_idx in range(total_bars):
        chord = progression[bar_idx % len(progression)]
        bar_time = bar_idx * bar_sec
        for note_idx, freq in enumerate(chord):
            note_time = bar_time + note_idx * 0.05
            if note_time < total_duration:
                dur = min(2.5, total_duration - note_time)
                t = np.linspace(0, dur, int(dur * SAMPLE_RATE), endpoint=False)
                note_wave = (
                    0.6 * np.sin(2 * np.pi * freq * t) +
                    0.25 * np.sin(4 * np.pi * freq * t) +
                    0.15 * np.sin(6 * np.pi * freq * t)
                ) * np.exp(-1.8 * t)
                s_idx = int(note_time * SAMPLE_RATE)
                e_idx = s_idx + len(note_wave)
                if e_idx <= total_samples:
                    music[s_idx:e_idx] += note_wave

    max_val = np.max(np.abs(music))
    if max_val > 0:
        music = (music / max_val) * 0.08  # ducked to -22dB
    return music


def mix_master_audio(total_duration, scene_timings, vid_id=4):
    print("\n2. Mixing narration and lo-fi background music...")
    total_samples = int(total_duration * SAMPLE_RATE)
    master = np.zeros(total_samples, dtype=np.float32)

    for sc in scene_timings:
        start_sample = int(sc["start"] * SAMPLE_RATE)
        cmd = [FFMPEG, "-i", sc["file"], "-f", "s16le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"]
        pipe = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        raw, _ = pipe.communicate()
        speech_samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        end_sample = min(start_sample + len(speech_samples), total_samples)
        length = end_sample - start_sample
        master[start_sample:end_sample] += speech_samples[:length] * 0.95

    bg_music = synthesize_lofi_music(total_duration)
    master = master + bg_music[:len(master)]

    max_amp = np.max(np.abs(master))
    if max_amp > 0.98:
        master = master * (0.95 / max_amp)

    wav_path = f"master_audio_v{vid_id}.wav"
    m4a_path = f"master_audio_video_{vid_id}.m4a"
    int_samples = (master * 32767.0).astype(np.int16)

    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(int_samples.tobytes())

    res = subprocess.run([
        FFMPEG, "-y", "-i", wav_path,
        "-c:a", "aac", "-b:a", "192k",
        m4a_path
    ], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    if res.returncode != 0 or not os.path.exists(m4a_path):
        raise RuntimeError(f"FFmpeg AAC encode failed: {res.stderr.decode(errors='ignore')[-300:]}")

    if os.path.exists(wav_path):
        os.remove(wav_path)

    shutil.copyfile(m4a_path, "master_audio.m4a")
    print(f"  ✓ Master audio saved to: {m4a_path} and master_audio.m4a ({total_duration:.2f}s)")
    return m4a_path


async def run_audio_pipeline(force=False):
    with open("current_script.json", "r", encoding="utf-8") as f:
        script_data = json.load(f)

    vid_id = script_data.get("id") or script_data.get("video_id") or 4
    total_dur, timings = await synthesize_all_scenes(script_data, force=force)
    mix_master_audio(total_dur, timings, vid_id=vid_id)
    print("\n✅ Audio generation complete! Captions & timeline synced.\n")


if __name__ == "__main__":
    import sys
    force_flag = "--force" in sys.argv
    asyncio.run(run_audio_pipeline(force=force_flag))
