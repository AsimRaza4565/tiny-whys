"""
generate_voice_samples.py - Audition clear girl voices easy for Pakistani & Indian viewers.
Generates calm-paced (+0% / -5%) samples in voice_samples/ using simple everyday English.

Usage:
  python generate_voice_samples.py
  python generate_voice_samples.py --download-kokoro
"""

import asyncio
import os
import sys
import urllib.request
import wave
import edge_tts

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "voice_samples")
KOKORO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kokoro_models")

SAMPLE_TEXT = (
    "Why do you feel dizzy after spinning? "
    "Because the water inside your ear keeps moving, even after your body stops!"
)

KOKORO_SPEED = 0.96

EDGE_CANDIDATES = [
    ("girl_01_NeerjaExpressive_in", "en-IN-NeerjaExpressiveNeural", "+0%", "Warm expressive Indian English girl voice (storytelling)"),
    ("girl_02_Neerja_in", "en-IN-NeerjaNeural", "+0%", "Very clear, smooth Indian English girl voice"),
    ("girl_03_Aarti_in", "en-IN-AartiNeural", "+0%", "Calm natural Indian English female narrator"),
    ("girl_04_Ananya_in", "en-IN-AnanyaNeural", "+0%", "Friendly conversational Indian English girl voice"),
    ("girl_05_Kavya_in", "en-IN-KavyaNeural", "+0%", "Bright youthful Indian English girl voice"),
    ("girl_06_Aashi_in", "en-IN-AashiNeural", "+0%", "Soft gentle Indian English girl voice"),
    ("girl_07_Jenny_slow_us", "en-US-JennyNeural", "-5%", "Slow ultra-clear neutral American female"),
    ("girl_08_Luna_sg", "en-SG-LunaNeural", "+0%", "Clear Asian-English female voice"),
]

KOKORO_CANDIDATES = [
    ("kokoro_girl_01_af_heart", "af_heart", "Grade A flagship - clear expressive female (0.96x)"),
    ("kokoro_girl_02_af_bella", "af_bella", "Grade A- - gentle warm female (0.96x)"),
    ("kokoro_girl_03_af_sarah", "af_sarah", "Grade C+ - soft calm female (0.96x)"),
]

KOKORO_URLS = {
    "kokoro-v1.0.onnx": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx",
    "voices-v1.0.bin": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin",
}


def clear_previous_samples():
    if not os.path.exists(OUT_DIR):
        return
    for name in os.listdir(OUT_DIR):
        if name.endswith((".mp3", ".wav", ".tmp")):
            try:
                os.remove(os.path.join(OUT_DIR, name))
            except Exception:
                pass


async def render_edge_samples():
    print(f"\nRendering {len(EDGE_CANDIDATES)} clear girl voice samples into voice_samples/...")
    for filename, voice_id, rate, notes in EDGE_CANDIDATES:
        out_path = os.path.join(OUT_DIR, f"{filename}.mp3")
        tmp = out_path + ".tmp"
        ok = False
        for attempt in range(2):
            try:
                await asyncio.sleep(0.8 + attempt * 1.2)
                communicate = edge_tts.Communicate(SAMPLE_TEXT, voice_id, rate=rate)
                with open(tmp, "wb") as f:
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            f.write(chunk["data"])
                if os.path.exists(tmp) and os.path.getsize(tmp) > 1000:
                    if os.path.exists(out_path):
                        os.remove(out_path)
                    os.rename(tmp, out_path)
                    print(f"  [OK] {filename}.mp3 ({voice_id}, {rate}) - {notes}")
                    ok = True
                    break
            except Exception as err:
                print(f"  [WARN] {voice_id} attempt {attempt + 1}: {err}")
            finally:
                if os.path.exists(tmp):
                    try:
                        os.remove(tmp)
                    except Exception:
                        pass
        if not ok:
            print(f"  [SKIP] {voice_id} unavailable right now")


def ensure_kokoro_models(download=False):
    os.makedirs(KOKORO_DIR, exist_ok=True)
    model_path = os.path.join(KOKORO_DIR, "kokoro-v1.0.onnx")
    voices_path = os.path.join(KOKORO_DIR, "voices-v1.0.bin")
    if os.path.exists(model_path) and os.path.exists(voices_path):
        return model_path, voices_path
    if not download:
        return None, None
    for name, url in KOKORO_URLS.items():
        dest = os.path.join(KOKORO_DIR, name)
        if not os.path.exists(dest) or os.path.getsize(dest) < 1_000_000:
            print(f"  Downloading {name} into kokoro_models/...")
            urllib.request.urlretrieve(url, dest)
    return model_path, voices_path


def render_kokoro_samples(download_models=False):
    model_path, voices_path = ensure_kokoro_models(download=download_models)
    if not model_path:
        print("\n[INFO] Kokoro models not in kokoro_models/. Re-run with --download-kokoro to include Kokoro fallback female voices.")
        return

    try:
        import numpy as np
        from kokoro_onnx import Kokoro
    except ImportError:
        print("\n[INFO] kokoro-onnx not installed locally (run: pip install kokoro-onnx numpy) to render Kokoro samples.")
        return

    print(f"\nRendering {len(KOKORO_CANDIDATES)} Kokoro-82M girl samples (speed={KOKORO_SPEED}) into voice_samples/...")
    kokoro = Kokoro(model_path, voices_path)
    for filename, voice_id, notes in KOKORO_CANDIDATES:
        out_path = os.path.join(OUT_DIR, f"{filename}.wav")
        lang = "en-gb" if voice_id.startswith("b") else "en-us"
        samples, sr = kokoro.create(SAMPLE_TEXT, voice=voice_id, speed=KOKORO_SPEED, lang=lang)
        int_pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
        with wave.open(out_path, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(int(sr))
            wf.writeframes(int_pcm.tobytes())
        print(f"  [OK] {filename}.wav ({voice_id}) - {notes}")


async def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    clear_previous_samples()
    download_kokoro = "--download-kokoro" in sys.argv
    await render_edge_samples()
    render_kokoro_samples(download_models=download_kokoro)
    print(f"\nDone! Listen to the samples inside:\n  {OUT_DIR}\n")


if __name__ == "__main__":
    asyncio.run(main())
