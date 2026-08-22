from __future__ import annotations

import os
import shutil
from pathlib import Path


def obter_diretorio_raiz_repositorio_davincerebrothers() -> Path:
    return Path(__file__).resolve().parents[2]


def obter_diretorio_dados_davincerebrothers() -> Path:
    bruto = (os.environ.get("DAVINCEREBROTHERS_DATA_DIR") or "").strip()
    if bruto:
        return Path(bruto)
    return obter_diretorio_raiz_repositorio_davincerebrothers() / "dados_locais_davincerebrothers"


def ffmpeg_esta_disponivel_davincerebrothers() -> bool:
    return shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None
