"""Snapshots de versão do vídeo gerado (projeto.json + MP4 + VTT + audio/)."""

from __future__ import annotations

import json
import logging
import re
import shutil
import subprocess
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from davincerebrothers_backend.modulo_obter_duracao_midia_segundos_via_ffprobe_davincerebrothers import (
    _obter_duracao_video_segundos_via_ffprobe_sync_davincerebrothers,
)
from davincerebrothers_backend.modulo_resolver_executavel_ffmpeg_ffprobe_davincerebrothers import (
    resolver_caminho_ffmpeg_davincerebrothers,
)

NOME_PASTA_VERSOES_VIDEO_DAVINCEREBROTHERS = "versoes"
NOME_ARQUIVO_MANIFESTO_VERSOES_VIDEO_DAVINCEREBROTHERS = "manifesto.json"
NOME_ARQUIVO_META_VERSAO_VIDEO_DAVINCEREBROTHERS = "meta.json"
NOME_ARQUIVO_THUMBNAIL_VERSAO_VIDEO_DAVINCEREBROTHERS = "thumbnail.jpg"
NOME_ARQUIVO_VIDEO_VERSAO_DAVINCEREBROTHERS = "video.mp4"
NOME_ARQUIVO_LEGENDAS_VERSAO_DAVINCEREBROTHERS = "legendas.vtt"
NOME_ARQUIVO_PROJETO_VERSAO_DAVINCEREBROTHERS = "projeto.json"
NOME_PASTA_AUDIO_VERSAO_DAVINCEREBROTHERS = "audio"

_RE_ID_VERSAO = re.compile(r"^v(\d{4,})$")

_log = logging.getLogger(__name__)


class ErroVersaoVideoProjetoDavincerebrothers(ValueError):
    """Operação inválida sobre versões do vídeo do projeto."""


@dataclass(frozen=True)
class MetaVersaoVideoProjetoDavincerebrothers:
    id: str
    criado_em: str
    origem: str
    duracao_segundos: float
    tem_thumbnail: bool

    def para_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "criado_em": self.criado_em,
            "origem": self.origem,
            "duracao_segundos": float(self.duracao_segundos),
            "tem_thumbnail": bool(self.tem_thumbnail),
        }


@dataclass(frozen=True)
class ResultadoSnapshotVersaoVideoProjetoDavincerebrothers:
    meta: MetaVersaoVideoProjetoDavincerebrothers
    caminho_pasta: Path


def diretorio_versoes_do_projeto_davincerebrothers(pasta_projeto: Path) -> Path:
    return pasta_projeto / NOME_PASTA_VERSOES_VIDEO_DAVINCEREBROTHERS


def caminho_manifesto_versoes_video_projeto_davincerebrothers(pasta_projeto: Path) -> Path:
    return (
        diretorio_versoes_do_projeto_davincerebrothers(pasta_projeto)
        / NOME_ARQUIVO_MANIFESTO_VERSOES_VIDEO_DAVINCEREBROTHERS
    )


def caminho_pasta_versao_video_projeto_davincerebrothers(pasta_projeto: Path, versao_id: str) -> Path:
    vid = (versao_id or "").strip()
    if not _RE_ID_VERSAO.match(vid):
        raise ErroVersaoVideoProjetoDavincerebrothers(f"Identificador de versão inválido: {versao_id!r}.")
    return diretorio_versoes_do_projeto_davincerebrothers(pasta_projeto) / vid


def ler_versao_atual_id_davincerebrothers(pasta_projeto: Path) -> str | None:
    manifesto = _carregar_manifesto_bruto_davincerebrothers(pasta_projeto)
    atual = manifesto.get("versao_atual_id")
    return str(atual).strip() if atual else None


def _carregar_manifesto_bruto_davincerebrothers(pasta_projeto: Path) -> dict[str, Any]:
    caminho = caminho_manifesto_versoes_video_projeto_davincerebrothers(pasta_projeto)
    if not caminho.is_file():
        return {"versao": 1, "versao_atual_id": None, "versoes": []}
    try:
        raw = json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"versao": 1, "versao_atual_id": None, "versoes": []}
    if not isinstance(raw, dict):
        return {"versao": 1, "versao_atual_id": None, "versoes": []}
    versoes = raw.get("versoes")
    if not isinstance(versoes, list):
        versoes = []
    return {
        "versao": int(raw.get("versao") or 1),
        "versao_atual_id": str(raw.get("versao_atual_id") or "").strip() or None,
        "versoes": [v for v in versoes if isinstance(v, dict)],
    }


