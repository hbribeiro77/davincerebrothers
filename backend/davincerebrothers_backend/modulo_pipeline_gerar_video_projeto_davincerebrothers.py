"""Gera MP4 do projeto: valida cues/fontes/WAVs, remux por segmentos, snapshot e cancelamento."""

from __future__ import annotations

import logging
import wave
from dataclasses import dataclass, replace
from datetime import datetime, timezone
from pathlib import Path

from davincerebrothers_backend.modulo_estado_geracao_video_projeto_davincerebrothers import (
    gravar_estado_geracao_davincerebrothers,
    ler_estado_geracao_davincerebrothers,
)
from davincerebrothers_backend.modulo_extrair_wav_janela_fonte_cue_davincerebrothers import (
    extrair_wav_da_janela_fonte_davincerebrothers,
    stderr_indica_video_sem_audio_davincerebrothers,
)
from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
    CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS,
    SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS,
    ErroFfmpegDavincerebrothers,
)
from davincerebrothers_backend.modulo_ffmpeg_montar_video_por_segmentos_retarget_audio_davincerebrothers import (
    NOME_ARQUIVO_VIDEO_EXPORTACAO_MP4_DAVINCEREBROTHERS,
    SegmentoVideoRetargetDavincerebrothers,
    montar_video_por_segmentos_retarget_audio_via_ffmpeg_davincerebrothers,
)
from davincerebrothers_backend.modulo_gerar_vtt_derivado_cues_projeto_davincerebrothers import (
    NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS,
    gravar_vtt_derivado_exportacao_davincerebrothers,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
    EncodeProjetoDavincerebrothers,
    ProjetoDavincerebrothers,
)
from davincerebrothers_backend.modulo_partir_e_empacotar_cues_timeline_projeto_davincerebrothers import (
    empacotar_cues_timeline_sem_gaps_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_fontes_midia_projeto_davincerebrothers import (
    ErroFonteMidiaDavincerebrothers,
    caminho_wav_da_cue_davincerebrothers,
    resolver_caminho_arquivo_fonte_por_id_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    gravar_projeto_json_davincerebrothers,
    pasta_do_projeto_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_versoes_video_projeto_davincerebrothers import (
    criar_snapshot_versao_video_projeto_davincerebrothers,
)
from davincerebrothers_backend.modulo_preferencias_encode_video_davincerebrothers import (
    preferencias_encode_a_partir_projeto_davincerebrothers,
)

NOME_ARQUIVO_VIDEO_TMP_EXPORTACAO_DAVINCEREBROTHERS = "video.mp4.tmp"
# WAVs em staging: precisam ficar fora do glob de órfãos `cue_*.wav`.
SUFIXO_WAV_TEMPORARIO_DE_EXTRACAO_DAVINCEREBROTHERS = ".tmp.wav"
# O silêncio precisa nascer no mesmo formato do áudio extraído da fonte; ver C1.
_SAMPLE_RATE_SILENCIO_HZ = SAMPLE_RATE_AUDIO_PROJETO_HZ_DAVINCEREBROTHERS
_CANAIS_SILENCIO = CANAIS_AUDIO_PROJETO_DAVINCEREBROTHERS
_LARGURA_AMOSTRA_SILENCIO_BYTES = 2
_EPS_JANELA_SEGUNDOS = 0.05

_log = logging.getLogger(__name__)


class ErroValidacaoGeracaoVideoDavincerebrothers(ValueError):
    """Projeto inválido para gerar MP4 (zero cues, fonte ou WAV inconsistente)."""


def _agora_utc_iso_davincerebrothers() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def gravar_wav_silencio_pcm16_no_formato_do_audio_original_segundos_davincerebrothers(
    caminho: Path,
    segundos: float,
    *,
    sample_rate_hz: int = _SAMPLE_RATE_SILENCIO_HZ,
    canais: int = _CANAIS_SILENCIO,
) -> Path:
    n_frames = max(1, int(round(max(_EPS_JANELA_SEGUNDOS, float(segundos)) * int(sample_rate_hz))))
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(caminho), "wb") as wf:
        wf.setnchannels(int(canais))
        wf.setsampwidth(_LARGURA_AMOSTRA_SILENCIO_BYTES)
        wf.setframerate(int(sample_rate_hz))
        wf.writeframes(b"\x00" * (_LARGURA_AMOSTRA_SILENCIO_BYTES * int(canais) * n_frames))
    return caminho


def alinhar_audio_e_sem_narracao_cue_davincerebrothers(
    cue: CueProjetoDavincerebrothers,
) -> CueProjetoDavincerebrothers:
    audio = (cue.audio or "").strip()
    if audio == "tts":
        raise ErroValidacaoGeracaoVideoDavincerebrothers("TTS ainda não está no MVP.")
    if audio == "silencio":
        return replace(cue, audio="silencio", sem_narracao=True)
    if audio == "original":
        return replace(cue, audio="original", sem_narracao=False)
    return cue


def _janela_video_cue_diferiu_davincerebrothers(
    antiga: CueProjetoDavincerebrothers | None,
    nova: CueProjetoDavincerebrothers,
) -> bool:
    if antiga is None:
        return True
    return (
        abs(antiga.inicio_video_segundos - nova.inicio_video_segundos) > 1e-3
        or abs(antiga.fim_video_segundos - nova.fim_video_segundos) > 1e-3
    )


def _e_wav_temporario_de_extracao_davincerebrothers(caminho: Path) -> bool:
    return caminho.name.endswith(SUFIXO_WAV_TEMPORARIO_DE_EXTRACAO_DAVINCEREBROTHERS)


def _apagar_wavs_orfaos_e_de_silencio_davincerebrothers(
    pasta_projeto: Path,
    cues: list[CueProjetoDavincerebrothers],
) -> None:
    """Coleta de lixo do `audio/`: roda depois do commit, então falha aqui não é fatal."""
    ids_vivos = {cue.id for cue in cues}
    descartaveis: list[Path] = []
    pasta_audio = pasta_projeto / "audio"
    if pasta_audio.is_dir():
        for wav in pasta_audio.glob("cue_*.wav"):
            if _e_wav_temporario_de_extracao_davincerebrothers(wav):
                continue
            if wav.name[len("cue_") : -len(".wav")] not in ids_vivos:
                descartaveis.append(wav)
    for cue in cues:
        if cue.audio == "silencio" or cue.sem_narracao:
            descartaveis.append(caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue.id))
    for caminho in descartaveis:
        try:
            caminho.unlink(missing_ok=True)
        except OSError:
            _log.warning("Não foi possível apagar o WAV %s", caminho, exc_info=True)


