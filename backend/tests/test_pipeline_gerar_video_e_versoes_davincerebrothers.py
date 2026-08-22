import json
import shutil
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_dados_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_fontes_midia_projeto_davincerebrothers import (
    caminho_wav_da_cue_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    pasta_do_projeto_davincerebrothers,
)
from helper_criar_mp4_fixture_ffmpeg_davincerebrothers import (
    criar_mp4_colorido_com_audio_seno_davincerebrothers,
    criar_mp4_sem_audio_davincerebrothers,
    duracao_do_stream_segundos_via_ffprobe_davincerebrothers,
    taxa_e_canais_do_wav_davincerebrothers,
)

precisa_ffmpeg = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")


def _pasta_projeto(projeto_id: str) -> Path:
    return obter_diretorio_dados_davincerebrothers() / "projetos" / projeto_id


def _importar_fixture_2s(cliente: TestClient, tmp_path: Path, titulo: str = "Gerar MP4") -> dict:
    criado = cliente.post("/api/projetos", json={"titulo": titulo})
    assert criado.status_code == 200
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "clip-gerar.mp4")
    importado = cliente.post(
        f"/api/projetos/{criado.json()['id']}/fontes",
        files={"arquivo": ("clip-gerar.mp4", mp4.read_bytes(), "video/mp4")},
    )
    assert importado.status_code == 200
    return importado.json()


def _esperar_geracao_ociosa_davincerebrothers(
    cliente: TestClient,
    projeto_id: str,
    *,
    timeout_segundos: float = 90.0,
) -> dict:
    deadline = time.time() + timeout_segundos
    ultimo: dict | None = None
    while time.time() < deadline:
        r = cliente.get(f"/api/projetos/{projeto_id}")
        assert r.status_code == 200
        ultimo = r.json()
        geracao = ultimo.get("geracao") or {}
        if geracao.get("status") == "falhou":
            raise AssertionError(f"geração falhou: {geracao}")
        if geracao.get("status") == "ocioso" and ultimo.get("versao_atual_id"):
            return ultimo
        time.sleep(0.25)
    raise AssertionError(f"timeout esperando geração ociosa: {ultimo}")


@precisa_ffmpeg
def test_gerar_mp4_um_para_um_cria_exportacao_e_v0001(data_dir_tmp, tmp_path) -> None:
    with TestClient(app) as cliente:
        corpo = _importar_fixture_2s(cliente, tmp_path)
        projeto_id = corpo["id"]
        r = cliente.post(f"/api/projetos/{projeto_id}/gerar-video", json=corpo)
        assert r.status_code == 200

        detalhe = _esperar_geracao_ociosa_davincerebrothers(cliente, projeto_id)
        assert detalhe["geracao"]["status"] == "ocioso"
        assert detalhe["geracao"]["erro"] is None
        assert detalhe["versao_atual_id"] == "v0001"

        pasta = _pasta_projeto(projeto_id)
        video = pasta / "exportacoes" / "video.mp4"
        assert video.is_file()
        assert video.stat().st_size > 100

        meta = pasta / "versoes" / "v0001" / "meta.json"
        video_versao = pasta / "versoes" / "v0001" / "video.mp4"
        assert meta.is_file()
        assert video_versao.is_file()
        assert video_versao.stat().st_size > 100

        baixado = cliente.get(f"/api/projetos/{projeto_id}/exportacoes/video")
        assert baixado.status_code == 200
        assert len(baixado.content) > 100

        versoes = cliente.get(f"/api/projetos/{projeto_id}/versoes")
        assert versoes.status_code == 200
        assert versoes.json()["atual_id"] == "v0001"
        assert any(item.get("id") == "v0001" for item in versoes.json()["versoes"])


