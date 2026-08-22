from __future__ import annotations

from pathlib import Path

from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
    ErroFfmpegDavincerebrothers,
    extrair_audio_wav_de_video_para_caminho,
    extrair_trecho_wav_de_arquivo_wav_por_inicio_e_duracao_segundos_para_caminho,
)


def stderr_indica_video_sem_audio_davincerebrothers(mensagem: str) -> bool:
    texto = mensagem or ""
    return (
        "does not contain any stream" in texto
        or "-an" in texto
        or "Output file does not contain any stream" in texto
    )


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
    temporario = caminho_wav.with_name(f"{caminho_wav.name}.fonte.tmp.wav")
    try:
        await extrair_audio_wav_de_video_para_caminho(
            caminho_video=caminho_video,
            caminho_audio_wav=temporario,
            forcar_mono=False,
        )
        await extrair_trecho_wav_de_arquivo_wav_por_inicio_e_duracao_segundos_para_caminho(
            caminho_wav_entrada=temporario,
            inicio_segundos=max(0.0, float(inicio)),
            duracao_segundos=duracao,
            caminho_wav_saida=caminho_wav,
        )
    except Exception:
        if caminho_wav.is_file():
            caminho_wav.unlink()
        raise
    finally:
        if temporario.is_file():
            temporario.unlink()