@dataclass(frozen=True)
class _ReextracaoWavPendenteDavincerebrothers:
    caminho_temporario: Path
    caminho_final: Path


def _caminho_wav_temporario_de_extracao_da_cue_davincerebrothers(
    pasta_projeto: Path, cue_id: str
) -> Path:
    wav = caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue_id)
    return wav.with_name(f"{wav.stem}.reextrair{SUFIXO_WAV_TEMPORARIO_DE_EXTRACAO_DAVINCEREBROTHERS}")


def _descartar_reextracoes_pendentes_davincerebrothers(
    pendentes: list[_ReextracaoWavPendenteDavincerebrothers],
) -> None:
    for item in pendentes:
        try:
            item.caminho_temporario.unlink(missing_ok=True)
        except OSError:
            _log.warning("Não foi possível apagar o WAV temporário %s", item.caminho_temporario)


async def _reextrair_wavs_para_temporarios_quando_janela_origem_mudou_davincerebrothers(
    pasta_projeto: Path,
    cues_antigas: list[CueProjetoDavincerebrothers],
    cues_novas: list[CueProjetoDavincerebrothers],
) -> tuple[
    list[_ReextracaoWavPendenteDavincerebrothers],
    list[CueProjetoDavincerebrothers],
]:
    """Extrai só para `.tmp.wav`, sem tocar em nada que já existia.

    Devolve as renomeações a confirmar e as cues resultantes: uma cue cuja fonte não
    tem stream de áudio volta como `silencio` em vez de derrubar o save inteiro.
    """
    antigas_por_id = {cue.id: cue for cue in cues_antigas}
    pasta_fontes = pasta_projeto / "fontes"
    pendentes: list[_ReextracaoWavPendenteDavincerebrothers] = []
    resultado: list[CueProjetoDavincerebrothers] = []
    try:
        for cue in cues_novas:
            precisa_reextrair = cue.audio == "original" and _janela_video_cue_diferiu_davincerebrothers(
                antigas_por_id.get(cue.id), cue
            )
            if not precisa_reextrair:
                resultado.append(cue)
                continue
            caminho_fonte = resolver_caminho_arquivo_fonte_por_id_davincerebrothers(
                pasta_fontes,
                cue.id_fonte_video,
            )
            caminho_tmp = _caminho_wav_temporario_de_extracao_da_cue_davincerebrothers(
                pasta_projeto, cue.id
            )
            try:
                await extrair_wav_da_janela_fonte_davincerebrothers(
                    caminho_video=caminho_fonte,
                    inicio=cue.inicio_video_segundos,
                    fim=cue.fim_video_segundos,
                    caminho_wav=caminho_tmp,
                )
            except ErroFfmpegDavincerebrothers as exc:
                caminho_tmp.unlink(missing_ok=True)
                if not stderr_indica_video_sem_audio_davincerebrothers(str(exc)):
                    raise
                resultado.append(replace(cue, audio="silencio", sem_narracao=True))
                continue
            pendentes.append(
                _ReextracaoWavPendenteDavincerebrothers(
                    caminho_temporario=caminho_tmp,
                    caminho_final=caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue.id),
                )
            )
            resultado.append(cue)
    except Exception:
        _descartar_reextracoes_pendentes_davincerebrothers(pendentes)
        raise
    return pendentes, resultado


