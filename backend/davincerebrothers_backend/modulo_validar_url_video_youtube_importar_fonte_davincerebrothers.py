from __future__ import annotations

import re
from urllib.parse import parse_qs, urlparse

_RE_ID_VIDEO_YOUTUBE_DAVINCEREBROTHERS = re.compile(r"^[A-Za-z0-9_-]{11}$")
_HOSPEDES_YOUTUBE_DAVINCEREBROTHERS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
    "www.youtu.be",
}


class ErroUrlVideoYoutubeDavincerebrothers(ValueError):
    pass


def _id_video_youtube_valido_davincerebrothers(valor: str) -> bool:
    return bool(_RE_ID_VIDEO_YOUTUBE_DAVINCEREBROTHERS.fullmatch(valor or ""))


def validar_e_normalizar_url_video_youtube_davincerebrothers(texto: str) -> str:
    bruto = (texto or "").strip()
    if not bruto:
        raise ErroUrlVideoYoutubeDavincerebrothers("Informe o link de um vídeo do YouTube.")
    if "://" not in bruto:
        bruto = "https://" + bruto
    parsed = urlparse(bruto)
    hospede = (parsed.hostname or "").lower().removeprefix("www.")
    if hospede not in {h.removeprefix("www.") for h in _HOSPEDES_YOUTUBE_DAVINCEREBROTHERS} and (
        parsed.hostname or ""
    ).lower() not in _HOSPEDES_YOUTUBE_DAVINCEREBROTHERS:
        raise ErroUrlVideoYoutubeDavincerebrothers("Informe o link de um vídeo do YouTube.")

    caminho = parsed.path or ""
    query = parse_qs(parsed.query)
    id_video = ""

    if hospede in {"youtu.be"} or (parsed.hostname or "").lower() in {"youtu.be", "www.youtu.be"}:
        id_video = caminho.strip("/").split("/")[0] if caminho.strip("/") else ""
    elif "/shorts/" in caminho:
        id_video = caminho.split("/shorts/")[-1].split("/")[0]
    elif "/embed/" in caminho:
        id_video = caminho.split("/embed/")[-1].split("/")[0]
    elif "/live/" in caminho:
        id_video = caminho.split("/live/")[-1].split("/")[0]
    elif caminho.rstrip("/") == "/playlist" or caminho.endswith("/playlist"):
        raise ErroUrlVideoYoutubeDavincerebrothers(
            "Informe o link de um vídeo, não de uma playlist."
        )
    else:
        valores_v = query.get("v") or []
        id_video = valores_v[0] if valores_v else ""

    if not _id_video_youtube_valido_davincerebrothers(id_video):
        if "list=" in bruto and "v=" not in bruto:
            raise ErroUrlVideoYoutubeDavincerebrothers(
                "Informe o link de um vídeo, não de uma playlist."
            )
        raise ErroUrlVideoYoutubeDavincerebrothers("Informe o link de um vídeo do YouTube.")
    return f"https://www.youtube.com/watch?v={id_video}"
