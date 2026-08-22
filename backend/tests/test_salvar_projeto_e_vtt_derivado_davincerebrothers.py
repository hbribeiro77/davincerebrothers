import asyncio
import json
import shutil
import uuid
import wave

import pytest
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_dados_davincerebrothers,
)
from helper_criar_mp4_fixture_ffmpeg_davincerebrothers import (
    criar_mp4_colorido_com_audio_seno_davincerebrothers,
    criar_mp4_sem_audio_davincerebrothers,
)
from davincerebrothers_backend.modulo_gerar_vtt_derivado_cues_projeto_davincerebrothers import (
    gerar_conteudo_webvtt_das_cues_davincerebrothers,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
    projeto_para_dict_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_fontes_midia_projeto_davincerebrothers import (
    caminho_wav_da_cue_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    criar_projeto_vazio_davincerebrothers,
    gravar_projeto_json_davincerebrothers,
    pasta_do_projeto_davincerebrothers,
)


def _montar_projeto_com_uma_cue(data_dir, *, texto: str = "texto antigo", audio: str = "original"):
    projeto = criar_projeto_vazio_davincerebrothers(data_dir=data_dir, titulo="Salvar VTT")
    projeto.cues.append(
        CueProjetoDavincerebrothers(
            id="11111111-2222-3333-4444-555555555555",
            texto=texto,
            inicio_timeline_segundos=0.0,
            fim_timeline_segundos=5.0,
            inicio_video_segundos=0.0,
            fim_video_segundos=5.0,
            id_fonte_video="m0123456789ab",
            audio=audio,
            voz_tts="",
            texto_tts="",
            sem_narracao=False,
        )
    )
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    gravar_projeto_json_davincerebrothers(pasta, projeto)
    return projeto, pasta


def test_gerar_conteudo_webvtt_inclui_cabecalho_e_timestamp_completo() -> None:
    cue = CueProjetoDavincerebrothers(
        id="cue-vtt",
        texto="Olá mundo",
        inicio_timeline_segundos=65.5,
        fim_timeline_segundos=70.0,
        inicio_video_segundos=0.0,
        fim_video_segundos=4.5,
        id_fonte_video="m0123456789ab",
        audio="original",
    )
    vazio = CueProjetoDavincerebrothers(
        id="cue-vazia",
        texto="   ",
        inicio_timeline_segundos=70.0,
        fim_timeline_segundos=71.0,
        inicio_video_segundos=0.0,
        fim_video_segundos=1.0,
        id_fonte_video="m0123456789ab",
        audio="original",
    )
    vtt = gerar_conteudo_webvtt_das_cues_davincerebrothers([cue, vazio])
    assert vtt.startswith("WEBVTT")
    assert "00:01:05.500 --> 00:01:10.000" in vtt
    assert "Olá mundo" in vtt
    assert vtt.count("-->") == 1


def test_patch_muda_texto_e_grava_vtt_derivado_com_webvtt(data_dir_tmp) -> None:
    projeto, pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    corpo = projeto_para_dict_davincerebrothers(projeto)
    corpo["cues"][0]["texto"] = "texto novo da legenda"

    cliente = TestClient(app)
    r = cliente.patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 200
    assert r.json()["cues"][0]["texto"] == "texto novo da legenda"
    caminho_vtt = pasta / "exportacoes" / "legendas.vtt"
    assert caminho_vtt.is_file()
    conteudo = caminho_vtt.read_text(encoding="utf-8")
    assert "WEBVTT" in conteudo
    assert "texto novo da legenda" in conteudo

    baixado = cliente.get(f"/api/projetos/{projeto.id}/exportacoes/legendas")
    assert baixado.status_code == 200
    assert "WEBVTT" in baixado.text
    assert "texto novo da legenda" in baixado.text


def test_patch_audio_silencio_forca_sem_narracao_true_e_apaga_wav(data_dir_tmp) -> None:
    projeto, pasta = _montar_projeto_com_uma_cue(data_dir_tmp, audio="original")
    wav = caminho_wav_da_cue_davincerebrothers(pasta, projeto.cues[0].id)
    wav.write_bytes(b"RIFF")
    corpo = projeto_para_dict_davincerebrothers(projeto)
    corpo["cues"][0]["audio"] = "silencio"
    corpo["cues"][0]["sem_narracao"] = False

    cliente = TestClient(app)
    r = cliente.patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 200
    cue = r.json()["cues"][0]
    assert cue["audio"] == "silencio"
    assert cue["sem_narracao"] is True
    assert not wav.exists()


def test_patch_audio_tts_retorna_400(data_dir_tmp) -> None:
    projeto, _pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    corpo = projeto_para_dict_davincerebrothers(projeto)
    corpo["cues"][0]["audio"] = "tts"

    cliente = TestClient(app)
    r = cliente.patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 400
    assert r.json() == {"detail": "TTS ainda não está no MVP."}


def test_patch_apaga_wav_orfao_de_cue_removida(data_dir_tmp) -> None:
    projeto, pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    wav_vivo = caminho_wav_da_cue_davincerebrothers(pasta, projeto.cues[0].id)
    wav_orfao = caminho_wav_da_cue_davincerebrothers(pasta, "deadbeef-dead-beef-dead-beefdeadbeef")
    wav_vivo.write_bytes(b"vivo")
    wav_orfao.write_bytes(b"orfao")
    corpo = projeto_para_dict_davincerebrothers(projeto)

    cliente = TestClient(app)
    r = cliente.patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 200
    assert wav_vivo.is_file()
    assert not wav_orfao.exists()


def test_patch_titulo_vazio_retorna_400(data_dir_tmp) -> None:
    projeto, _pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    corpo = projeto_para_dict_davincerebrothers(projeto)
    corpo["titulo"] = "   "

    r = TestClient(app).patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 400
    assert r.json() == {"detail": "Título obrigatório."}


def test_patch_com_audio_desconhecido_retorna_422(data_dir_tmp) -> None:
    projeto, _pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    corpo = projeto_para_dict_davincerebrothers(projeto)
    corpo["cues"][0]["audio"] = "ruido-branco"

    r = TestClient(app).patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 422


def test_patch_com_cue_sem_campo_obrigatorio_retorna_422(data_dir_tmp) -> None:
    projeto, _pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    corpo = projeto_para_dict_davincerebrothers(projeto)
    del corpo["cues"][0]["fim_timeline_segundos"]

    r = TestClient(app).patch(f"/api/projetos/{projeto.id}", json=corpo)

    assert r.status_code == 422


def test_gerar_video_com_cue_invalida_retorna_422(data_dir_tmp) -> None:
    projeto, _pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    corpo = projeto_para_dict_davincerebrothers(projeto)
    corpo["cues"][0]["inicio_timeline_segundos"] = "nao-e-numero"

    r = TestClient(app).post(f"/api/projetos/{projeto.id}/gerar-video", json=corpo)

    assert r.status_code == 422


def test_patch_preserva_wav_temporario_de_extracao_em_andamento(data_dir_tmp) -> None:
    """O glob de órfãos `cue_*.wav` casava com o temporário de outra requisição."""
    projeto, pasta = _montar_projeto_com_uma_cue(data_dir_tmp)
    wav_vivo = caminho_wav_da_cue_davincerebrothers(pasta, projeto.cues[0].id)
    wav_vivo.write_bytes(b"vivo")
    temporario = pasta / "audio" / f"cue_{uuid.uuid4()}.reextrair.tmp.wav"
    temporario.write_bytes(b"extracao em voo de outra requisicao")

    r = TestClient(app).patch(
        f"/api/projetos/{projeto.id}",
        json=projeto_para_dict_davincerebrothers(projeto),
    )

    assert r.status_code == 200
    assert temporario.is_file()
    assert wav_vivo.is_file()


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")
def test_patch_de_cue_original_em_fonte_sem_audio_persiste_silencio(data_dir_tmp, tmp_path) -> None:
    """«Adicionar cue» sempre cria `audio: original`; numa fonte muda isso travava o save."""
    cliente = TestClient(app)
    criado = cliente.post("/api/projetos", json={"titulo": "Fonte muda"}).json()
    mudo = criar_mp4_sem_audio_davincerebrothers(tmp_path / "mudo.mp4", duracao=1.0)
    importado = cliente.post(
        f"/api/projetos/{criado['id']}/fontes",
        files={"arquivo": ("mudo.mp4", mudo.read_bytes(), "video/mp4")},
    )
    assert importado.status_code == 200
    corpo = importado.json()
    assert corpo["cues"][0]["audio"] == "silencio"

    cue_nova = dict(corpo["cues"][0])
    cue_nova["id"] = str(uuid.uuid4())
    cue_nova["audio"] = "original"
    cue_nova["sem_narracao"] = False
    corpo["cues"] = [corpo["cues"][0], cue_nova]

    r = cliente.patch(f"/api/projetos/{criado['id']}", json=corpo)

    assert r.status_code == 200
    cues = r.json()["cues"]
    assert [cue["audio"] for cue in cues] == ["silencio", "silencio"]
    assert all(cue["sem_narracao"] for cue in cues)
    pasta = obter_diretorio_dados_davincerebrothers() / "projetos" / criado["id"]
    gravado = json.loads((pasta / "projeto.json").read_text(encoding="utf-8"))
    assert [cue["audio"] for cue in gravado["cues"]] == ["silencio", "silencio"]


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")
def test_patch_que_falha_na_reextracao_preserva_wav_e_projeto_json_anteriores(
    data_dir_tmp, tmp_path, monkeypatch
) -> None:
    """Antes o WAV da cue era apagado antes da re-extração, deixando o projeto travado."""
    from davincerebrothers_backend import (
        modulo_pipeline_gerar_video_projeto_davincerebrothers as modulo_pipeline,
    )
    from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
        ErroFfmpegDavincerebrothers,
    )

    cliente = TestClient(app)
    criado = cliente.post("/api/projetos", json={"titulo": "Falha na reextração"}).json()
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "clip.mp4")
    corpo = cliente.post(
        f"/api/projetos/{criado['id']}/fontes",
        files={"arquivo": ("clip.mp4", mp4.read_bytes(), "video/mp4")},
    ).json()
    pasta = obter_diretorio_dados_davincerebrothers() / "projetos" / criado["id"]
    wav = caminho_wav_da_cue_davincerebrothers(pasta, corpo["cues"][0]["id"])
    wav_antes = wav.read_bytes()
    json_antes = (pasta / "projeto.json").read_text(encoding="utf-8")
    vtt = pasta / "exportacoes" / "legendas.vtt"
    vtt_antes = vtt.read_text(encoding="utf-8") if vtt.is_file() else None

    async def _falhar_na_extracao(**_kwargs):
        raise ErroFfmpegDavincerebrothers("ffmpeg falhou (código 1): Error while decoding stream")

    monkeypatch.setattr(
        modulo_pipeline,
        "extrair_wav_da_janela_fonte_davincerebrothers",
        _falhar_na_extracao,
    )

    cue_silenciada = dict(corpo["cues"][0])
    cue_silenciada["audio"] = "silencio"
    cue_nova = dict(corpo["cues"][0])
    cue_nova["id"] = str(uuid.uuid4())
    corpo["cues"] = [cue_silenciada, cue_nova]

    r = cliente.patch(f"/api/projetos/{criado['id']}", json=corpo)

    assert r.status_code == 400
    assert "Error while decoding stream" in r.json()["detail"]
    assert wav.is_file()
    assert wav.read_bytes() == wav_antes
    assert (pasta / "projeto.json").read_text(encoding="utf-8") == json_antes
    if vtt_antes is not None:
        assert vtt.read_text(encoding="utf-8") == vtt_antes