def aplicar_encode_do_corpo_davincerebrothers(
    projeto: ProjetoDavincerebrothers,
    encode_bruto: object,
) -> None:
    if not isinstance(encode_bruto, dict):
        return
    projeto.encode = EncodeProjetoDavincerebrothers(
        largura=int(encode_bruto.get("largura", projeto.encode.largura)),
        altura=int(encode_bruto.get("altura", projeto.encode.altura)),
        fps=int(encode_bruto.get("fps", projeto.encode.fps)),
    )


def _conteudo_ou_none_davincerebrothers(caminho: Path) -> bytes | None:
    return caminho.read_bytes() if caminho.is_file() else None


def _restaurar_conteudo_davincerebrothers(caminho: Path, conteudo: bytes | None) -> None:
    try:
        if conteudo is None:
            caminho.unlink(missing_ok=True)
        else:
            caminho.write_bytes(conteudo)
    except OSError:
        _log.warning("Não foi possível restaurar %s", caminho, exc_info=True)


async def persistir_projeto_como_patch_davincerebrothers(
    *,
    pasta_projeto: Path,
    projeto: ProjetoDavincerebrothers,
    cues_antigas: list[CueProjetoDavincerebrothers],
) -> ProjetoDavincerebrothers:
    """Persiste cues + WAVs sem deixar disco e `projeto.json` em desacordo.

    Ordem: extrair para temporários, gravar `projeto.json`/VTT, confirmar as
    renomeações e só então apagar WAVs órfãos. Se algo falhar antes do commit,
    nada que já existia é tocado; se uma renomeação falhar, `projeto.json` volta
    ao conteúdo anterior para que o próximo save volte a re-extrair a janela.
    """
    projeto.cues = empacotar_cues_timeline_sem_gaps_davincerebrothers(
        [alinhar_audio_e_sem_narracao_cue_davincerebrothers(cue) for cue in projeto.cues]
    )
    pendentes, cues = await _reextrair_wavs_para_temporarios_quando_janela_origem_mudou_davincerebrothers(
        pasta_projeto, cues_antigas, projeto.cues
    )
    projeto.cues = cues
    projeto.atualizado_em = _agora_utc_iso_davincerebrothers()

    caminho_json = pasta_projeto / "projeto.json"
    caminho_vtt = (
        pasta_projeto / "exportacoes" / NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS
    )
    json_anterior = _conteudo_ou_none_davincerebrothers(caminho_json)
    vtt_anterior = _conteudo_ou_none_davincerebrothers(caminho_vtt)
    try:
        gravar_projeto_json_davincerebrothers(pasta_projeto, projeto)
        gravar_vtt_derivado_exportacao_davincerebrothers(pasta_projeto, projeto.cues)
        for item in pendentes:
            item.caminho_temporario.replace(item.caminho_final)
    except Exception:
        _restaurar_conteudo_davincerebrothers(caminho_json, json_anterior)
        _restaurar_conteudo_davincerebrothers(caminho_vtt, vtt_anterior)
        _descartar_reextracoes_pendentes_davincerebrothers(pendentes)
        raise
    _apagar_wavs_orfaos_e_de_silencio_davincerebrothers(pasta_projeto, projeto.cues)
    return projeto


