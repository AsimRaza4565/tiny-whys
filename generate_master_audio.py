import numpy as np
import subprocess
import json
import wave
import os

SAMPLE_RATE = 44100
TOTAL_DURATION = 58.0
TOTAL_SAMPLES = int(TOTAL_DURATION * SAMPLE_RATE)

FFMPEG = r"C:\Users\Asim\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe"

SCENE_TIMINGS = [
    {"scene_id": 1, "start": 0.0, "duration": 6.0},
    {"scene_id": 2, "start": 6.0, "duration": 7.5},
    {"scene_id": 3, "start": 13.5, "duration": 6.5},
    {"scene_id": 4, "start": 20.0, "duration": 6.5},
    {"scene_id": 5, "start": 26.5, "duration": 6.5},
    {"scene_id": 6, "start": 33.0, "duration": 8.5},
    {"scene_id": 7, "start": 41.5, "duration": 10.0},
    {"scene_id": 8, "start": 51.5, "duration": 6.5},
]

def load_audio_as_numpy(path):
    cmd = [FFMPEG, "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"]
    pipe = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    raw, _ = pipe.communicate()
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return samples

def synthesize_instrument_note(freq, duration, decay_rate=3.0, harmonics=[(1.0, 1.0), (2.0, 0.4), (3.0, 0.2), (4.0, 0.08)]):
    t = np.linspace(0, duration, int(duration * SAMPLE_RATE), endpoint=False)
    env = np.exp(-decay_rate * t)
    attack_samples = int(0.015 * SAMPLE_RATE)
    if attack_samples > 0 and len(env) > attack_samples:
        env[:attack_samples] *= np.linspace(0, 1, attack_samples)
    
    wave = np.zeros_like(t)
    for mult, amp in harmonics:
        wave += amp * np.sin(2 * np.pi * freq * mult * t)
    
    max_val = np.max(np.abs(wave))
    if max_val > 0:
        wave = wave / max_val
    return wave * env

def synthesize_bg_music():
    print("Synthesizing playful warm lo-fi background music...")
    music = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    
    # 4 bars = 12s loop (80 BPM, beat = 0.75s, bar = 3.0s)
    progression = [
        [130.81, 196.00, 246.94, 293.66, 329.63], # Cmaj9
        [110.00, 164.81, 196.00, 246.94, 261.63], # Am9
        [87.31, 130.81, 164.81, 220.00, 261.63],  # Fmaj7
        [98.00, 146.83, 174.61, 246.94, 293.66]   # G11
    ]
    
    beat_sec = 0.75
    bar_sec = 3.0
    
    total_bars = int(np.ceil(TOTAL_DURATION / bar_sec))
    for bar_idx in range(total_bars):
        chord = progression[bar_idx % len(progression)]
        bar_time = bar_idx * bar_sec
        
        # Strum chord notes slightly offset
        for note_idx, freq in enumerate(chord):
            note_time = bar_time + note_idx * 0.04
            if note_time < TOTAL_DURATION:
                note_wave = synthesize_instrument_note(freq, duration=2.8, decay_rate=1.8) * 0.12
                start_samp = int(note_time * SAMPLE_RATE)
                end_samp = min(TOTAL_SAMPLES, start_samp + len(note_wave))
                music[start_samp:end_samp] += note_wave[:end_samp - start_samp]
                
        # Warm melodic arpeggio tones on beat 1.0, 1.5, 2.0, 2.5
        arp_pattern = [
            (1.0, chord[-1] * 1.5),
            (1.5, chord[-2]),
            (2.0, chord[-1]),
            (2.5, chord[-3] * 2.0)
        ]
        for offset_beat, freq in arp_pattern:
            note_time = bar_time + offset_beat * beat_sec
            if note_time < TOTAL_DURATION:
                arp_wave = synthesize_instrument_note(freq, duration=0.8, decay_rate=3.5) * 0.08
                start_samp = int(note_time * SAMPLE_RATE)
                end_samp = min(TOTAL_SAMPLES, start_samp + len(arp_wave))
                music[start_samp:end_samp] += arp_wave[:end_samp - start_samp]
                
        # Soft percussion
        for b in range(4):
            tap_time = bar_time + b * beat_sec
            if tap_time < TOTAL_DURATION:
                start_samp = int(tap_time * SAMPLE_RATE)
                if b in (0, 2):
                    t_kick = np.linspace(0, 0.15, int(0.15 * SAMPLE_RATE))
                    kick = np.sin(2 * np.pi * 75 * np.exp(-15 * t_kick) * t_kick) * np.exp(-12 * t_kick) * 0.10
                    end_samp = min(TOTAL_SAMPLES, start_samp + len(kick))
                    music[start_samp:end_samp] += kick[:end_samp - start_samp]
                else:
                    t_brush = np.linspace(0, 0.08, int(0.08 * SAMPLE_RATE))
                    noise = (np.random.rand(len(t_brush)) - 0.5) * np.exp(-35 * t_brush) * 0.04
                    end_samp = min(TOTAL_SAMPLES, start_samp + len(noise))
                    music[start_samp:end_samp] += noise[:end_samp - start_samp]

    fade_in = int(0.8 * SAMPLE_RATE)
    music[:fade_in] *= np.linspace(0, 1, fade_in)
    fade_out = int(0.8 * SAMPLE_RATE)
    music[-fade_out:] *= np.linspace(1, 0, fade_out)
    
    max_m = np.max(np.abs(music))
    if max_m > 0:
        music = (music / max_m) * 0.10 # soft background bed
    return music