@precisa_ffmpeg
def test_gerar_com_cue_original_e_cue_silencio_mantem_audio_ate_o_fim(
    data_dir_tmp, tmp_path
) -> None:
    """C1: concat `-c copy` truncava o áudio quando os segmentos tinham formatos diferentes."""
    with TestClient(app) as cliente:
        criado = cliente.post("/api/projetos", json={"titulo": "Original + silencio"}).json()
        projeto_id = criado["id"]

        com_audio = criar_mp4_colorido_com_audio_seno_davincerebrothers(
            tmp_path / "narrado.mp4", duracao=2.0
        )
        mudo = criar_mp4_sem_audio_davincerebrothers(tmp_path / "mudo.mp4", duracao=1.0)
        for caminho in (com_audio, mudo):
            r = cliente.post(
                f"/api/projetos/{projeto_id}/fontes",
                files={"arquivo": (caminho.name, caminho.read_bytes(), "video/mp4")},
            )
            assert r.status_code == 200
            corpo = r.json()

        assert [cue["audio"] for cue in corpo["cues"]] == ["original", "silencio"]
        soma_cues = sum(
            cue["fim_timeline_segundos"] - cue["inicio_timeline_segundos"] for cue in corpo["cues"]
        )
        assert soma_cues == pytest.approx(3.0, abs=0.3)

        assert cliente.post(f"/api/projetos/{projeto_id}/gerar-video", json=corpo).status_code == 200
        _esperar_geracao_ociosa_davincerebrothers(cliente, projeto_id)

        video = _pasta_projeto(projeto_id) / "exportacoes" / "video.mp4"
        assert video.is_file()
        dur_video = duracao_do_stream_segundos_via_ffprobe_davincerebrothers(video, "v:0")
        dur_audio = duracao_do_stream_segundos_via_ffprobe_davincerebrothers(video, "a:0")
        assert dur_video == pytest.approx(soma_cues, abs=0.3)
        assert abs(dur_audio - dur_video) <= 0.05, (
            f"áudio {dur_audio:.3f}s vs vídeo {dur_video:.3f}s: o concat truncou o áudio"
        )


@precisa_ffmpeg
def test_wav_de_silencio_nasce_no_mesmo_formato_do_wav_extraido_da_fonte(
    data_dir_tmp, tmp_path
) -> None:
    from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
        CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS,
        SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS,
    )
    from davincerebrothers_backend.modulo_pipeline_gerar_video_projeto_davincerebrothers import (
        gravar_wav_silencio_pcm16_no_formato_do_audio_original_segundos_davincerebrothers,
    )

    with TestClient(app) as cliente:
        corpo = _importar_fixture_2s(cliente, tmp_path, titulo="Formato do WAV")
        wav_original = caminho_wav_da_cue_davincerebrothers(
            _pasta_projeto(corpo["id"]), corpo["cues"][0]["id"]
        )
        wav_silencio = gravar_wav_silencio_pcm16_no_formato_do_audio_original_segundos_davincerebrothers(
            tmp_path / "silencio.wav", 1.0
        )
        esperado = (
            SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS,
            CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS,
        )
        assert taxa_e_canais_do_wav_davincerebrothers(wav_original) == esperado
        assert taxa_e_canais_do_wav_davincerebrothers(wav_silencio) == esperado


@precisa_ffmpeg
def test_cancelar_nao_substitui_exportacao_anterior(data_dir_tmp, tmp_path) -> None:
    from davincerebrothers_backend.modulo_estado_geracao_video_projeto_davincerebrothers import (
        gravar_estado_geracao_davincerebrothers,
    )
    from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
        projeto_de_dict_davincerebrothers,
    )
    from davincerebrothers_backend.modulo_pipeline_gerar_video_projeto_davincerebrothers import (
        gerar_video_projeto_davincerebrothers,
    )

    with TestClient(app) as cliente:
        corpo = _importar_fixture_2s(cliente, tmp_path, titulo="Cancelar generate")
        projeto_id = corpo["id"]
        pasta = pasta_do_projeto_davincerebrothers(data_dir_tmp, projeto_id)
        destino = pasta / "exportacoes" / "video.mp4"
        destino.parent.mkdir(parents=True, exist_ok=True)
        sentinela = b"SENTINELA_EXPORTACAO_ANTERIOR" + (b"\x00" * 200)
        destino.write_bytes(sentinela)
        mtime_antes = destino.stat().st_mtime_ns
        tamanho_antes = destino.stat().st_size

        gravar_estado_geracao_davincerebrothers(
            pasta,
            {"status": "gerando", "erro": None, "cancelar": True},
        )
        import asyncio

        asyncio.run(
            gerar_video_projeto_davincerebrothers(
                data_dir=data_dir_tmp,
                projeto_id=projeto_id,
                projeto=projeto_de_dict_davincerebrothers(corpo),
            )
        )

        assert destino.is_file()
        assert destino.stat().st_size == tamanho_antes
        assert destino.read_bytes() == sentinela
        assert destino.stat().st_mtime_ns == mtime_antes