def _gravar_manifesto_bruto_davincerebrothers(pasta_projeto: Path, manifesto: dict[str, Any]) -> None:
    pasta = diretorio_versoes_do_projeto_davincerebrothers(pasta_projeto)
    pasta.mkdir(parents=True, exist_ok=True)
    caminho = caminho_manifesto_versoes_video_projeto_davincerebrothers(pasta_projeto)
    caminho.write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _proximo_id_versao_davincerebrothers(manifesto: dict[str, Any]) -> str:
    maior = 0
    for item in manifesto.get("versoes") or []:
        if not isinstance(item, dict):
            continue
        m = _RE_ID_VERSAO.match(str(item.get("id") or ""))
        if m:
            maior = max(maior, int(m.group(1)))
    return f"v{maior + 1:04d}"


def _renomear_caminho_davincerebrothers(origem: Path, destino: Path) -> None:
    """Ponto único de renomeação do swap, para poder injetar falha em teste."""
    origem.rename(destino)


def _apagar_caminho_davincerebrothers(caminho: Path) -> None:
    if caminho.is_dir():
        shutil.rmtree(caminho, ignore_errors=True)
    else:
        caminho.unlink(missing_ok=True)


def _trocar_por_staging_guardando_o_atual_de_lado_davincerebrothers(
    trocas: list[tuple[Path, Path]],
) -> None:
    """Renomeia o atual para `.old`, põe o staging no lugar e só então apaga o `.old`.

    O `rmtree` do atual antes do rename perdia a exportação viva quando o MP4 estava
    travado (o `FileResponse` do vídeo serve exatamente esse arquivo no Windows).
    """
    movidos_de_lado: list[tuple[Path, Path]] = []
    trocados: list[Path] = []
    try:
        for vivo, staging in trocas:
            if not staging.exists():
                continue
            if vivo.exists():
                antigo = vivo.with_name(f"{vivo.name}.old")
                _apagar_caminho_davincerebrothers(antigo)
                _renomear_caminho_davincerebrothers(vivo, antigo)
                movidos_de_lado.append((vivo, antigo))
            _renomear_caminho_davincerebrothers(staging, vivo)
            trocados.append(vivo)
    except Exception:
        for vivo in trocados:
            _apagar_caminho_davincerebrothers(vivo)
        for vivo, antigo in movidos_de_lado:
            try:
                if antigo.exists() and not vivo.exists():
                    _renomear_caminho_davincerebrothers(antigo, vivo)
            except OSError:
                _log.error(
                    "Rollback não devolveu %s; o conteúdo anterior está em %s",
                    vivo,
                    antigo,
                    exc_info=True,
                )
        raise
    for _vivo, antigo in movidos_de_lado:
        _apagar_caminho_davincerebrothers(antigo)


def _copiar_se_existir_davincerebrothers(origem: Path, destino: Path) -> bool:
    if not origem.is_file():
        return False
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(origem, destino)
    return True


