import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_dados_davincerebrothers,
)
from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
    CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS,
    SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS,
)
from helper_criar_mp4_fixture_ffmpeg_davincerebrothers import (
    criar_mp4_colorido_com_audio_seno_davincerebrothers,
    criar_mp4_sem_audio_davincerebrothers,
    taxa_e_canais_do_wav_davincerebrothers,
)

precisa_ffmpeg = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")


def _pasta_projeto(projeto_id: str) -> Path:
    return obter_diretorio_dados_davincerebrothers() / "projetos" / projeto_id


def _criar_projeto(cliente: TestClient) -> dict:
    r = cliente.post("/api/projetos", json={"titulo": "Importar fonte"})
    assert r.status_code == 200
    return r.json()


def _post_fonte(cliente: TestClient, projeto_id: str, caminho: Path, nome: str | None = None):
    return cliente.post(
        f"/api/projetos/{projeto_id}/fontes",
        files={"arquivo": (nome or caminho.name, caminho.read_bytes(), "video/mp4")},
    )


@precisa_ffmpeg
def test_importar_mp4_com_audio_cria_cue_fonte_e_wav(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "clip-original.mp4")
    r = _post_fonte(cliente, criado["id"], mp4, "clip-original.mp4")
    assert r.status_code == 200
    corpo = r.json()
    assert len(corpo["cues"]) == 1
    cue = corpo["cues"][0]
    assert cue["audio"] == "original"
    assert cue["sem_narracao"] is False
    assert cue["texto"] == "clip-original.mp4"
    assert cue["inicio_video_segundos"] == pytest.approx(0.0, abs=0.05)
    duracao = float(corpo["fontes"][0]["duracao_segundos"])
    assert cue["fim_video_segundos"] == pytest.approx(duracao, abs=0.15)
    assert (cue["fim_timeline_segundos"] - cue["inicio_timeline_segundos"]) == pytest.approx(
        cue["fim_video_segundos"] - cue["inicio_video_segundos"],
        abs=0.05,
    )
    pasta = _pasta_projeto(criado["id"])
    id_fonte = corpo["fontes"][0]["id"]
    assert id_fonte.startswith("m")
    assert (pasta / "fontes" / f"{id_fonte}.mp4").is_file()
    wav = pasta / "audio" / f"cue_{cue['id']}.wav"
    assert wav.is_file()
    assert wav.stat().st_size > 0
    assert taxa_e_canais_do_wav_davincerebrothers(wav) == (
        SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS,
        CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS,
    )
    manifesto = json.loads((pasta / "fontes" / "manifesto.json").read_text(encoding="utf-8"))
    assert manifesto["versao"] == 1
    assert len(manifesto["itens"]) == 1
    assert manifesto["itens"][0]["id"] == id_fonte
    assert manifesto["itens"][0]["nome_original"] == "clip-original.mp4"
    obtido = cliente.get(f"/api/projetos/{criado['id']}")
    assert obtido.status_code == 200
    corpo_get = obtido.json()
    assert len(corpo_get["fontes"]) == 1
    assert corpo_get["fontes"][0]["id"] == id_fonte
    assert corpo_get["ffmpeg_disponivel"] is True


@precisa_ffmpeg
def test_importar_mp4_sem_audio_marca_silencio_e_nao_grava_wav(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    mp4 = criar_mp4_sem_audio_davincerebrothers(tmp_path / "mudo.mp4")
    r = _post_fonte(cliente, criado["id"], mp4, "mudo.mp4")
    assert r.status_code == 200
    corpo = r.json()
    assert len(corpo["cues"]) == 1
    cue = corpo["cues"][0]
    assert cue["audio"] == "silencio"
    assert cue["sem_narracao"] is True
    pasta = _pasta_projeto(criado["id"])
    assert not (pasta / "audio" / f"cue_{cue['id']}.wav").exists()


def test_importar_extensao_txt_retorna_400_sem_arquivo_orfao(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    txt = tmp_path / "notas.txt"
    txt.write_text("nao e video", encoding="utf-8")
    r = cliente.post(
        f"/api/projetos/{criado['id']}/fontes",
        files={"arquivo": ("notas.txt", txt.read_bytes(), "text/plain")},
    )
    assert r.status_code == 400
    pasta_fontes = _pasta_projeto(criado["id"]) / "fontes"
    orfaos = [p for p in pasta_fontes.iterdir() if p.is_file()]
    assert orfaos == []


@precisa_ffmpeg
def test_obter_arquivo_fonte_retorna_video(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "serve.mp4")
    importado = _post_fonte(cliente, criado["id"], mp4, "serve.mp4")
    assert importado.status_code == 200
    id_fonte = importado.json()["fontes"][0]["id"]
    r = cliente.get(f"/api/projetos/{criado['id']}/fontes/{id_fonte}")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("video/")


@precisa_ffmpeg
def test_importar_fonte_sem_criar_cue_so_entra_na_biblioteca(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    primeiro = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "primeiro.mp4")
    assert _post_fonte(cliente, criado["id"], primeiro, "primeiro.mp4").status_code == 200
    extra = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "extra.mp4")
    r = cliente.post(
        f"/api/projetos/{criado['id']}/fontes?criar_cue=false",
        files={"arquivo": ("extra.mp4", extra.read_bytes(), "video/mp4")},
    )
    assert r.status_code == 200
    corpo = r.json()
    assert len(corpo["cues"]) == 1
    assert len(corpo["fontes"]) == 2
    nomes = {item["nome_original"] for item in corpo["fontes"]}
    assert nomes == {"primeiro.mp4", "extra.mp4"}


@precisa_ffmpeg
def test_apagar_fonte_nao_usada_remove_da_biblioteca(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    extra = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "extra.mp4")
    importado = cliente.post(
        f"/api/projetos/{criado['id']}/fontes?criar_cue=false",
        files={"arquivo": ("extra.mp4", extra.read_bytes(), "video/mp4")},
    )
    assert importado.status_code == 200
    id_fonte = importado.json()["fontes"][0]["id"]
    r = cliente.delete(f"/api/projetos/{criado['id']}/fontes/{id_fonte}")
    assert r.status_code == 200
    assert r.json()["fontes"] == []
    pasta = _pasta_projeto(criado["id"]) / "fontes"
    assert not (pasta / f"{id_fonte}.mp4").exists()


@precisa_ffmpeg
def test_apagar_fonte_usada_por_cue_retorna_409(data_dir_tmp, tmp_path) -> None:
    cliente = TestClient(app)
    criado = _criar_projeto(cliente)
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "usado.mp4")
    importado = _post_fonte(cliente, criado["id"], mp4, "usado.mp4")
    assert importado.status_code == 200
    id_fonte = importado.json()["fontes"][0]["id"]
    r = cliente.delete(f"/api/projetos/{criado['id']}/fontes/{id_fonte}")
    assert r.status_code == 409
    assert "usada" in r.json()["detail"].lower()
    assert len(cliente.get(f"/api/projetos/{criado['id']}").json()["fontes"]) == 1
