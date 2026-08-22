from __future__ import annotations

import uuid
from dataclasses import replace

from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
)


def empacotar_cues_timeline_sem_gaps_davincerebrothers(
    cues: list[CueProjetoDavincerebrothers],
) -> list[CueProjetoDavincerebrothers]:
    t = 0.0
    saida: list[CueProjetoDavincerebrothers] = []
    for cue in cues:
        dur = float(cue.fim_video_segundos) - float(cue.inicio_video_segundos)
        saida.append(
            replace(
                cue,
                inicio_timeline_segundos=t,
                fim_timeline_segundos=t + dur,
            )
        )
        t += dur
    return saida


def partir_cue_projeto_no_meio_davincerebrothers(
    cues: list[CueProjetoDavincerebrothers],
    indice: int,
) -> list[CueProjetoDavincerebrothers]:
    original = cues[indice]
    meio = (float(original.inicio_video_segundos) + float(original.fim_video_segundos)) / 2.0
    cue_a = replace(original, fim_video_segundos=meio)
    cue_b = replace(
        original,
        id=str(uuid.uuid4()),
        inicio_video_segundos=meio,
    )
    novas = list(cues)
    novas[indice : indice + 1] = [cue_a, cue_b]
    return empacotar_cues_timeline_sem_gaps_davincerebrothers(novas)
