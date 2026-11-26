"""
audio_engine.py - Automated Audio Synthesis & Word-Level Caption Pipeline
Generates speech with Edge TTS, extracts word boundaries, builds formatted
safe caption cards, and mixes narration with ducked lo-fi background music.
"""

import asyncio
import json
import os
import shutil
import subprocess
import time
import numpy as np
import edge_tts

SAMPLE_RATE = 44100
VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+15%"  # Speeds speech slightly to keep total Shorts length comfortably within 52-56s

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
    # Fallback: decode to 16kHz mono PCM via ffmpeg and compute exact duration
    dec = subprocess.run(
        [FFMPEG, "-i", file_path, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL
    )
    return round(len(dec.stdout) / (2.0 * 16000.0), 3)

async def synthesize_all_scenes(script_data, force=False):
    vid_id = script_data.get("id") or script_data.get("video_id") or 4
    out_dir = f"audio_scenes_v{vid_id}"
    os.makedirs(out_dir, exist_ok=True)
    scenes = script_data.get("scenes", [])
    scene_timings = []
    all_cards = []
    current_offset = 0.0

    print(f"\n1. Synthesizing {len(scenes)} scenes for Video #{vid_id} with Edge TTS ({VOICE})...")

    for sc in scenes:
        sc_id = sc["scene_id"]
        text = sc["text"]
        audio_file = os.path.join(out_dir, f"scene_{sc_id}.mp3")
        words_file = os.path.join(out_dir, f"scene_{sc_id}_words.json")

        words = []
        raw_duration = 0.0

        # Check if already generated
        if not force and os.path.exists(audio_file) and os.path.getsize(audio_file) > 1000 and os.path.exists(words_file):
            try:
                with open(words_file, "r", encoding="utf-8") as wf:
                    words = json.load(wf)
                raw_duration = get_audio_duration(audio_file)
                print(f"  ✓ Scene {sc_id} (cached): {raw_duration:.2f}s speech")
            except Exception:
                words = []

        if not words or raw_duration == 0:
            success = False
            for attempt in range(8):
                try:
                    await asyncio.sleep(2.0 + attempt * 2.5)
                    communicate = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
                    words = []
                    tmp_audio = audio_file + ".tmp"
                    with open(tmp_audio, "wb") as f:
                        async for chunk in communicate.stream():
                            if chunk["type"] == "audio":
                                f.write(chunk["data"])
                            elif chunk["type"] == "WordBoundary":
                                words.append({
                                    "text": chunk["text"],
                                    "start": chunk["offset"] / 1e7,
                                    "duration": chunk["duration"] / 1e7,
                                    "end": (chunk["offset"] + chunk["duration"]) / 1e7
                                })
                    if os.path.exists(tmp_audio) and os.path.getsize(tmp_audio) > 1000 and len(words) > 0:
                        if os.path.exists(audio_file):
                            os.remove(audio_file)
                        os.rename(tmp_audio, audio_file)
                        raw_duration = get_audio_duration(audio_file)
                        if raw_duration > 0:
                            with open(words_file, "w", encoding="utf-8") as wf:
                                json.dump(words, wf, indent=2)
                            success = True
                            print(f"  ✓ Scene {sc_id}: {raw_duration:.2f}s speech")
                            break
                    else:
                        if os.path.exists(tmp_audio):
                            os.remove(tmp_audio)
                except Exception as e:
                    if os.path.exists(audio_file + ".tmp"):
                        try:
                            os.remove(audio_file + ".tmp")
                        except Exception:
                            pass
                    print(f"  ⚠ Scene {sc_id} attempt {attempt + 1} warning: {e}. Retrying with backoff...")

            if not success:
                raise RuntimeError(f"Failed to generate audio for Scene {sc_id} after retries.")

        scene_duration = round(raw_duration + 0.25, 2)

        # Build cards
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

    vid_id = script_data.get("id") or script_data.get("video_id") or 2

    # Save captions and timings (both global and video-isolated)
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
        [130.81, 196.00, 246.94, 293.66], # Cmaj7
        [110.00, 164.81, 196.00, 246.94], # Am7
        [87.31, 130.81, 164.81, 220.00],  # Fmaj7
        [98.00, 146.83, 174.61, 246.94]   # G7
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

    # 1. Place narration
    for sc in scene_timings:
        start_sample = int(sc["start"] * SAMPLE_RATE)
        cmd = [FFMPEG, "-i", sc["file"], "-f", "s16le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"]
        pipe = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        raw, _ = pipe.communicate()
        speech_samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        end_sample = min(start_sample + len(speech_samples), total_samples)
        length = end_sample - start_sample
        master[start_sample:end_sample] += speech_samples[:length] * 0.95

    # 2. Add subtle bg music
    bg_music = synthesize_lofi_music(total_duration)
    master = master + bg_music[:len(master)]

    # Normalize to prevent any clipping
    max_amp = np.max(np.abs(master))
    if max_amp > 0.98:
        master = master * (0.95 / max_amp)

    wav_path = f"master_audio_v{vid_id}.wav"
    m4a_path = f"master_audio_video_{vid_id}.m4a"
    int_samples = (master * 32767.0).astype(np.int16)

    import wave
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(int_samples.tobytes())

    # Convert to AAC m4a and remove intermediate WAV
    subprocess.run([
        FFMPEG, "-y", "-i", wav_path,
        "-c:a", "aac", "-b:a", "192k",
        m4a_path
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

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
