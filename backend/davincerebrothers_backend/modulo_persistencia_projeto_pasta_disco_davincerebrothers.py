from __future__ import annotations

import json
import logging
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path

from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    EncodeProjetoDavincerebrothers,
    ProjetoDavincerebrothers,
    projeto_de_dict_davincerebrothers,
    projeto_para_dict_davincerebrothers,
)

NOMES_SUBPASTAS_PROJETO_DAVINCEREBROTHERS = (
    "fontes",
    "audio",
    "cache",
    "versoes",
    "exportacoes",
)

_log = logging.getLogger(__name__)


def _agora_utc_iso_davincerebrothers() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _projeto_id_e_valido_davincerebrothers(projeto_id: str) -> bool:
    try:
        uuid.UUID(str(projeto_id))
    except (ValueError, TypeError, AttributeError):
        return False
    return True


def _pasta_do_projeto_davincerebrothers(data_dir: Path, projeto_id: str) -> Path:
    return data_dir / "projetos" / projeto_id


def _gravar_projeto_json_davincerebrothers(pasta_projeto: Path, projeto: ProjetoDavincerebrothers) -> None:
    caminho = pasta_projeto / "projeto.json"
    caminho.write_text(
        json.dumps(projeto_para_dict_davincerebrothers(projeto), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def gravar_projeto_json_davincerebrothers(pasta_projeto: Path, projeto: ProjetoDavincerebrothers) -> None:
    _gravar_projeto_json_davincerebrothers(pasta_projeto, projeto)


def pasta_do_projeto_davincerebrothers(data_dir: Path, projeto_id: str) -> Path:
    return _pasta_do_projeto_davincerebrothers(data_dir, projeto_id)


def criar_projeto_vazio_davincerebrothers(*, data_dir: Path, titulo: str) -> ProjetoDavincerebrothers:
    agora = _agora_utc_iso_davincerebrothers()
    projeto = ProjetoDavincerebrothers(
        versao_schema=1,
        id=str(uuid.uuid4()),
        titulo=titulo,
        criado_em=agora,
        atualizado_em=agora,
        encode=EncodeProjetoDavincerebrothers(),
        cues=[],
    )
    pasta = _pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    pasta.mkdir(parents=True, exist_ok=True)
    for nome in NOMES_SUBPASTAS_PROJETO_DAVINCEREBROTHERS:
        (pasta / nome).mkdir(exist_ok=True)
    _gravar_projeto_json_davincerebrothers(pasta, projeto)
    return projeto


def ler_projeto_json_davincerebrothers(data_dir: Path, projeto_id: str) -> ProjetoDavincerebrothers:
    if not _projeto_id_e_valido_davincerebrothers(projeto_id):
        raise FileNotFoundError(projeto_id)
    caminho = _pasta_do_projeto_davincerebrothers(data_dir, projeto_id) / "projeto.json"
    if not caminho.is_file():
        raise FileNotFoundError(projeto_id)
    return projeto_de_dict_davincerebrothers(json.loads(caminho.read_text(encoding="utf-8")))


def listar_projetos_davincerebrothers(data_dir: Path) -> list[ProjetoDavincerebrothers]:
    """Um `projeto.json` ilegível é ignorado: não pode esconder todos os outros projetos."""
    raiz = data_dir / "projetos"
    if not raiz.is_dir():
        return []
    projetos: list[ProjetoDavincerebrothers] = []
    for pasta in raiz.iterdir():
        caminho = pasta / "projeto.json"
        if not (pasta.is_dir() and caminho.is_file()):
            continue
        try:
            dados = json.loads(caminho.read_text(encoding="utf-8"))
            projetos.append(projeto_de_dict_davincerebrothers(dados))
        except (OSError, json.JSONDecodeError, KeyError, TypeError, ValueError):
            _log.warning("Ignorando projeto ilegível em %s", pasta.name, exc_info=True)
    projetos.sort(key=lambda item: item.atualizado_em, reverse=True)
    return projetos


def apagar_projeto_davincerebrothers(data_dir: Path, projeto_id: str) -> None:
    if not _projeto_id_e_valido_davincerebrothers(projeto_id):
        raise FileNotFoundError(projeto_id)
    pasta = _pasta_do_projeto_davincerebrothers(data_dir, projeto_id)
    if not (pasta / "projeto.json").is_file():
        raise FileNotFoundError(projeto_id)
    shutil.rmtree(pasta)
