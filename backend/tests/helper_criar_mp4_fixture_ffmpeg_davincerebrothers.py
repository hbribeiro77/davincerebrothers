import shutil
import subprocess
from pathlib import Path


def criar_mp4_colorido_com_audio_seno_davincerebrothers(destino: Path, *, duracao=2.0) -> Path:
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg ausente")
    destino.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-f", "lavfi", "-i", f"testsrc=duration={duracao}:size=320x240:rate=10",
            "-f", "lavfi", "-i", f"sine=frequency=440:duration={duracao}",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest",
            str(destino),
        ],
        check=True,
        capture_output=True,
    )
    return destino


def criar_mp4_sem_audio_davincerebrothers(destino: Path, *, duracao=1.0) -> Path:
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-f", "lavfi", "-i", f"testsrc=duration={duracao}:size=320x240:rate=10",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an",
            str(destino),
        ],
        check=True,
        capture_output=True,
    )
    return destino
