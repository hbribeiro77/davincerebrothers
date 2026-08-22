"""Liga `estado_geracao.json` às tarefas asyncio vivas para que `gerando` nunca trave o projeto.

Sem isso, um processo que morre no meio da geração (crash, Ctrl+C, `uvicorn --reload`)
deixa o status em `gerando` para sempre e a UI recusa salvar, gerar, baixar e restaurar.
"""

from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from typing import Any

from davincerebrothers_backend.modulo_estado_geracao_video_projeto_davincerebrothers import (
    estado_geracao_padrao_davincerebrothers,
    gravar_estado_geracao_davincerebrothers,
    ler_estado_geracao_davincerebrothers,
    pedir_cancelamento_geracao_davincerebrothers,
)

_log = logging.getLogger(__name__)

_TAREFAS_GERACAO_VIVAS_POR_PROJETO: dict[str, asyncio.Task[Any]] = {}


def registrar_tarefa_geracao_video_projeto_davincerebrothers(
    projeto_id: str,
    tarefa: asyncio.Task[Any],
) -> None:
    """Guarda a task (sem referência o GC pode matá-la) e loga exceções ao terminar."""
    _TAREFAS_GERACAO_VIVAS_POR_PROJETO[projeto_id] = tarefa

    def _ao_terminar(concluida: asyncio.Task[Any]) -> None:
        if _TAREFAS_GERACAO_VIVAS_POR_PROJETO.get(projeto_id) is concluida:
            _TAREFAS_GERACAO_VIVAS_POR_PROJETO.pop(projeto_id, None)
        if concluida.cancelled():
            _log.warning("Geração do projeto %s foi cancelada.", projeto_id)
            return
        erro = concluida.exception()
        if erro is not None:
            _log.error("Geração do projeto %s falhou: %s", projeto_id, erro, exc_info=erro)

    tarefa.add_done_callback(_ao_terminar)


def existe_tarefa_geracao_viva_para_projeto_davincerebrothers(projeto_id: str) -> bool:
    tarefa = _TAREFAS_GERACAO_VIVAS_POR_PROJETO.get(projeto_id)
    if tarefa is None:
        return False
    if tarefa.done():
        _TAREFAS_GERACAO_VIVAS_POR_PROJETO.pop(projeto_id, None)
        return False
    return True


def cancelar_e_esquecer_tarefas_geracao_video_davincerebrothers() -> None:
    """Encerra o registro: um processo que está morrendo não pode alegar tarefa viva."""
    for tarefa in list(_TAREFAS_GERACAO_VIVAS_POR_PROJETO.values()):
        if tarefa.done():
            continue
        try:
            tarefa.cancel()
        except RuntimeError:
            # Loop já fechado: a task não roda mais, esquecê-la basta.
            _log.debug("Task de geração já pertencia a um loop fechado.")
    _TAREFAS_GERACAO_VIVAS_POR_PROJETO.clear()


def ler_estado_geracao_sem_travar_em_gerando_davincerebrothers(
    pasta_projeto: Path,
    projeto_id: str,
) -> dict[str, Any]:
    """Lê o estado tratando `gerando` órfão (sem task viva) como `ocioso` e corrigindo o arquivo."""
    estado = ler_estado_geracao_davincerebrothers(pasta_projeto)
    if estado.get("status") != "gerando":
        return estado
    if existe_tarefa_geracao_viva_para_projeto_davincerebrothers(projeto_id):
        return estado
    _log.warning(
        "Projeto %s estava em 'gerando' sem tarefa viva; voltando para 'ocioso'.", projeto_id
    )
    return gravar_estado_geracao_davincerebrothers(
        pasta_projeto, estado_geracao_padrao_davincerebrothers()
    )


def geracao_em_andamento_para_projeto_davincerebrothers(
    pasta_projeto: Path,
    projeto_id: str,
) -> bool:
    estado = ler_estado_geracao_sem_travar_em_gerando_davincerebrothers(pasta_projeto, projeto_id)
    return estado.get("status") == "gerando"


def resetar_geracoes_travadas_sem_tarefa_viva_davincerebrothers(data_dir: Path) -> list[str]:
    """Varre os projetos no disco e destrava os que ficaram em `gerando` de um processo anterior."""
    raiz = data_dir / "projetos"
    if not raiz.is_dir():
        return []
    destravados: list[str] = []
    for pasta in raiz.iterdir():
        if not pasta.is_dir():
            continue
        try:
            if ler_estado_geracao_davincerebrothers(pasta).get("status") != "gerando":
                continue
            if existe_tarefa_geracao_viva_para_projeto_davincerebrothers(pasta.name):
                continue
            gravar_estado_geracao_davincerebrothers(
                pasta, estado_geracao_padrao_davincerebrothers()
            )
        except OSError:
            _log.warning("Não foi possível destravar o estado de %s", pasta.name, exc_info=True)
            continue
        destravados.append(pasta.name)
    if destravados:
        _log.warning("Estado 'gerando' destravado no início para: %s", ", ".join(destravados))
    return destravados


def forcar_cancelamento_e_ocioso_sem_tarefa_viva_davincerebrothers(
    pasta_projeto: Path,
    projeto_id: str,
) -> dict[str, Any]:
    """Pede cancelamento; sem task viva ninguém consumiria a flag, então zera o status."""
    if existe_tarefa_geracao_viva_para_projeto_davincerebrothers(projeto_id):
        return pedir_cancelamento_geracao_davincerebrothers(pasta_projeto)
    return gravar_estado_geracao_davincerebrothers(
        pasta_projeto, estado_geracao_padrao_davincerebrothers()
    )
