"""Preferências de encode do vídeo: resolução alvo + FPS (aplicadas no mux). Padrão 1920×1080@30."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    EncodeProjetoDavincerebrothers,
)

ResolucaoEncodeVideoDavincerebrothers = Literal[
    "original",
    "1080p",
    "720p",
    "480p",
]

RESOLUCOES_ENCODE_VIDEO_VALIDAS_DAVINCEREBROTHERS: tuple[
    ResolucaoEncodeVideoDavincerebrothers, ...
] = ("original", "1080p", "720p", "480p")

_ALTURA_MAXIMA_POR_RESOLUCAO: dict[ResolucaoEncodeVideoDavincerebrothers, int | None] = {
    "original": None,
    "1080p": 1080,
    "720p": 720,
    "480p": 480,
}

FPS_ENCODE_VIDEO_PADRAO_DAVINCEREBROTHERS = 30
RESOLUCAO_ENCODE_VIDEO_PADRAO_DAVINCEREBROTHERS: ResolucaoEncodeVideoDavincerebrothers = "1080p"


@dataclass(frozen=True, slots=True)
class PreferenciasEncodeVideoDavincerebrothers:
    resolucao: ResolucaoEncodeVideoDavincerebrothers = RESOLUCAO_ENCODE_VIDEO_PADRAO_DAVINCEREBROTHERS
    fps: int = FPS_ENCODE_VIDEO_PADRAO_DAVINCEREBROTHERS

    def chave_cache_davincerebrothers(self) -> str:
        return f"{self.resolucao}|fps={int(self.fps)}"


def preferencias_encode_video_padrao_davincerebrothers() -> PreferenciasEncodeVideoDavincerebrothers:
    return PreferenciasEncodeVideoDavincerebrothers()


def normalizar_resolucao_encode_video_davincerebrothers(
    valor: object,
) -> ResolucaoEncodeVideoDavincerebrothers:
    s = str(valor or "").strip().lower()
    if s in RESOLUCOES_ENCODE_VIDEO_VALIDAS_DAVINCEREBROTHERS:
        return s  # type: ignore[return-value]
    raise ValueError("Resolução de encode inválida. Use: original, 1080p, 720p ou 480p.")


def normalizar_fps_encode_video_davincerebrothers(valor: object) -> int:
    try:
        n = int(valor)  # type: ignore[arg-type]
    except (TypeError, ValueError) as e:
        raise ValueError("FPS de encode inválido.") from e
    if n < 1 or n > 120:
        raise ValueError("FPS de encode deve estar entre 1 e 120.")
    return n


def montar_preferencias_encode_video_davincerebrothers(
    *,
    resolucao: object = RESOLUCAO_ENCODE_VIDEO_PADRAO_DAVINCEREBROTHERS,
    fps: object = FPS_ENCODE_VIDEO_PADRAO_DAVINCEREBROTHERS,
) -> PreferenciasEncodeVideoDavincerebrothers:
    return PreferenciasEncodeVideoDavincerebrothers(
        resolucao=normalizar_resolucao_encode_video_davincerebrothers(resolucao),
        fps=normalizar_fps_encode_video_davincerebrothers(fps),
    )


def preferencias_encode_a_partir_projeto_davincerebrothers(
    encode: EncodeProjetoDavincerebrothers | None,
) -> PreferenciasEncodeVideoDavincerebrothers:
    if encode is None:
        return preferencias_encode_video_padrao_davincerebrothers()
    altura = int(encode.altura or 1080)
    if altura >= 1080:
        resolucao: ResolucaoEncodeVideoDavincerebrothers = "1080p"
    elif altura >= 720:
        resolucao = "720p"
    elif altura >= 480:
        resolucao = "480p"
    else:
        resolucao = "480p"
    return PreferenciasEncodeVideoDavincerebrothers(
        resolucao=resolucao,
        fps=normalizar_fps_encode_video_davincerebrothers(encode.fps or 30),
    )


def montar_cadeia_vf_scale_e_fps_encode_video_davincerebrothers(
    prefs: PreferenciasEncodeVideoDavincerebrothers | None = None,
) -> str:
    """
    Fragmento de filtro ffmpeg (sem colchetes): scale (+altura máx.) + fps + yuv420p.
    Não faz upscale: se ih <= alvo, só garante dimensões pares.
    """
    p = prefs or preferencias_encode_video_padrao_davincerebrothers()
    altura = _ALTURA_MAXIMA_POR_RESOLUCAO.get(p.resolucao)
    if altura is None:
        scale = "scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=fast_bilinear"
    else:
        scale = (
            f"scale=w=trunc(iw*min(1\\,{altura}/ih)/2)*2:"
            f"h=trunc(min(ih\\,{altura})/2)*2:flags=fast_bilinear"
        )
    fps = max(1, int(p.fps))
    return f"{scale},fps={fps},format=yuv420p"
