from __future__ import annotations

import os
from pathlib import Path


def obter_diretorio_raiz_repositorio_davincerebrothers() -> Path:
    return Path(__file__).resolve().parents[2]


def obter_diretorio_frontend_dist_davincerebrothers() -> Path:
    bruto = (os.environ.get("DAVINCEREBROTHERS_FRONTEND_DIST") or "").strip()
    if bruto:
        return Path(bruto)
    return obter_diretorio_raiz_repositorio_davincerebrothers() / "frontend" / "dist"


def obter_diretorio_dados_davincerebrothers() -> Path:
    bruto = (os.environ.get("DAVINCEREBROTHERS_DATA_DIR") or "").strip()
    if bruto:
        return Path(bruto)
    return obter_diretorio_raiz_repositorio_davincerebrothers() / "dados_locais_davincerebrothers"


def ffmpeg_esta_disponivel_davincerebrothers() -> bool:
    from davincerebrothers_backend.modulo_resolver_executavel_ffmpeg_ffprobe_davincerebrothers import (
        resolver_caminho_ffmpeg_davincerebrothers,
        resolver_caminho_ffprobe_davincerebrothers,
    )

    return (
        resolver_caminho_ffmpeg_davincerebrothers() is not None
        and resolver_caminho_ffprobe_davincerebrothers() is not None
    )
