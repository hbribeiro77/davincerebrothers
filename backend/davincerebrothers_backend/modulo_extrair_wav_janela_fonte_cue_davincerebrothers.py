from __future__ import annotations

from pathlib import Path

from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
    ErroFfmpegDavincerebrothers,
    extrair_audio_wav_de_video_para_caminho,
)

_MENSAGENS_FFMPEG_SEM_STREAM_DE_AUDIO_DAVINCEREBROTHERS = ("does not contain any stream",)


def stderr_indica_video_sem_audio_davincerebrothers(mensagem: str) -> bool:
    """Só reconhece as mensagens de "sem stream" do ffmpeg.

    Um falso positivo aqui converte uma falha real do ffmpeg em "vídeo sem áudio" e
    descarta o áudio da cue, então a checagem não pode ser um substring solto como `-an`.
    """
    texto = mensagem or ""
    return any(m in texto for m in _MENSAGENS_FFMPEG_SEM_STREAM_DE_AUDIO_DAVINCEREBROTHERS)


async def extrair_wav_da_janela_fonte_davincerebrothers(
    *,
    caminho_video: Path,
    inicio: float,
    fim: float,
    caminho_wav: Path,
) -> None:
    duracao = float(fim) - float(inicio)
    if duracao <= 0:
        raise ErroFfmpegDavincerebrothers("Janela de áudio inválida.")
    caminho_wav.parent.mkdir(parents=True, exist_ok=True)
    try:
        await extrair_audio_wav_de_video_para_caminho(
            caminho_video=caminho_video,
            caminho_audio_wav=caminho_wav,
            forcar_mono=False,
            inicio_segundos=max(0.0, float(inicio)),
            duracao_segundos=duracao,
        )
    except Exception:
        if caminho_wav.is_file():
            caminho_wav.unlink()
        raise
