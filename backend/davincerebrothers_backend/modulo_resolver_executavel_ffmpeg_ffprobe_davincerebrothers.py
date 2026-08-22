from __future__ import annotations

import os
import shutil
from pathlib import Path


def _caminho_executavel_configurado_existe_davincerebrothers(caminho_bruto: str) -> str | None:
    bruto = (caminho_bruto or "").strip()
    if not bruto:
        return None
    caminho = Path(bruto)
    if caminho.is_file():
        return str(caminho.resolve())
    return None


def resolver_caminho_ffprobe_davincerebrothers() -> str | None:
    direto = _caminho_executavel_configurado_existe_davincerebrothers(os.environ.get("FFPROBE_PATH") or "")
    if direto:
        return direto
    return shutil.which("ffprobe")


def resolver_caminho_ffmpeg_davincerebrothers() -> str | None:
    direto = _caminho_executavel_configurado_existe_davincerebrothers(os.environ.get("FFMPEG_PATH") or "")
    if direto:
        return direto
    return shutil.which("ffmpeg")


def ffprobe_disponivel_davincerebrothers() -> bool:
    return resolver_caminho_ffprobe_davincerebrothers() is not None


def ffmpeg_disponivel_davincerebrothers() -> bool:
    return resolver_caminho_ffmpeg_davincerebrothers() is not None
