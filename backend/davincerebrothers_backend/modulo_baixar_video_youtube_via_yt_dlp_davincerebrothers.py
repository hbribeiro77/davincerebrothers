from __future__ import annotations

import asyncio
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

_RE_CHARS_INVALIDOS_NOME_YOUTUBE_DAVINCEREBROTHERS = re.compile(r'[\\/:*?"<>|\x00-\x1f]+')
_EXTENSOES_VIDEO_YOUTUBE_DAVINCEREBROTHERS = {".mp4", ".webm", ".mkv", ".mov"}
TIMEOUT_DOWNLOAD_YOUTUBE_SEGUNDOS_DAVINCEREBROTHERS = 20 * 60
TETO_DOWNLOAD_YOUTUBE_BYTES_DAVINCEREBROTHERS = 2 * 1024**3


class ErroDownloadYoutubeDavincerebrothers(RuntimeError):
    pass


def resolver_comando_yt_dlp_davincerebrothers() -> list[str] | None:
    configurado = (os.environ.get("YT_DLP_PATH") or "").strip()
    if configurado:
        caminho = Path(configurado)
        if caminho.is_file():
            return [str(caminho.resolve())]
    try:
        import yt_dlp  # noqa: F401

        return [sys.executable, "-m", "yt_dlp"]
    except ImportError:
        pass
    no_path = shutil.which("yt-dlp")
    if no_path:
        return [no_path]
    return None


def yt_dlp_esta_disponivel_davincerebrothers() -> bool:
    return resolver_comando_yt_dlp_davincerebrothers() is not None


def resolver_js_runtime_yt_dlp_davincerebrothers() -> str | None:
    configurado = (os.environ.get("YT_DLP_JS_RUNTIME") or "").strip()
    if configurado:
        return configurado
    deno = shutil.which("deno")
    if deno:
        return f"deno:{deno}"
    node = shutil.which("node") or shutil.which("node.exe")
    if node:
        return f"node:{node}"
    return None


def montar_argumentos_youtube_yt_dlp_davincerebrothers() -> list[str]:
    args = ["--no-playlist"]
    runtime = resolver_js_runtime_yt_dlp_davincerebrothers()
    if runtime:
        args.extend(["--js-runtimes", runtime])
    return args


MENSAGEM_SEM_RUNTIME_JS_YOUTUBE_DAVINCEREBROTHERS = (
    "O YouTube exige um runtime JavaScript (Node.js 22+ ou Deno) para baixar vídeos. "
    "Instale o Node.js LTS, garanta que o comando node esteja no PATH e reinicie a aplicação. "
    "Detalhes: https://github.com/yt-dlp/yt-dlp/wiki/EJS"
)


def montar_nome_original_fonte_youtube_davincerebrothers(titulo: str, extensao: str) -> str:
    limpo = _RE_CHARS_INVALIDOS_NOME_YOUTUBE_DAVINCEREBROTHERS.sub(" ", (titulo or "").strip())
    limpo = re.sub(r"\s+", " ", limpo).strip(" .")
    if not limpo:
        limpo = "youtube"
    if len(limpo) > 160:
        limpo = limpo[:160].rstrip()
    ext = extensao if extensao.startswith(".") else f".{extensao}"
    if ext.lower() not in _EXTENSOES_VIDEO_YOUTUBE_DAVINCEREBROTHERS:
        ext = ".mp4"
    return f"{limpo}{ext}"


def executar_yt_dlp_sync_davincerebrothers(
    args: list[str],
    *,
    cwd: Path | None = None,
    timeout: int = TIMEOUT_DOWNLOAD_YOUTUBE_SEGUNDOS_DAVINCEREBROTHERS,
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        args,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(cwd) if cwd is not None else None,
        timeout=timeout,
        check=False,
    )


def _mensagem_erro_yt_dlp_davincerebrothers(proc: subprocess.CompletedProcess[str]) -> str:
    trecho = ((proc.stderr or "") + "\n" + (proc.stdout or "")).strip()[-1500:]
    combinado = trecho.lower()
    if "no supported javascript runtime" in combinado or "js runtime" in combinado:
        return (
            "Não foi possível baixar este vídeo do YouTube: falta um runtime JavaScript. "
            "Instale o Node.js 22+ (ou Deno), garanta que o comando node esteja no PATH "
            "e reinicie a aplicação. "
            "Detalhes: https://github.com/yt-dlp/yt-dlp/wiki/EJS"
        )
    if "the page needs to be reloaded" in combinado:
        return (
            "O YouTube recusou a extração neste momento. "
            "Atualize o yt-dlp (`python -m pip install -U yt-dlp`) e tente de novo. "
            + (trecho if trecho else "")
        )
    if "403" in combinado and "forbidden" in combinado:
        return (
            "O YouTube recusou o download (HTTP 403). "
            "Atualize o yt-dlp (`python -m pip install -U yt-dlp`) e confira se o Node.js 22+ "
            "está no PATH. "
            + (trecho if trecho else "")
        )
    if trecho:
        return f"Não foi possível baixar este vídeo do YouTube. {trecho}"
    return "Não foi possível baixar este vídeo do YouTube."


