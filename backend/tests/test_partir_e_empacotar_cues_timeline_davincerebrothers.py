from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
)
from davincerebrothers_backend.modulo_partir_e_empacotar_cues_timeline_projeto_davincerebrothers import (
    empacotar_cues_timeline_sem_gaps_davincerebrothers,
    partir_cue_projeto_no_meio_davincerebrothers,
)


def _cue(**overrides) -> CueProjetoDavincerebrothers:
    dados = {
        "id": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        "texto": "legenda",
        "inicio_timeline_segundos": 0.0,
        "fim_timeline_segundos": 10.0,
        "inicio_video_segundos": 0.0,
        "fim_video_segundos": 10.0,
        "id_fonte_video": "m0123456789ab",
        "audio": "original",
        "voz_tts": "",
        "texto_tts": "",
        "sem_narracao": False,
    }
    dados.update(overrides)
    return CueProjetoDavincerebrothers(**dados)


def test_empacotar_cues_preserva_duracoes_e_ordem_da_lista() -> None:
    cues = [
        _cue(
            id="cue-a",
            inicio_timeline_segundos=10.0,
            fim_timeline_segundos=15.0,
            inicio_video_segundos=10.0,
            fim_video_segundos=15.0,
        ),
        _cue(
            id="cue-b",
            inicio_timeline_segundos=0.0,
            fim_timeline_segundos=4.0,
            inicio_video_segundos=0.0,
            fim_video_segundos=4.0,
        ),
    ]

    empacotadas = empacotar_cues_timeline_sem_gaps_davincerebrothers(cues)

    assert [c.id for c in empacotadas] == ["cue-a", "cue-b"]
    assert empacotadas[0].inicio_timeline_segundos == 0.0
    assert empacotadas[0].fim_timeline_segundos == 5.0
    assert empacotadas[1].inicio_timeline_segundos == 5.0
    assert empacotadas[1].fim_timeline_segundos == 9.0
    assert empacotadas[0].inicio_video_segundos == 10.0
    assert empacotadas[0].fim_video_segundos == 15.0
    assert empacotadas[1].inicio_video_segundos == 0.0
    assert empacotadas[1].fim_video_segundos == 4.0


def test_partir_cue_no_meio_duas_janelas_adjacentes_sem_gap() -> None:
    original = _cue(
        id="cue-inteira",
        inicio_timeline_segundos=0.0,
        fim_timeline_segundos=10.0,
        inicio_video_segundos=0.0,
        fim_video_segundos=10.0,
        id_fonte_video="mabcdef012345",
    )

    partidas = partir_cue_projeto_no_meio_davincerebrothers([original], 0)

    assert len(partidas) == 2
    assert partidas[0].id_fonte_video == "mabcdef012345"
    assert partidas[1].id_fonte_video == "mabcdef012345"
    assert partidas[0].id != partidas[1].id
    assert partidas[0].id
    assert partidas[1].id
    assert partidas[0].inicio_video_segundos == 0.0
    assert partidas[0].fim_video_segundos == 5.0
    assert partidas[1].inicio_video_segundos == 5.0
    assert partidas[1].fim_video_segundos == 10.0
    assert (partidas[0].fim_video_segundos - partidas[0].inicio_video_segundos) + (
        partidas[1].fim_video_segundos - partidas[1].inicio_video_segundos
    ) == 10.0
    assert partidas[0].inicio_timeline_segundos == 0.0
    assert partidas[0].fim_timeline_segundos == 5.0
    assert partidas[1].inicio_timeline_segundos == 5.0
    assert partidas[1].fim_timeline_segundos == 10.0
    assert partidas[0].fim_timeline_segundos == partidas[1].inicio_timeline_segundos
