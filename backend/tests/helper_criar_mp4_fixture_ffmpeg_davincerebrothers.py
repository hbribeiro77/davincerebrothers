import json
import shutil
import subprocess
import wave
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
    destino.parent.mkdir(parents=True, exist_ok=True)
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


def duracao_do_stream_segundos_via_ffprobe_davincerebrothers(caminho: Path, seletor: str) -> float:
    """Duração real do stream (`v:0` ou `a:0`) somando os pacotes decodificados."""
    proc = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-select_streams", seletor,
            "-count_packets",
            "-show_entries", "stream=duration,nb_read_packets,time_base",
            "-of", "json",
            str(caminho),
        ],
        check=True,
        capture_output=True,
    )
    streams = json.loads(proc.stdout.decode() or "{}").get("streams") or []
    if not streams:
        raise AssertionError(f"{caminho.name} não tem stream {seletor}")
    return float(streams[0].get("duration") or 0.0)


def taxa_e_canais_do_wav_davincerebrothers(caminho: Path) -> tuple[int, int]:
    with wave.open(str(caminho), "rb") as wf:
        return int(wf.getframerate()), int(wf.getnchannels())