def _encontrar_arquivo_baixado_youtube_davincerebrothers(pasta: Path) -> Path | None:
    candidatos: list[Path] = []
    for caminho in pasta.glob("youtube_import.*"):
        if not caminho.is_file():
            continue
        if caminho.suffix.lower() in {".part", ".ytdl", ".json"}:
            continue
        if caminho.suffix.lower() in _EXTENSOES_VIDEO_YOUTUBE_DAVINCEREBROTHERS:
            candidatos.append(caminho)
    if not candidatos:
        return None
    mp4s = [c for c in candidatos if c.suffix.lower() == ".mp4"]
    return mp4s[0] if mp4s else candidatos[0]


async def baixar_video_youtube_para_arquivo_davincerebrothers(
    url_normalizada: str,
    pasta_trabalho: Path,
) -> tuple[Path, str]:
    comando = resolver_comando_yt_dlp_davincerebrothers()
    if not comando:
        raise ErroDownloadYoutubeDavincerebrothers(
            "yt-dlp não encontrado. Instale com: python -m pip install yt-dlp"
        )
    if not resolver_js_runtime_yt_dlp_davincerebrothers():
        raise ErroDownloadYoutubeDavincerebrothers(
            MENSAGEM_SEM_RUNTIME_JS_YOUTUBE_DAVINCEREBROTHERS
        )
    args_youtube = montar_argumentos_youtube_yt_dlp_davincerebrothers()
    pasta_trabalho.mkdir(parents=True, exist_ok=True)
    try:
        meta = await asyncio.to_thread(
            executar_yt_dlp_sync_davincerebrothers,
            [
                *comando,
                *args_youtube,
                "--skip-download",
                "--print",
                "%(title)s",
                url_normalizada,
            ],
            cwd=pasta_trabalho,
            timeout=60,
        )
    except subprocess.TimeoutExpired as exc:
        raise ErroDownloadYoutubeDavincerebrothers(
            "Tempo esgotado ao consultar o YouTube."
        ) from exc
    if meta.returncode != 0:
        raise ErroDownloadYoutubeDavincerebrothers(_mensagem_erro_yt_dlp_davincerebrothers(meta))
    linhas = [linha.strip() for linha in (meta.stdout or "").splitlines() if linha.strip()]
    titulo = linhas[-1] if linhas else "youtube"
    modelo = str(pasta_trabalho / "youtube_import.%(ext)s")
    try:
        baixado = await asyncio.to_thread(
            executar_yt_dlp_sync_davincerebrothers,
            [
                *comando,
                *args_youtube,
                "--no-progress",
                "-f",
                "bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b[ext=mp4]/b",
                "--merge-output-format",
                "mp4",
                "--max-filesize",
                "2G",
                "-o",
                modelo,
                url_normalizada,
            ],
            cwd=pasta_trabalho,
            timeout=TIMEOUT_DOWNLOAD_YOUTUBE_SEGUNDOS_DAVINCEREBROTHERS,
        )
    except subprocess.TimeoutExpired as exc:
        raise ErroDownloadYoutubeDavincerebrothers(
            "Tempo esgotado ao baixar o vídeo do YouTube."
        ) from exc
    if baixado.returncode != 0:
        raise ErroDownloadYoutubeDavincerebrothers(_mensagem_erro_yt_dlp_davincerebrothers(baixado))
    caminho = _encontrar_arquivo_baixado_youtube_davincerebrothers(pasta_trabalho)
    if caminho is None or not caminho.is_file():
        raise ErroDownloadYoutubeDavincerebrothers(
            "O download terminou, mas o arquivo de vídeo não foi encontrado."
        )
    if caminho.stat().st_size > TETO_DOWNLOAD_YOUTUBE_BYTES_DAVINCEREBROTHERS:
        caminho.unlink(missing_ok=True)
        raise ErroDownloadYoutubeDavincerebrothers("Arquivo excede o limite de 2 GiB.")
    return caminho, titulo
