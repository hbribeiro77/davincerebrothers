from __future__ import annotations

import json
import re
import uuid
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

NOME_ARQUIVO_MANIFESTO_FONTES_DAVINCEREBROTHERS = "manifesto.json"
_RE_ID_FONTE_DAVINCEREBROTHERS = re.compile(r"^m[a-f0-9]{12}$", re.IGNORECASE)
_RE_NOME_ARQUIVO_SEGURO_DAVINCEREBROTHERS = re.compile(r"^[a-zA-Z0-9._-]+$")


class ErroFonteMidiaDavincerebrothers(Exception):
    pass


@dataclass
class ItemFonteMidiaDavincerebrothers:
    id: str
    nome_arquivo: str
    nome_original: str
    criado_em: str
    tamanho_bytes: int
    duracao_segundos: float


def item_fonte_para_dict_davincerebrothers(item: ItemFonteMidiaDavincerebrothers) -> dict:
    return asdict(item)


def caminho_wav_da_cue_davincerebrothers(pasta_projeto: Path, cue_id: str) -> Path:
    return pasta_projeto / "audio" / f"cue_{cue_id}.wav"


def _agora_utc_iso_davincerebrothers() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _caminho_manifesto_fontes_davincerebrothers(pasta_fontes: Path) -> Path:
    return pasta_fontes / NOME_ARQUIVO_MANIFESTO_FONTES_DAVINCEREBROTHERS


def _ler_itens_manifesto_brutos_davincerebrothers(pasta_fontes: Path) -> list[dict[str, Any]]:
    caminho = _caminho_manifesto_fontes_davincerebrothers(pasta_fontes)
    if not caminho.is_file():
        return []
    try:
        raw = json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []
    if not isinstance(raw, dict):
        return []
    lista = raw.get("itens")
    if not isinstance(lista, list):
        return []
    saida: list[dict[str, Any]] = []
    for item in lista:
        if isinstance(item, dict) and str(item.get("id") or "").strip():
            saida.append(item)
    return saida


def _gravar_itens_manifesto_davincerebrothers(pasta_fontes: Path, itens: list[dict[str, Any]]) -> None:
    pasta_fontes.mkdir(parents=True, exist_ok=True)
    payload = {"versao": 1, "itens": itens}
    _caminho_manifesto_fontes_davincerebrothers(pasta_fontes).write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _item_de_dict_fonte_davincerebrothers(
    raw: dict[str, Any], pasta_fontes: Path
) -> ItemFonteMidiaDavincerebrothers | None:
    id_item = str(raw.get("id") or "").strip()
    nome_arquivo = str(raw.get("nome_arquivo") or "").strip()
    if not id_item or not nome_arquivo:
        return None
    if not _RE_ID_FONTE_DAVINCEREBROTHERS.match(id_item):
        return None
    if not _RE_NOME_ARQUIVO_SEGURO_DAVINCEREBROTHERS.match(nome_arquivo):
        return None
    caminho = pasta_fontes / nome_arquivo
    if not caminho.is_file():
        return None
    tamanho = int(raw.get("tamanho_bytes") or 0)
    if tamanho <= 0:
        try:
            tamanho = caminho.stat().st_size
        except OSError:
            tamanho = 0
    try:
        duracao = float(raw.get("duracao_segundos") or 0.0)
    except (TypeError, ValueError):
        duracao = 0.0
    return ItemFonteMidiaDavincerebrothers(
        id=id_item,
        nome_arquivo=nome_arquivo,
        nome_original=str(raw.get("nome_original") or nome_arquivo),
        criado_em=str(raw.get("criado_em") or ""),
        tamanho_bytes=tamanho,
        duracao_segundos=duracao,
    )


def listar_itens_fontes_davincerebrothers(pasta_fontes: Path) -> list[ItemFonteMidiaDavincerebrothers]:
    if not pasta_fontes.is_dir():
        return []
    saida: list[ItemFonteMidiaDavincerebrothers] = []
    for raw in _ler_itens_manifesto_brutos_davincerebrothers(pasta_fontes):
        item = _item_de_dict_fonte_davincerebrothers(raw, pasta_fontes)
        if item is not None:
            saida.append(item)
    return saida


