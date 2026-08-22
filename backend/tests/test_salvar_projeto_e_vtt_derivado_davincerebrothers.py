import shutil
import wave

import pytest
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_dados_davincerebrothers,
)
from helper_criar_mp4_fixture_ffmpeg_davincerebrothers import (
    criar_mp4_colorido_com_audio_seno_davincerebrothers,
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
