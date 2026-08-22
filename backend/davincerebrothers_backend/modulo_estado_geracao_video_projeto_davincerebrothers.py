"""Estado da geração de MP4 por projeto (ocioso / gerando / falhou + flag cancelar)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

NOME_ARQUIVO_ESTADO_GERACAO_DAVINCEREBROTHERS = "estado_geracao.json"
STATUS_GERACAO_VALIDOS_DAVINCEREBROTHERS = ("ocioso", "gerando", "falhou")


def estado_geracao_padrao_davincerebrothers() -> dict[str, Any]:
    return {"status": "ocioso", "erro": None, "cancelar": False}


def caminho_estado_geracao_davincerebrothers(pasta_projeto: Path) -> Path:
    return pasta_projeto / NOME_ARQUIVO_ESTADO_GERACAO_DAVINCEREBROTHERS


def _normalizar_estado_geracao_davincerebrothers(bruto: object) -> dict[str, Any]:
    if not isinstance(bruto, dict):
        return estado_geracao_padrao_davincerebrothers()
    status = str(bruto.get("status") or "ocioso").strip().lower()
    if status not in STATUS_GERACAO_VALIDOS_DAVINCEREBROTHERS:
        status = "ocioso"
    erro = bruto.get("erro")
    if erro is not None:
        erro = str(erro)
    return {
        "status": status,
        "erro": erro,
        "cancelar": bool(bruto.get("cancelar")),
    }


def ler_estado_geracao_davincerebrothers(pasta_projeto: Path) -> dict[str, Any]:
    caminho = caminho_estado_geracao_davincerebrothers(pasta_projeto)
    if not caminho.is_file():
        return estado_geracao_padrao_davincerebrothers()
    try:
        bruto = json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return estado_geracao_padrao_davincerebrothers()
    return _normalizar_estado_geracao_davincerebrothers(bruto)


def gravar_estado_geracao_davincerebrothers(pasta_projeto: Path, estado: dict[str, Any]) -> dict[str, Any]:
    normalizado = _normalizar_estado_geracao_davincerebrothers(estado)
    pasta_projeto.mkdir(parents=True, exist_ok=True)
    caminho_estado_geracao_davincerebrothers(pasta_projeto).write_text(
        json.dumps(normalizado, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return normalizado


def pedir_cancelamento_geracao_davincerebrothers(pasta_projeto: Path) -> dict[str, Any]:
    estado = ler_estado_geracao_davincerebrothers(pasta_projeto)
    estado["cancelar"] = True
    return gravar_estado_geracao_davincerebrothers(pasta_projeto, estado)