def alocar_destino_nova_fonte_davincerebrothers(
    *,
    pasta_fontes: Path,
    nome_original: str,
    extensao_com_ponto: str,
) -> tuple[ItemFonteMidiaDavincerebrothers, Path]:
    ext = (extensao_com_ponto or ".mp4").lower()
    if not ext.startswith("."):
        ext = f".{ext}"
    id_item = f"m{uuid.uuid4().hex[:12]}"
    nome_arquivo = f"{id_item}{ext}"
    pasta_fontes.mkdir(parents=True, exist_ok=True)
    item = ItemFonteMidiaDavincerebrothers(
        id=id_item,
        nome_arquivo=nome_arquivo,
        nome_original=(nome_original or nome_arquivo).strip() or nome_arquivo,
        criado_em=_agora_utc_iso_davincerebrothers(),
        tamanho_bytes=0,
        duracao_segundos=0.0,
    )
    return item, pasta_fontes / nome_arquivo


def confirmar_item_fonte_no_manifesto_davincerebrothers(
    *,
    pasta_fontes: Path,
    item: ItemFonteMidiaDavincerebrothers,
    tamanho_bytes: int,
    duracao_segundos: float,
) -> ItemFonteMidiaDavincerebrothers:
    confirmado = ItemFonteMidiaDavincerebrothers(
        id=item.id,
        nome_arquivo=item.nome_arquivo,
        nome_original=item.nome_original,
        criado_em=item.criado_em,
        tamanho_bytes=max(0, int(tamanho_bytes)),
        duracao_segundos=float(duracao_segundos),
    )
    itens = _ler_itens_manifesto_brutos_davincerebrothers(pasta_fontes)
    itens = [raw for raw in itens if str(raw.get("id") or "") != confirmado.id]
    itens.append(item_fonte_para_dict_davincerebrothers(confirmado))
    _gravar_itens_manifesto_davincerebrothers(pasta_fontes, itens)
    return confirmado


def resolver_caminho_arquivo_fonte_por_id_davincerebrothers(pasta_fontes: Path, id_fonte: str) -> Path:
    id_limpo = (id_fonte or "").strip()
    if not _RE_ID_FONTE_DAVINCEREBROTHERS.match(id_limpo):
        raise ErroFonteMidiaDavincerebrothers("Identificador de mídia inválido.")
    for item in listar_itens_fontes_davincerebrothers(pasta_fontes):
        if item.id == id_limpo:
            caminho = pasta_fontes / item.nome_arquivo
            if not caminho.is_file():
                raise ErroFonteMidiaDavincerebrothers("Arquivo da mídia não encontrado.")
            return caminho
    raise ErroFonteMidiaDavincerebrothers("Mídia de tela não encontrada.")


def remover_item_fonte_davincerebrothers(pasta_fontes: Path, id_fonte: str) -> None:
    id_limpo = (id_fonte or "").strip()
    itens = _ler_itens_manifesto_brutos_davincerebrothers(pasta_fontes)
    restantes: list[dict[str, Any]] = []
    removido: dict[str, Any] | None = None
    for raw in itens:
        if str(raw.get("id") or "") == id_limpo:
            removido = raw
        else:
            restantes.append(raw)
    nome_arquivo = str((removido or {}).get("nome_arquivo") or "").strip()
    if nome_arquivo and _RE_NOME_ARQUIVO_SEGURO_DAVINCEREBROTHERS.match(nome_arquivo):
        caminho = pasta_fontes / nome_arquivo
        if caminho.is_file():
            caminho.unlink()
    if _caminho_manifesto_fontes_davincerebrothers(pasta_fontes).is_file() or restantes:
        _gravar_itens_manifesto_davincerebrothers(pasta_fontes, restantes)
    for candidato in pasta_fontes.glob(f"{id_limpo}.*"):
        if candidato.is_file():
            candidato.unlink()