def validar_projeto_pronto_para_gerar_davincerebrothers(
    pasta_projeto: Path,
    projeto: ProjetoDavincerebrothers,
) -> None:
    if not projeto.cues:
        raise ErroValidacaoGeracaoVideoDavincerebrothers("Projeto sem cues.")
    pasta_fontes = pasta_projeto / "fontes"
    for cue in projeto.cues:
        try:
            caminho_fonte = resolver_caminho_arquivo_fonte_por_id_davincerebrothers(
                pasta_fontes,
                cue.id_fonte_video,
            )
        except ErroFonteMidiaDavincerebrothers as exc:
            raise ErroValidacaoGeracaoVideoDavincerebrothers(str(exc)) from exc
        if not caminho_fonte.is_file():
            raise ErroValidacaoGeracaoVideoDavincerebrothers("Fonte de vídeo não encontrada.")
        if cue.audio == "original" and not cue.sem_narracao:
            wav = caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue.id)
            if not wav.is_file() or wav.stat().st_size < 44:
                raise ErroValidacaoGeracaoVideoDavincerebrothers(
                    "WAV original da cue não encontrado."
                )


def _duracao_janela_cue_segundos_davincerebrothers(cue: CueProjetoDavincerebrothers) -> float:
    janela = float(cue.fim_video_segundos) - float(cue.inicio_video_segundos)
    slot = float(cue.fim_timeline_segundos) - float(cue.inicio_timeline_segundos)
    return max(_EPS_JANELA_SEGUNDOS, janela if janela > 0 else slot)


def montar_segmentos_retarget_do_projeto_davincerebrothers(
    pasta_projeto: Path,
    projeto: ProjetoDavincerebrothers,
) -> list[SegmentoVideoRetargetDavincerebrothers]:
    pasta_fontes = pasta_projeto / "fontes"
    segmentos: list[SegmentoVideoRetargetDavincerebrothers] = []
    for cue in projeto.cues:
        caminho_fonte = resolver_caminho_arquivo_fonte_por_id_davincerebrothers(
            pasta_fontes,
            cue.id_fonte_video,
        )
        caminho_wav = caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue.id)
        if cue.audio == "silencio" or cue.sem_narracao:
            gravar_wav_silencio_pcm16_no_formato_do_audio_original_segundos_davincerebrothers(
                caminho_wav,
                _duracao_janela_cue_segundos_davincerebrothers(cue),
            )
        segmentos.append(
            SegmentoVideoRetargetDavincerebrothers(
                caminho_wav=caminho_wav,
                inicio_video_segundos=float(cue.inicio_video_segundos),
                fim_video_segundos=float(cue.fim_video_segundos),
                caminho_video_fonte=caminho_fonte,
            )
        )
    return segmentos


def _apagar_tmp_exportacao_davincerebrothers(pasta_projeto: Path) -> None:
    tmp = pasta_projeto / "exportacoes" / NOME_ARQUIVO_VIDEO_TMP_EXPORTACAO_DAVINCEREBROTHERS
    if tmp.is_file():
        tmp.unlink()