def test_gerar_sem_cues_retorna_400(data_dir_tmp) -> None:
    with TestClient(app) as cliente:
        criado = cliente.post("/api/projetos", json={"titulo": "Sem cues"})
        assert criado.status_code == 200
        corpo = criado.json()
        r = cliente.post(f"/api/projetos/{corpo['id']}/gerar-video", json=corpo)
        assert r.status_code == 400
        pasta = _pasta_projeto(corpo["id"])
        assert not (pasta / "exportacoes" / "video.mp4").exists()


@precisa_ffmpeg
def test_gerar_original_sem_wav_retorna_400_antes_do_mp4(data_dir_tmp, tmp_path) -> None:
    with TestClient(app) as cliente:
        corpo = _importar_fixture_2s(cliente, tmp_path, titulo="WAV ausente")
        projeto_id = corpo["id"]
        pasta = _pasta_projeto(projeto_id)
        wav = caminho_wav_da_cue_davincerebrothers(pasta, corpo["cues"][0]["id"])
        if wav.is_file():
            wav.unlink()
        destino = pasta / "exportacoes" / "video.mp4"
        if destino.is_file():
            destino.unlink()
        r = cliente.post(f"/api/projetos/{projeto_id}/gerar-video", json=corpo)
        assert r.status_code == 400
        assert not destino.exists()


@precisa_ffmpeg
def test_tornar_atual_restaura_snapshot_sem_mudar_atual_se_copia_falhar(
    data_dir_tmp, tmp_path
) -> None:
    with TestClient(app) as cliente:
        corpo = _importar_fixture_2s(cliente, tmp_path, titulo="Tornar atual")
        projeto_id = corpo["id"]
        r = cliente.post(f"/api/projetos/{projeto_id}/gerar-video", json=corpo)
        assert r.status_code == 200
        _esperar_geracao_ociosa_davincerebrothers(cliente, projeto_id)

        pasta = _pasta_projeto(projeto_id)
        manifesto = json.loads((pasta / "versoes" / "manifesto.json").read_text(encoding="utf-8"))
        assert manifesto["versao_atual_id"] == "v0001"

        restaurar = cliente.post(f"/api/projetos/{projeto_id}/versoes/v0001/tornar-atual")
        assert restaurar.status_code == 200
        assert restaurar.json()["atual_id"] == "v0001"

        (pasta / "versoes" / "v9999").mkdir(parents=True, exist_ok=True)
        falha = cliente.post(f"/api/projetos/{projeto_id}/versoes/v9999/tornar-atual")
        assert falha.status_code == 400
        manifesto_depois = json.loads(
            (pasta / "versoes" / "manifesto.json").read_text(encoding="utf-8")
        )
        assert manifesto_depois["versao_atual_id"] == "v0001"