def synthesize_sfx():
    print("Synthesizing sound effects...")
    sfx = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    
    # 1. Bubble pop for Scene 3 (cells pop open) at t = 16.2s
    pop_time = 16.2
    pop_dur = 0.12
    t_pop = np.linspace(0, pop_dur, int(pop_dur * SAMPLE_RATE))
    freq_sweep = 350 + (800 - 350) * (t_pop / pop_dur)**2
    phase = 2 * np.pi * np.cumsum(freq_sweep) / SAMPLE_RATE
    pop_wave = np.sin(phase) * np.exp(-25 * t_pop) * 0.20
    s_samp = int(pop_time * SAMPLE_RATE)
    e_samp = min(TOTAL_SAMPLES, s_samp + len(pop_wave))
    sfx[s_samp:e_samp] += pop_wave[:e_samp - s_samp]
    
    # 2. Soft whoosh for Scene 4 (gas drifts up) at t = 21.0s
    whoosh_time = 21.0
    whoosh_dur = 1.6
    t_w = np.linspace(0, whoosh_dur, int(whoosh_dur * SAMPLE_RATE))
    raw_noise = np.random.uniform(-1, 1, len(t_w))
    w_env = np.exp(-((t_w - 0.8) / 0.4)**2)
    filtered_whoosh = np.convolve(raw_noise, np.ones(25)/25, mode='same') * w_env * 0.08
    s_samp = int(whoosh_time * SAMPLE_RATE)
    e_samp = min(TOTAL_SAMPLES, s_samp + len(filtered_whoosh))
    sfx[s_samp:e_samp] += filtered_whoosh[:e_samp - s_samp]
    
    # 3. Delicate sparkle chimes for Scene 7 tips
    sparkle_times = [
        (43.2, [1318.51, 1567.98]), # Tip 1: Sharp knife (E6, G6)
        (46.0, [1567.98, 1975.53]), # Tip 2: Chilled onion (G6, B6)
        (48.8, [2093.00, 2637.02]), # Tip 3: Fresh air fan (C7, E7)
    ]
    for sp_time, notes in sparkle_times:
        for idx, freq in enumerate(notes):
            t_sp = sp_time + idx * 0.08
            dur = 0.5
            t_arr = np.linspace(0, dur, int(dur * SAMPLE_RATE))
            bell = (np.sin(2 * np.pi * freq * t_arr) + 0.3 * np.sin(2 * np.pi * freq * 2.75 * t_arr)) * np.exp(-7 * t_arr) * 0.12
            s_samp = int(t_sp * SAMPLE_RATE)
            e_samp = min(TOTAL_SAMPLES, s_samp + len(bell))
            sfx[s_samp:e_samp] += bell[:e_samp - s_samp]
            
    return sfx

def build_full_audio():
    master_voice = np.zeros(TOTAL_SAMPLES, dtype=np.float32)
    
    for sc in SCENE_TIMINGS:
        sc_id = sc["scene_id"]
        sc_start = sc["start"]
        mp3_file = f"audio_scenes/scene_{sc_id}.mp3"
        print(f"Adding voice for Scene {sc_id} at {sc_start}s...")
        samples = load_audio_as_numpy(mp3_file)
        start_samp = int(sc_start * SAMPLE_RATE)
        end_samp = min(TOTAL_SAMPLES, start_samp + len(samples))
        master_voice[start_samp:end_samp] += samples[:end_samp - start_samp]
        
    bg_music = synthesize_bg_music()
    sfx = synthesize_sfx()
    
    final_mix = master_voice + bg_music + sfx
    
    peak = np.max(np.abs(final_mix))
    print(f"Master peak before normalization: {peak:.3f}")
    if peak > 0.95:
        final_mix = (final_mix / peak) * 0.95
        
    final_int16 = (final_mix * 32767.0).astype(np.int16)
    stereo_int16 = np.column_stack((final_int16, final_int16)).flatten()
    
    out_wav = "master_audio_58s.wav"
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(stereo_int16.tobytes())
        
    print(f"Master audio saved to {out_wav} (Duration: {TOTAL_DURATION}s)")
    
    out_m4a = "master_audio_58s.m4a"
    subprocess.run([FFMPEG, "-y", "-i", out_wav, "-c:a", "aac", "-b:a", "192k", out_m4a], check=True)
    print(f"Exported {out_m4a}")

if __name__ == "__main__":
    build_full_audio()
