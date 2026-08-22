"""I3/I4: `gerando` órfão não pode travar o projeto e mutação concorrente é recusada."""

import asyncio
import json

import pytest
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_estado_geracao_video_projeto_davincerebrothers import (
    gravar_estado_geracao_davincerebrothers,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    projeto_para_dict_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    pasta_do_projeto_davincerebrothers,
)
from davincerebrothers_backend.modulo_supervisao_tarefas_geracao_video_projeto_davincerebrothers import (
    cancelar_e_esquecer_tarefas_geracao_video_davincerebrothers,
    registrar_tarefa_geracao_video_projeto_davincerebrothers,
)


@pytest.fixture
def registro_de_tarefas_limpo():
    cancelar_e_esquecer_tarefas_geracao_video_davincerebrothers()
    yield
    cancelar_e_esquecer_tarefas_geracao_video_davincerebrothers()


def _criar_projeto_marcado_como_gerando(data_dir, cliente: TestClient) -> tuple[str, object]:
    projeto_id = cliente.post("/api/projetos", json={"titulo": "Gerando travado"}).json()["id"]
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto_id)
    gravar_estado_geracao_davincerebrothers(
        pasta, {"status": "gerando", "erro": None, "cancelar": False}
    )
    return projeto_id, pasta


def _estado_no_disco(pasta) -> dict:
    return json.loads((pasta / "estado_geracao.json").read_text(encoding="utf-8"))


def _fingir_tarefa_de_geracao_viva(projeto_id: str) -> asyncio.AbstractEventLoop:
    """Task presa num loop parado: nunca conclui, então conta como geração viva."""
    loop = asyncio.new_event_loop()
    tarefa = loop.create_task(asyncio.sleep(3600))
    loop.run_until_complete(asyncio.sleep(0))
    registrar_tarefa_geracao_video_projeto_davincerebrothers(projeto_id, tarefa)
    return loop


def test_get_projeto_destrava_gerando_sem_tarefa_viva(
    data_dir_tmp, registro_de_tarefas_limpo
) -> None:
    cliente = TestClient(app)
    projeto_id, pasta = _criar_projeto_marcado_como_gerando(data_dir_tmp, cliente)

    corpo = cliente.get(f"/api/projetos/{projeto_id}").json()

    assert corpo["geracao"]["status"] == "ocioso"
    assert _estado_no_disco(pasta)["status"] == "ocioso"


def test_cancelar_sem_tarefa_viva_forca_ocioso(data_dir_tmp, registro_de_tarefas_limpo) -> None:
    cliente = TestClient(app)
    projeto_id, pasta = _criar_projeto_marcado_como_gerando(data_dir_tmp, cliente)

    r = cliente.post(f"/api/projetos/{projeto_id}/gerar-video/cancelar")

    assert r.status_code == 200
    assert r.json()["geracao"]["status"] == "ocioso"
    assert _estado_no_disco(pasta)["status"] == "ocioso"
    assert _estado_no_disco(pasta)["cancelar"] is False


def test_cancelar_com_tarefa_viva_apenas_pede_cancelamento(
    data_dir_tmp, registro_de_tarefas_limpo
) -> None:
    cliente = TestClient(app)
    projeto_id, pasta = _criar_projeto_marcado_como_gerando(data_dir_tmp, cliente)
    loop = _fingir_tarefa_de_geracao_viva(projeto_id)
    try:
        r = cliente.post(f"/api/projetos/{projeto_id}/gerar-video/cancelar")
    finally:
        loop.close()

    assert r.status_code == 200
    assert _estado_no_disco(pasta)["status"] == "gerando"
    assert _estado_no_disco(pasta)["cancelar"] is True


def test_startup_da_api_destrava_gerando_de_processo_anterior(
    data_dir_tmp, registro_de_tarefas_limpo
) -> None:
    pasta = None
    with TestClient(app) as cliente:
        _projeto_id, pasta = _criar_projeto_marcado_como_gerando(data_dir_tmp, cliente)
    assert _estado_no_disco(pasta)["status"] == "gerando"

    with TestClient(app):
        pass

    assert _estado_no_disco(pasta)["status"] == "ocioso"


def test_patch_import_e_restaurar_versao_durante_geracao_retornam_409(
    data_dir_tmp, registro_de_tarefas_limpo, tmp_path
) -> None:
    from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
        ler_projeto_json_davincerebrothers,
    )

    cliente = TestClient(app)
    projeto_id, _pasta = _criar_projeto_marcado_como_gerando(data_dir_tmp, cliente)
    corpo = projeto_para_dict_davincerebrothers(
        ler_projeto_json_davincerebrothers(data_dir_tmp, projeto_id)
    )
    loop = _fingir_tarefa_de_geracao_viva(projeto_id)
    try:
        salvar = cliente.patch(f"/api/projetos/{projeto_id}", json=corpo)
        importar = cliente.post(
            f"/api/projetos/{projeto_id}/fontes",
            files={"arquivo": ("qualquer.mp4", b"nao importa", "video/mp4")},
        )
        restaurar = cliente.post(f"/api/projetos/{projeto_id}/versoes/v0001/tornar-atual")
        gerar = cliente.post(f"/api/projetos/{projeto_id}/gerar-video", json=corpo)
    finally:
        loop.close()

    assert salvar.status_code == 409
    assert importar.status_code == 409
    assert restaurar.status_code == 409
    assert gerar.status_code == 400
    assert gerar.json() == {"detail": "Geração já em andamento."}