def _montar_projeto_com_working_set_e_snapshot_v0002(pasta: Path) -> dict[str, object]:
    exportacoes = pasta / "exportacoes"
    audio_atual = pasta / "audio"
    exportacoes.mkdir(parents=True)
    audio_atual.mkdir()
    atual = {
        "video": b"VIDEO_ATUAL_WORKING_SET" + (b"\x00" * 120),
        "projeto": '{"titulo":"working-set-atual"}\n',
        "wav": b"WAV_ATUAL_WORKING_SET",
    }
    (exportacoes / "video.mp4").write_bytes(atual["video"])
    (exportacoes / "legendas.vtt").write_text(
        "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\natual\n", encoding="utf-8"
    )
    (pasta / "projeto.json").write_text(atual["projeto"], encoding="utf-8")
    (audio_atual / "cue_atual.wav").write_bytes(atual["wav"])

    v0002 = pasta / "versoes" / "v0002"
    (v0002 / "audio").mkdir(parents=True)
    (v0002 / "video.mp4").write_bytes(b"VIDEO_V0002_SNAPSHOT" + (b"\x11" * 120))
    (v0002 / "legendas.vtt").write_text(
        "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nv0002\n", encoding="utf-8"
    )
    (v0002 / "projeto.json").write_text('{"titulo":"snapshot-v0002"}\n', encoding="utf-8")
    (v0002 / "audio" / "cue_v0002.wav").write_bytes(b"WAV_V0002")
    (v0002 / "meta.json").write_text(
        json.dumps(
            {
                "id": "v0002",
                "criado_em": "2026-08-22T00:00:00Z",
                "origem": "gerar-video",
                "duracao_segundos": 1.0,
                "tem_thumbnail": False,
            }
        ),
        encoding="utf-8",
    )
    (pasta / "versoes" / "manifesto.json").write_text(
        json.dumps(
            {
                "versao": 1,
                "versao_atual_id": "v0001",
                "versoes": [
                    {"id": "v0001", "criado_em": "2026-08-21T00:00:00Z", "origem": "gerar-video", "duracao_segundos": 1.0, "tem_thumbnail": False},
                    {"id": "v0002", "criado_em": "2026-08-22T00:00:00Z", "origem": "gerar-video", "duracao_segundos": 1.0, "tem_thumbnail": False},
                ],
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    return atual


def _afirmar_working_set_intacto_davincerebrothers(pasta: Path, atual: dict[str, object]) -> None:
    assert (pasta / "exportacoes" / "video.mp4").read_bytes() == atual["video"]
    assert (pasta / "exportacoes" / "legendas.vtt").read_text(encoding="utf-8").endswith("atual\n")
    assert (pasta / "projeto.json").read_text(encoding="utf-8") == atual["projeto"]
    assert (pasta / "audio" / "cue_atual.wav").read_bytes() == atual["wav"]
    assert not (pasta / "audio" / "cue_v0002.wav").exists()
    manifesto = json.loads((pasta / "versoes" / "manifesto.json").read_text(encoding="utf-8"))
    assert manifesto["versao_atual_id"] == "v0001"


def test_tornar_atual_falha_no_swap_do_audio_deixa_working_set_intacto(tmp_path, monkeypatch) -> None:
    """I7: o rmtree do vivo antes do rename perdia a exportação atual se o swap falhasse."""
    from davincerebrothers_backend import (
        modulo_persistencia_versoes_video_projeto_davincerebrothers as modulo_versoes,
    )
    from davincerebrothers_backend.modulo_persistencia_versoes_video_projeto_davincerebrothers import (
        ErroVersaoVideoProjetoDavincerebrothers,
        tornar_versao_video_projeto_atual_davincerebrothers,
    )

    pasta = tmp_path / "projetos" / "proj-restore-swap"
    atual = _montar_projeto_com_working_set_e_snapshot_v0002(pasta)
    renomear_real = modulo_versoes._renomear_caminho_davincerebrothers

    def renomear_falhando_ao_por_o_audio_no_lugar(origem: Path, destino: Path) -> None:
        if Path(origem).name == "audio_tmp":
            raise OSError("falha simulada ao renomear audio_tmp para audio")
        renomear_real(origem, destino)

    monkeypatch.setattr(
        modulo_versoes,
        "_renomear_caminho_davincerebrothers",
        renomear_falhando_ao_por_o_audio_no_lugar,
    )

    with pytest.raises(ErroVersaoVideoProjetoDavincerebrothers, match="não foi alterado"):
        tornar_versao_video_projeto_atual_davincerebrothers(pasta_projeto=pasta, versao_id="v0002")

    _afirmar_working_set_intacto_davincerebrothers(pasta, atual)
    assert not (pasta / "exportacoes.old").exists()
    assert not (pasta / "audio.old").exists()
    assert not (pasta / "projeto.json.old").exists()
    assert not (pasta / "exportacoes_tmp").exists()
    assert not (pasta / "audio_tmp").exists()


def test_tornar_atual_falha_no_meio_da_copia_deixa_working_set_intacto(
    tmp_path, monkeypatch
) -> None:
    from davincerebrothers_backend.modulo_persistencia_versoes_video_projeto_davincerebrothers import (
        ErroVersaoVideoProjetoDavincerebrothers,
        tornar_versao_video_projeto_atual_davincerebrothers,
    )

    pasta = tmp_path / "projetos" / "proj-restore-atomico"
    exportacoes = pasta / "exportacoes"
    audio_atual = pasta / "audio"
    exportacoes.mkdir(parents=True)
    audio_atual.mkdir()
    video_atual = b"VIDEO_ATUAL_WORKING_SET" + (b"\x00" * 120)
    projeto_atual = '{"titulo":"working-set-atual"}\n'
    wav_atual = b"WAV_ATUAL_WORKING_SET"
    (exportacoes / "video.mp4").write_bytes(video_atual)
    (exportacoes / "legendas.vtt").write_text("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\natual\n", encoding="utf-8")
    (pasta / "projeto.json").write_text(projeto_atual, encoding="utf-8")
    (audio_atual / "cue_atual.wav").write_bytes(wav_atual)

    v0002 = pasta / "versoes" / "v0002"
    (v0002 / "audio").mkdir(parents=True)
    (v0002 / "video.mp4").write_bytes(b"VIDEO_V0002_SNAPSHOT" + (b"\x11" * 120))
    (v0002 / "legendas.vtt").write_text("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nv0002\n", encoding="utf-8")
    (v0002 / "projeto.json").write_text('{"titulo":"snapshot-v0002"}\n', encoding="utf-8")
    (v0002 / "audio" / "cue_v0002.wav").write_bytes(b"WAV_V0002")
    (v0002 / "meta.json").write_text(
        json.dumps(
            {
                "id": "v0002",
                "criado_em": "2026-08-22T00:00:00Z",
                "origem": "gerar-video",
                "duracao_segundos": 1.0,
                "tem_thumbnail": False,
            }
        ),
        encoding="utf-8",
    )
    (pasta / "versoes" / "manifesto.json").write_text(
        json.dumps(
            {
                "versao": 1,
                "versao_atual_id": "v0001",
                "versoes": [
                    {"id": "v0001", "criado_em": "2026-08-21T00:00:00Z", "origem": "gerar-video", "duracao_segundos": 1.0, "tem_thumbnail": False},
                    {"id": "v0002", "criado_em": "2026-08-22T00:00:00Z", "origem": "gerar-video", "duracao_segundos": 1.0, "tem_thumbnail": False},
                ],
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    copytree_original = shutil.copytree

    def _esta_sob(caminho: Path, ancestral: Path) -> bool:
        try:
            Path(caminho).resolve().relative_to(ancestral.resolve())
            return True
        except ValueError:
            return False

    def copytree_falha_ao_copiar_audio_do_working_set(src, dst, *args, **kwargs):
        dest = Path(dst)
        copiando_audio = Path(src).name == "audio" or dest.name in {"audio", "audio_tmp"}
        destino_vivo = _esta_sob(dest, pasta) and not _esta_sob(dest, pasta / "versoes")
        if copiando_audio and destino_vivo:
            raise OSError("falha simulada ao copiar audio no meio do restore")
        return copytree_original(src, dst, *args, **kwargs)

    monkeypatch.setattr(shutil, "copytree", copytree_falha_ao_copiar_audio_do_working_set)

    with pytest.raises(ErroVersaoVideoProjetoDavincerebrothers, match="não foi alterado"):
        tornar_versao_video_projeto_atual_davincerebrothers(pasta_projeto=pasta, versao_id="v0002")

    assert (exportacoes / "video.mp4").read_bytes() == video_atual
    assert (pasta / "projeto.json").read_text(encoding="utf-8") == projeto_atual
    assert (audio_atual / "cue_atual.wav").read_bytes() == wav_atual
    assert not (audio_atual / "cue_v0002.wav").exists()
    manifesto = json.loads((pasta / "versoes" / "manifesto.json").read_text(encoding="utf-8"))
    assert manifesto["versao_atual_id"] == "v0001"
