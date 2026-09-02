from pathlib import Path
from types import SimpleNamespace

import pytest

from davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers import (
    ErroDownloadYoutubeDavincerebrothers,
    baixar_video_youtube_para_arquivo_davincerebrothers,
    montar_argumentos_youtube_yt_dlp_davincerebrothers,
    montar_nome_original_fonte_youtube_davincerebrothers,
    resolver_js_runtime_yt_dlp_davincerebrothers,
    yt_dlp_esta_disponivel_davincerebrothers,
)


def test_montar_nome_original_usa_titulo_e_extensao() -> None:
    assert (
        montar_nome_original_fonte_youtube_davincerebrothers("Meu vídeo / aula", ".mp4")
        == "Meu vídeo aula.mp4"
    )


def test_resolver_js_runtime_usa_node_quando_nao_ha_deno(monkeypatch, tmp_path) -> None:
    node = tmp_path / "node.exe"
    node.write_bytes(b"node")

    def fake_which(nome: str):
        if nome in ("node", "node.exe"):
            return str(node)
        return None

    monkeypatch.delenv("YT_DLP_JS_RUNTIME", raising=False)
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.shutil.which",
        fake_which,
    )
    assert resolver_js_runtime_yt_dlp_davincerebrothers() == f"node:{node}"


def test_montar_argumentos_youtube_inclui_js_runtime(monkeypatch) -> None:
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_js_runtime_yt_dlp_davincerebrothers",
        lambda: r"node:C:\Program Files\nodejs\node.EXE",
    )
    args = montar_argumentos_youtube_yt_dlp_davincerebrothers()
    assert "--js-runtimes" in args
    assert r"node:C:\Program Files\nodejs\node.EXE" in args
    assert "--no-playlist" in args
    assert "player_client" not in " ".join(args)


def test_yt_dlp_indisponivel_quando_comando_nao_resolve(monkeypatch) -> None:
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_comando_yt_dlp_davincerebrothers",
        lambda: None,
    )
    assert yt_dlp_esta_disponivel_davincerebrothers() is False


@pytest.mark.asyncio
async def test_baixar_grava_arquivo_e_devolve_titulo(tmp_path, monkeypatch) -> None:
    destino = tmp_path / "youtube_import.mp4"
    args_chamadas: list[list[str]] = []

    def fake_executar(args, *, cwd=None, timeout=0):
        args_chamadas.append(list(args))
        destino.write_bytes(b"fake-mp4")
        if "--print" in args:
            return SimpleNamespace(returncode=0, stdout="Titulo do Video\n", stderr="")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_comando_yt_dlp_davincerebrothers",
        lambda: ["yt-dlp"],
    )
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.executar_yt_dlp_sync_davincerebrothers",
        fake_executar,
    )
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_js_runtime_yt_dlp_davincerebrothers",
        lambda: r"node:C:\Program Files\nodejs\node.EXE",
    )

    caminho, titulo = await baixar_video_youtube_para_arquivo_davincerebrothers(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        tmp_path,
    )
    assert caminho == destino
    assert caminho.is_file()
    assert titulo == "Titulo do Video"
    assert args_chamadas
    for args in args_chamadas:
        assert "--js-runtimes" in args
        assert r"node:C:\Program Files\nodejs\node.EXE" in args
        assert "--no-playlist" in args


@pytest.mark.asyncio
async def test_baixar_sem_yt_dlp_levanta_erro(monkeypatch, tmp_path) -> None:
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_comando_yt_dlp_davincerebrothers",
        lambda: None,
    )
    with pytest.raises(ErroDownloadYoutubeDavincerebrothers, match="yt-dlp"):
        await baixar_video_youtube_para_arquivo_davincerebrothers(
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            tmp_path,
        )


@pytest.mark.asyncio
async def test_baixar_sem_runtime_js_levanta_erro_claro(monkeypatch, tmp_path) -> None:
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_comando_yt_dlp_davincerebrothers",
        lambda: ["yt-dlp"],
    )
    monkeypatch.setattr(
        "davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers.resolver_js_runtime_yt_dlp_davincerebrothers",
        lambda: None,
    )
    with pytest.raises(ErroDownloadYoutubeDavincerebrothers, match="Node.js 22"):
        await baixar_video_youtube_para_arquivo_davincerebrothers(
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            tmp_path,
        )