def _marcar_ocioso_davincerebrothers(pasta_projeto: Path, *, erro: str | None = None) -> None:
    gravar_estado_geracao_davincerebrothers(
        pasta_projeto,
        {"status": "ocioso" if not erro else "falhou", "erro": erro, "cancelar": False},
    )


def _geracao_foi_cancelada_davincerebrothers(pasta_projeto: Path) -> bool:
    return bool(ler_estado_geracao_davincerebrothers(pasta_projeto).get("cancelar"))


def _abortar_geracao_cancelada_davincerebrothers(pasta_projeto: Path) -> None:
    _apagar_tmp_exportacao_davincerebrothers(pasta_projeto)
    _marcar_ocioso_davincerebrothers(pasta_projeto)


async def gerar_video_projeto_davincerebrothers(
    *,
    data_dir: Path,
    projeto_id: str,
    projeto: ProjetoDavincerebrothers,
) -> None:
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto_id)
    try:
        from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
            ler_projeto_json_davincerebrothers,
        )

        try:
            cues_antigas = list(ler_projeto_json_davincerebrothers(data_dir, projeto_id).cues)
        except FileNotFoundError:
            cues_antigas = list(projeto.cues)
        projeto = await persistir_projeto_como_patch_davincerebrothers(
            pasta_projeto=pasta,
            projeto=projeto,
            cues_antigas=cues_antigas,
        )
        if _geracao_foi_cancelada_davincerebrothers(pasta):
            _abortar_geracao_cancelada_davincerebrothers(pasta)
            return

        validar_projeto_pronto_para_gerar_davincerebrothers(pasta, projeto)
        segmentos = montar_segmentos_retarget_do_projeto_davincerebrothers(pasta, projeto)
        if _geracao_foi_cancelada_davincerebrothers(pasta):
            _abortar_geracao_cancelada_davincerebrothers(pasta)
            return

        caminho_video_padrao = segmentos[0].caminho_video_fonte
        if caminho_video_padrao is None or not caminho_video_padrao.is_file():
            raise ErroValidacaoGeracaoVideoDavincerebrothers("Fonte de vídeo não encontrada.")

        exportacoes = pasta / "exportacoes"
        exportacoes.mkdir(parents=True, exist_ok=True)
        await montar_video_por_segmentos_retarget_audio_via_ffmpeg_davincerebrothers(
            caminho_video=caminho_video_padrao,
            segmentos=segmentos,
            diretorio_trabalho=pasta / "cache",
            diretorio_saida=exportacoes,
            nome_arquivo_saida=NOME_ARQUIVO_VIDEO_TMP_EXPORTACAO_DAVINCEREBROTHERS,
            preferencias_encode=preferencias_encode_a_partir_projeto_davincerebrothers(projeto.encode),
            forcar_montagem_por_segmentos_com_cache=True,
        )

        if _geracao_foi_cancelada_davincerebrothers(pasta):
            _abortar_geracao_cancelada_davincerebrothers(pasta)
            return

        tmp = exportacoes / NOME_ARQUIVO_VIDEO_TMP_EXPORTACAO_DAVINCEREBROTHERS
        final = exportacoes / NOME_ARQUIVO_VIDEO_EXPORTACAO_MP4_DAVINCEREBROTHERS
        if not tmp.is_file() or tmp.stat().st_size < 100:
            raise RuntimeError("ffmpeg não gerou o MP4 temporário.")
        tmp.replace(final)
        criar_snapshot_versao_video_projeto_davincerebrothers(pasta_projeto=pasta)
        _marcar_ocioso_davincerebrothers(pasta)
    except ErroValidacaoGeracaoVideoDavincerebrothers as exc:
        _apagar_tmp_exportacao_davincerebrothers(pasta)
        _marcar_ocioso_davincerebrothers(pasta, erro=str(exc))
        raise
    except Exception as exc:
        _apagar_tmp_exportacao_davincerebrothers(pasta)
        _marcar_ocioso_davincerebrothers(pasta, erro=str(exc))
        raise
