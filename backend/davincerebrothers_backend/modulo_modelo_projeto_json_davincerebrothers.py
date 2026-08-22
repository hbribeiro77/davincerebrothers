from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass
class CueProjetoDavincerebrothers:
    id: str
    texto: str
    inicio_timeline_segundos: float
    fim_timeline_segundos: float
    inicio_video_segundos: float
    fim_video_segundos: float
    id_fonte_video: str
    audio: str
    voz_tts: str = ""
    texto_tts: str = ""
    sem_narracao: bool = False


@dataclass
class EncodeProjetoDavincerebrothers:
    largura: int = 1920
    altura: int = 1080
    fps: int = 30


@dataclass
class ProjetoDavincerebrothers:
    versao_schema: int
    id: str
    titulo: str
    criado_em: str
    atualizado_em: str
    encode: EncodeProjetoDavincerebrothers
    cues: list[CueProjetoDavincerebrothers] = field(default_factory=list)


def projeto_para_dict_davincerebrothers(projeto: ProjetoDavincerebrothers) -> dict:
    return asdict(projeto)


def projeto_de_dict_davincerebrothers(dados: dict) -> ProjetoDavincerebrothers:
    encode_bruto = dados.get("encode") or {}
    encode = EncodeProjetoDavincerebrothers(
        largura=int(encode_bruto.get("largura", 1920)),
        altura=int(encode_bruto.get("altura", 1080)),
        fps=int(encode_bruto.get("fps", 30)),
    )
    cues = [CueProjetoDavincerebrothers(**cue) for cue in dados.get("cues") or []]
    return ProjetoDavincerebrothers(
        versao_schema=int(dados["versao_schema"]),
        id=str(dados["id"]),
        titulo=str(dados["titulo"]),
        criado_em=str(dados["criado_em"]),
        atualizado_em=str(dados["atualizado_em"]),
        encode=encode,
        cues=cues,
    )
