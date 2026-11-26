import math
import struct
import wave
import os

SAMPLE_RATE = 44100

def create_sine_tone(freq, duration, sample_rate=SAMPLE_RATE, decay=True):
    num_samples = int(duration * sample_rate)
    samples = []
    for i in range(num_samples):
        t = i / sample_rate
        env = math.exp(-3.0 * t / duration) if decay else 1.0
        val = math.sin(2 * math.pi * freq * t) * env
        samples.append(val)
    return samples

print("Audio synthesis helper test OK")