def _duracao_wav_segundos_davincerebrothers(caminho) -> float:
    with wave.open(str(caminho), "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")
def test_patch_encolhe_janela_original_e_reextrai_wav_com_duracao_da_janela(
    data_dir_tmp, tmp_path
) -> None:
    cliente = TestClient(app)
    criado = cliente.post("/api/projetos", json={"titulo": "Recorte origem"}).json()
    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "clip-origem.mp4")
    importado = cliente.post(
        f"/api/projetos/{criado['id']}/fontes",
        files={"arquivo": ("clip-origem.mp4", mp4.read_bytes(), "video/mp4")},
    )
    assert importado.status_code == 200
    corpo = importado.json()
    cue = corpo["cues"][0]
    pasta = obter_diretorio_dados_davincerebrothers() / "projetos" / criado["id"]
    wav = caminho_wav_da_cue_davincerebrothers(pasta, cue["id"])
    assert wav.is_file()
    duracao_antes = _duracao_wav_segundos_davincerebrothers(wav)
    assert duracao_antes == pytest.approx(2.0, abs=0.25)

    cue["inicio_video_segundos"] = 0.5
    cue["fim_video_segundos"] = 1.5
    cue["inicio_timeline_segundos"] = 0.0
    cue["fim_timeline_segundos"] = 1.0
    corpo["cues"] = [cue]

    r = cliente.patch(f"/api/projetos/{criado['id']}", json=corpo)

    assert r.status_code == 200
    assert wav.is_file()
    duracao_depois = _duracao_wav_segundos_davincerebrothers(wav)
    assert duracao_depois == pytest.approx(1.0, abs=0.15)
    assert duracao_depois < duracao_antes - 0.4


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")
def test_reextrair_janela_decodifica_so_a_janela_em_uma_unica_chamada_ffmpeg(
    data_dir_tmp, tmp_path, monkeypatch
) -> None:
    """Antes eram duas passagens: decodificar o arquivo inteiro e depois cortar a janela."""
    from davincerebrothers_backend import (
        modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers as modulo_ffmpeg,
    )
    from davincerebrothers_backend.modulo_extrair_wav_janela_fonte_cue_davincerebrothers import (
        extrair_wav_da_janela_fonte_davincerebrothers,
    )

    mp4 = criar_mp4_colorido_com_audio_seno_davincerebrothers(tmp_path / "janela.mp4", duracao=3.0)
    executar_real = modulo_ffmpeg.executar_ffmpeg_com_argumentos
    chamadas: list[list[str]] = []

    async def _contar_e_executar(args, **kwargs):
        chamadas.append(list(args))
        return await executar_real(args, **kwargs)

    monkeypatch.setattr(modulo_ffmpeg, "executar_ffmpeg_com_argumentos", _contar_e_executar)

    destino = tmp_path / "janela.wav"
    asyncio.run(
        extrair_wav_da_janela_fonte_davincerebrothers(
            caminho_video=mp4,
            inicio=1.0,
            fim=2.0,
            caminho_wav=destino,
        )
    )

    assert len(chamadas) == 1
    args = chamadas[0]
    assert args.index("-ss") < args.index("-i")
    assert "-t" in args
    assert _duracao_wav_segundos_davincerebrothers(destino) == pytest.approx(1.0, abs=0.05)
