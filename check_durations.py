import subprocess
import os

ffprobe = r"C:\Users\Asim\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffprobe.exe"

total = 0.0
for i in range(1, 9):
    path = f"audio_scenes/scene_{i}.mp3"
    cmd = [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path]
    dur = float(subprocess.check_output(cmd).decode().strip())
    total += dur
    print(f"Scene {i}: {dur:.3f}s")

print(f"Total raw voice duration: {total:.3f}s")
