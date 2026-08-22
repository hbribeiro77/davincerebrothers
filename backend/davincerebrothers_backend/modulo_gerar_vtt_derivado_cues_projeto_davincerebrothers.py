from __future__ import annotations

from pathlib import Path

from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
)

NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS = "legendas.vtt"


def formatar_segundos_como_timestamp_webvtt_completo_davincerebrothers(segundos: float) -> str:
    total_ms = max(0, int(round(float(segundos) * 1000)))
    horas = total_ms // 3_600_000
    resto = total_ms % 3_600_000
    minutos = resto // 60_000
    resto %= 60_000
    segs = resto // 1000
    ms = resto % 1000
    return f"{horas:02d}:{minutos:02d}:{segs:02d}.{ms:03d}"


def gerar_conteudo_webvtt_das_cues_davincerebrothers(
    cues: list[CueProjetoDavincerebrothers],
) -> str:
    linhas = ["WEBVTT", ""]
    indice = 0
    for cue in cues:
        texto = (cue.texto or "").replace("\r\n", "\n").replace("\r", "\n").replace("\n", " ").strip()
        if not texto:
            continue
        inicio = float(cue.inicio_timeline_segundos)
        fim = float(cue.fim_timeline_segundos)
        if not (fim > inicio):
            continue
        indice += 1
        linhas.append(str(indice))
        linhas.append(
            f"{formatar_segundos_como_timestamp_webvtt_completo_davincerebrothers(inicio)} --> "
            f"{formatar_segundos_como_timestamp_webvtt_completo_davincerebrothers(fim)}"
        )
        linhas.append(texto)
        linhas.append("")
    return "\n".join(linhas).rstrip() + "\n"


def gravar_vtt_derivado_exportacao_davincerebrothers(
    pasta_projeto: Path,
    cues: list[CueProjetoDavincerebrothers],
) -> Path:
    destino = pasta_projeto / "exportacoes" / NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(
        gerar_conteudo_webvtt_das_cues_davincerebrothers(cues),
        encoding="utf-8",
        newline="\n",
    )
    return destino
