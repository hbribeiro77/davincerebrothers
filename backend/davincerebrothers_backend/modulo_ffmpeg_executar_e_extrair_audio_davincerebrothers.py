from __future__ import annotations

import asyncio
import subprocess
from pathlib import Path

from davincerebrothers_backend.modulo_resolver_executavel_ffmpeg_ffprobe_davincerebrothers import (
    ffmpeg_disponivel_davincerebrothers,
    resolver_caminho_ffmpeg_davincerebrothers,
)


# O concat final é `-c copy`, que não troca parâmetros AAC no meio do stream: todo áudio
# do projeto (extraído da fonte ou silêncio sintetizado) precisa usar estes mesmos valores.
SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS = 48000
CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS = 2


class ErroFfmpegDavincerebrothers(RuntimeError):
    pass


def _executar_ffmpeg_subprocess_run_sync_davincerebrothers(
    args: list[str],
    *,
    cwd: Path | None = None,
) -> subprocess.CompletedProcess[bytes]:
    executavel = resolver_caminho_ffmpeg_davincerebrothers()
    if not executavel:
        raise ErroFfmpegDavincerebrothers(
            "ffmpeg não encontrado no PATH. Instale ffmpeg e reinicie o terminal."
        )
    return subprocess.run(
        [executavel, *args],
        capture_output=True,
        check=False,
        cwd=str(cwd) if cwd is not None else None,
    )


async def executar_ffmpeg_com_argumentos(
    args: list[str],
    *,
    cwd: Path | None = None,
) -> None:
    if not ffmpeg_disponivel_davincerebrothers():
        raise ErroFfmpegDavincerebrothers(
            "ffmpeg não encontrado no PATH. Instale ffmpeg e reinicie o terminal."
        )

    proc = await asyncio.to_thread(_executar_ffmpeg_subprocess_run_sync_davincerebrothers, args, cwd=cwd)
    if proc.returncode != 0:
        msg = (proc.stderr or b"").decode(errors="replace")[-4000:]
        raise ErroFfmpegDavincerebrothers(f"ffmpeg falhou (código {proc.returncode}): {msg}")


async def extrair_audio_wav_de_video_para_caminho(
    *,
    caminho_video: Path,
    caminho_audio_wav: Path,
    forcar_mono: bool = True,
    inicio_segundos: float = 0.0,
    duracao_segundos: float | None = None,
) -> None:
    """Extrai áudio para WAV. Com janela, `-ss`/`-t` evitam decodificar o arquivo inteiro."""
    caminho_audio_wav.parent.mkdir(parents=True, exist_ok=True)
    inicio = max(0.0, float(inicio_segundos))
    args: list[str] = ["-y", "-accurate_seek"]
    if inicio > 0:
        args.extend(["-ss", f"{inicio:.3f}"])
    args.extend(["-i", str(caminho_video)])
    if duracao_segundos is not None:
        if float(duracao_segundos) <= 0:
            raise ErroFfmpegDavincerebrothers("Duração da janela de áudio deve ser positiva.")
        args.extend(["-t", f"{float(duracao_segundos):.3f}"])
    args.extend(["-vn", "-acodec", "pcm_s16le"])
    if forcar_mono:
        args.extend(["-ar", "16000", "-ac", "1"])
    else:
        args.extend(
            [
                "-ar",
                str(SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS),
                "-ac",
                str(CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS),
            ]
        )
    args.append(str(caminho_audio_wav))
    await executar_ffmpeg_com_argumentos(args)