def _gerar_thumbnail_jpg_do_mp4_davincerebrothers(caminho_mp4: Path, caminho_jpg: Path) -> bool:
    if not caminho_mp4.is_file():
        return False
    ffmpeg = resolver_caminho_ffmpeg_davincerebrothers()
    if not ffmpeg:
        return False
    caminho_jpg.parent.mkdir(parents=True, exist_ok=True)
    try:
        proc = subprocess.run(
            [
                ffmpeg,
                "-y",
                "-ss",
                "0.5",
                "-i",
                str(caminho_mp4),
                "-frames:v",
                "1",
                "-q:v",
                "4",
                str(caminho_jpg),
            ],
            capture_output=True,
            timeout=60,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    return proc.returncode == 0 and caminho_jpg.is_file() and caminho_jpg.stat().st_size > 0


def _agora_utc_iso_davincerebrothers() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def criar_snapshot_versao_video_projeto_davincerebrothers(
    *,
    pasta_projeto: Path,
    origem: str = "gerar-video",
) -> ResultadoSnapshotVersaoVideoProjetoDavincerebrothers:
    mp4 = pasta_projeto / "exportacoes" / NOME_ARQUIVO_VIDEO_VERSAO_DAVINCEREBROTHERS
    if not mp4.is_file() or mp4.stat().st_size < 100:
        raise ErroVersaoVideoProjetoDavincerebrothers(
            "MP4 do vídeo não encontrado para criar snapshot."
        )

    manifesto = _carregar_manifesto_bruto_davincerebrothers(pasta_projeto)
    versao_id = _proximo_id_versao_davincerebrothers(manifesto)
    while caminho_pasta_versao_video_projeto_davincerebrothers(pasta_projeto, versao_id).exists():
        n = int(versao_id[1:]) + 1
        versao_id = f"v{n:04d}"

    destino = caminho_pasta_versao_video_projeto_davincerebrothers(pasta_projeto, versao_id)
    destino.mkdir(parents=True, exist_ok=True)

    _copiar_se_existir_davincerebrothers(mp4, destino / NOME_ARQUIVO_VIDEO_VERSAO_DAVINCEREBROTHERS)
    _copiar_se_existir_davincerebrothers(
        pasta_projeto / "exportacoes" / NOME_ARQUIVO_LEGENDAS_VERSAO_DAVINCEREBROTHERS,
        destino / NOME_ARQUIVO_LEGENDAS_VERSAO_DAVINCEREBROTHERS,
    )
    _copiar_se_existir_davincerebrothers(
        pasta_projeto / NOME_ARQUIVO_PROJETO_VERSAO_DAVINCEREBROTHERS,
        destino / NOME_ARQUIVO_PROJETO_VERSAO_DAVINCEREBROTHERS,
    )
    dir_wavs = pasta_projeto / NOME_PASTA_AUDIO_VERSAO_DAVINCEREBROTHERS
    if dir_wavs.is_dir():
        destino_wavs = destino / NOME_PASTA_AUDIO_VERSAO_DAVINCEREBROTHERS
        if destino_wavs.exists():
            shutil.rmtree(destino_wavs)
        shutil.copytree(dir_wavs, destino_wavs)

    thumb = destino / NOME_ARQUIVO_THUMBNAIL_VERSAO_VIDEO_DAVINCEREBROTHERS
    tem_thumb = _gerar_thumbnail_jpg_do_mp4_davincerebrothers(mp4, thumb)

    try:
        duracao = float(_obter_duracao_video_segundos_via_ffprobe_sync_davincerebrothers(mp4) or 0.0)
    except Exception:
        duracao = 0.0

    meta = MetaVersaoVideoProjetoDavincerebrothers(
        id=versao_id,
        criado_em=_agora_utc_iso_davincerebrothers(),
        origem=(origem or "gerar-video").strip() or "gerar-video",
        duracao_segundos=max(0.0, duracao),
        tem_thumbnail=tem_thumb,
    )
    (destino / NOME_ARQUIVO_META_VERSAO_VIDEO_DAVINCEREBROTHERS).write_text(
        json.dumps(meta.para_dict(), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    resumos = list(manifesto.get("versoes") or [])
    resumos.append(meta.para_dict())
    manifesto["versoes"] = resumos
    manifesto["versao_atual_id"] = meta.id
    _gravar_manifesto_bruto_davincerebrothers(pasta_projeto, manifesto)
    return ResultadoSnapshotVersaoVideoProjetoDavincerebrothers(meta=meta, caminho_pasta=destino)


def listar_versoes_video_projeto_davincerebrothers(
    pasta_projeto: Path,
) -> tuple[str | None, list[MetaVersaoVideoProjetoDavincerebrothers]]:
    manifesto = _carregar_manifesto_bruto_davincerebrothers(pasta_projeto)
    atual = manifesto.get("versao_atual_id")
    atual_s = str(atual).strip() if atual else None
    saida: list[MetaVersaoVideoProjetoDavincerebrothers] = []
    for item in manifesto.get("versoes") or []:
        if not isinstance(item, dict):
            continue
        vid = str(item.get("id") or "").strip()
        if not _RE_ID_VERSAO.match(vid):
            continue
        pasta = caminho_pasta_versao_video_projeto_davincerebrothers(pasta_projeto, vid)
        meta_path = pasta / NOME_ARQUIVO_META_VERSAO_VIDEO_DAVINCEREBROTHERS
        dados = dict(item)
        if meta_path.is_file():
            try:
                carregado = json.loads(meta_path.read_text(encoding="utf-8"))
                if isinstance(carregado, dict):
                    dados.update(carregado)
            except (OSError, json.JSONDecodeError):
                pass
        saida.append(
            MetaVersaoVideoProjetoDavincerebrothers(
                id=vid,
                criado_em=str(dados.get("criado_em") or ""),
                origem=str(dados.get("origem") or ""),
                duracao_segundos=float(dados.get("duracao_segundos") or 0.0),
                tem_thumbnail=bool(
                    dados.get("tem_thumbnail")
                    or (pasta / NOME_ARQUIVO_THUMBNAIL_VERSAO_VIDEO_DAVINCEREBROTHERS).is_file()
                ),
            )
        )
    saida.sort(key=lambda m: m.criado_em, reverse=True)
    return atual_s, saida


def tornar_versao_video_projeto_atual_davincerebrothers(
    *,
    pasta_projeto: Path,
    versao_id: str,
) -> dict[str, Any]:
    """Restaura snapshot para o working set: copia para staging, troca e então marca atual."""
    pasta = caminho_pasta_versao_video_projeto_davincerebrothers(pasta_projeto, versao_id)
    mp4_src = pasta / NOME_ARQUIVO_VIDEO_VERSAO_DAVINCEREBROTHERS
    if not mp4_src.is_file():
        raise ErroVersaoVideoProjetoDavincerebrothers(
            f"Versão {versao_id} sem MP4; não é possível tornar atual."
        )
    manifesto = _carregar_manifesto_bruto_davincerebrothers(pasta_projeto)
    ids = {str(v.get("id") or "") for v in (manifesto.get("versoes") or []) if isinstance(v, dict)}
    if versao_id not in ids:
        raise ErroVersaoVideoProjetoDavincerebrothers(f"Versão {versao_id} não está no manifesto.")

    exportacoes_tmp = pasta_projeto / "exportacoes_tmp"
    audio_tmp = pasta_projeto / "audio_tmp"
    projeto_tmp = pasta_projeto / f"{NOME_ARQUIVO_PROJETO_VERSAO_DAVINCEREBROTHERS}.tmp"

    exportacoes = pasta_projeto / "exportacoes"
    audio_vivo = pasta_projeto / NOME_PASTA_AUDIO_VERSAO_DAVINCEREBROTHERS
    projeto_vivo = pasta_projeto / NOME_ARQUIVO_PROJETO_VERSAO_DAVINCEREBROTHERS

    def _limpar_staging_working_set() -> None:
        # Os `.old` são do swap e ficam com ele: apagar aqui destruiria um backup que
        # o rollback não conseguiu devolver.
        for caminho in (exportacoes_tmp, audio_tmp, projeto_tmp):
            if caminho.exists():
                _apagar_caminho_davincerebrothers(caminho)

    _limpar_staging_working_set()
    try:
        exportacoes_tmp.mkdir(parents=True, exist_ok=True)
        shutil.copy2(mp4_src, exportacoes_tmp / NOME_ARQUIVO_VIDEO_VERSAO_DAVINCEREBROTHERS)
        vtt_src = pasta / NOME_ARQUIVO_LEGENDAS_VERSAO_DAVINCEREBROTHERS
        if vtt_src.is_file():
            shutil.copy2(vtt_src, exportacoes_tmp / NOME_ARQUIVO_LEGENDAS_VERSAO_DAVINCEREBROTHERS)
        projeto_src = pasta / NOME_ARQUIVO_PROJETO_VERSAO_DAVINCEREBROTHERS
        if projeto_src.is_file():
            shutil.copy2(projeto_src, projeto_tmp)
        wavs_src = pasta / NOME_PASTA_AUDIO_VERSAO_DAVINCEREBROTHERS
        if wavs_src.is_dir():
            shutil.copytree(wavs_src, audio_tmp)

        _trocar_por_staging_guardando_o_atual_de_lado_davincerebrothers(
            [
                (exportacoes, exportacoes_tmp),
                (projeto_vivo, projeto_tmp),
                (audio_vivo, audio_tmp),
            ]
        )
    except Exception as exc:
        raise ErroVersaoVideoProjetoDavincerebrothers(
            f"Falha ao restaurar a versão {versao_id}; o atual não foi alterado."
        ) from exc
    finally:
        _limpar_staging_working_set()

    manifesto["versao_atual_id"] = versao_id
    _gravar_manifesto_bruto_davincerebrothers(pasta_projeto, manifesto)
    atual_id, versoes = listar_versoes_video_projeto_davincerebrothers(pasta_projeto)
    return {"atual_id": atual_id, "versoes": [m.para_dict() for m in versoes]}
