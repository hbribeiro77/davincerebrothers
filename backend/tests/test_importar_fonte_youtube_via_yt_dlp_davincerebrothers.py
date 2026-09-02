import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from helper_criar_mp4_fixture_ffmpeg_davincerebrothers import (
    criar_mp4_colorido_com_audio_seno_davincerebrothers,
)

precisa_ffmpeg = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")


def _criar_projeto(cliente: TestClient) -> dict:
    r = cliente.post("/api/projetos", json={"titulo": "YouTube"})
    assert r.status_code == 200
    return r.json()


def test_importar_fonte_youtube_url_invalida_retorna_400(data_dir_tmp) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    r = cliente.post(
        f"/api/projetos/{criado['id']}/fontes/youtube",
        json={"url": "https://vimeo.com/123"},
    )
    assert r.status_code == 400
    assert "YouTube" in r.json()["detail"]


def test_importar_fonte_youtube_sem_yt_dlp_retorna_400(data_dir_tmp, monkeypatch) -> None:
    monkeypatch.setattr(
        "davincerebrothers_backend.main.yt_dlp_esta_disponivel_davincerebrothers",
        lambda: False,
    )
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    r = cliente.post(
        f"/api/projetos/{criado['id']}/fontes/youtube",
        json={"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
    )
    assert r.status_code == 400
    assert "yt-dlp" in r.json()["detail"]


@precisa_ffmpeg
def test_importar_fonte_youtube_com_downloader_falso_cria_cue(
    data_dir_tmp, tmp_path, monkeypatch
) -> None:
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "yt.mp4")

    async def fake_baixar(url: str, pasta_trabalho: Path):
        destino = pasta_trabalho / "youtube_import.mp4"
        destino.write_bytes(mp4.read_bytes())
        return destino, "Aula de teste"

    monkeypatch.setattr(
        "davincerebrothers_backend.main.yt_dlp_esta_disponivel_davincerebrothers",
        lambda: True,
    )
    monkeypatch.setattr(
        "davincerebrothers_backend.main.baixar_video_youtube_para_arquivo_davincerebrothers",
        fake_baixar,
    )
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    r = cliente.post(
        f"/api/projetos/{criado['id']}/fontes/youtube",
        json={"url": "https://youtu.be/dQw4w9WgXcQ"},
    )
    assert r.status_code == 200, r.text
    corpo = r.json()
    assert len(corpo["fontes"]) == 1
    assert corpo["fontes"][0]["nome_original"] == "Aula de teste.mp4"
    assert len(corpo["cues"]) == 1
    assert corpo["cues"][0]["texto"] == "Aula de teste.mp4"
    assert corpo["cues"][0]["id_fonte_video"] == corpo["fontes"][0]["id"]
