"""Modelos Pydantic dos corpos de PATCH/gerar-video: entrada inválida vira 422, não 500."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
    EncodeProjetoDavincerebrothers,
)

# `tts` é aceito pelo schema só para o handler poder responder 400 explicando que
# TTS não está no MVP, em vez de um 422 genérico de valor não permitido.
AudioDaCueDavincerebrothers = Literal["original", "silencio", "tts"]


class CorpoCueProjetoDavincerebrothers(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    texto: str = ""
    inicio_timeline_segundos: float
    fim_timeline_segundos: float
    inicio_video_segundos: float
    fim_video_segundos: float
    id_fonte_video: str
    audio: AudioDaCueDavincerebrothers
    voz_tts: str = ""
    texto_tts: str = ""
    sem_narracao: bool = False

    def para_cue_projeto_davincerebrothers(self) -> CueProjetoDavincerebrothers:
        return CueProjetoDavincerebrothers(
            id=self.id,
            texto=self.texto,
            inicio_timeline_segundos=self.inicio_timeline_segundos,
            fim_timeline_segundos=self.fim_timeline_segundos,
            inicio_video_segundos=self.inicio_video_segundos,
            fim_video_segundos=self.fim_video_segundos,
            id_fonte_video=self.id_fonte_video,
            audio=self.audio,
            voz_tts=self.voz_tts,
            texto_tts=self.texto_tts,
            sem_narracao=self.sem_narracao,
        )


class CorpoEncodeProjetoDavincerebrothers(BaseModel):
    largura: int | None = None
    altura: int | None = None
    fps: int | None = None

    def mesclar_com_encode_atual_davincerebrothers(
        self, atual: EncodeProjetoDavincerebrothers
    ) -> EncodeProjetoDavincerebrothers:
        return EncodeProjetoDavincerebrothers(
            largura=self.largura if self.largura is not None else atual.largura,
            altura=self.altura if self.altura is not None else atual.altura,
            fps=self.fps if self.fps is not None else atual.fps,
        )


class CorpoSalvarOuGerarProjetoDavincerebrothers(BaseModel):
    """Aceita o projeto inteiro que o editor devolve; campos derivados são ignorados."""

    titulo: str | None = None
    encode: CorpoEncodeProjetoDavincerebrothers | None = None
    cues: list[CorpoCueProjetoDavincerebrothers] | None = None

    def titulo_foi_enviado_davincerebrothers(self) -> bool:
        return "titulo" in self.model_fields_set

    def cues_foram_enviadas_davincerebrothers(self) -> bool:
        return "cues" in self.model_fields_set and self.cues is not None

    def cues_do_projeto_davincerebrothers(self) -> list[CueProjetoDavincerebrothers]:
        return [cue.para_cue_projeto_davincerebrothers() for cue in (self.cues or [])]
