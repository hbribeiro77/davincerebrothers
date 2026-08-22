import json

from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_dados_davincerebrothers,
)


def test_criar_projeto_grava_pasta_e_projeto_json(data_dir_tmp) -> None:
    cliente = TestClient(app)
    r = cliente.post("/api/projetos", json={"titulo": "Tutorial do portal"})
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["titulo"] == "Tutorial do portal"
    assert corpo["versao_schema"] == 1
    assert corpo["cues"] == []
    assert corpo["encode"] == {"largura": 1920, "altura": 1080, "fps": 30}
    pasta = obter_diretorio_dados_davincerebrothers() / "projetos" / corpo["id"]
    assert (pasta / "projeto.json").is_file()
    gravado = json.loads((pasta / "projeto.json").read_text(encoding="utf-8"))
    assert gravado["id"] == corpo["id"]


def test_listar_obter_e_apagar_projeto(data_dir_tmp) -> None:
    cliente = TestClient(app)
    criado = cliente.post("/api/projetos", json={"titulo": "A"}).json()
    lista = cliente.get("/api/projetos").json()
    assert any(p["id"] == criado["id"] for p in lista["projetos"])
    um = cliente.get(f"/api/projetos/{criado['id']}")
    assert um.status_code == 200
    assert um.json()["titulo"] == "A"
    apagado = cliente.delete(f"/api/projetos/{criado['id']}")
    assert apagado.status_code == 200
    assert cliente.get(f"/api/projetos/{criado['id']}").status_code == 404


def test_titulo_vazio_retorna_400(data_dir_tmp) -> None:
    cliente = TestClient(app)
    r = cliente.post("/api/projetos", json={"titulo": "   "})
    assert r.status_code == 400
    assert r.json() == {"detail": "Título obrigatório."}


def test_obter_id_invalido_ou_pasta_sem_json_retorna_404(data_dir_tmp) -> None:
    cliente = TestClient(app)
    invalido = cliente.get("/api/projetos/nao-e-uuid")
    assert invalido.status_code == 404
    assert invalido.json() == {"detail": "Projeto não encontrado."}
    pasta_sem_json = obter_diretorio_dados_davincerebrothers() / "projetos" / "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
    pasta_sem_json.mkdir(parents=True)
    sem_json = cliente.get(f"/api/projetos/{pasta_sem_json.name}")
    assert sem_json.status_code == 404
    assert sem_json.json() == {"detail": "Projeto não encontrado."}


def test_listar_ignora_projeto_json_corrompido_e_devolve_os_demais(data_dir_tmp) -> None:
    cliente = TestClient(app)
    bom = cliente.post("/api/projetos", json={"titulo": "Íntegro"}).json()
    quebrado = cliente.post("/api/projetos", json={"titulo": "Truncado"}).json()
    caminho = obter_diretorio_dados_davincerebrothers() / "projetos" / quebrado["id"] / "projeto.json"
    caminho.write_text('{"versao_schema": 1, "id": "trun', encoding="utf-8")
    sem_campos = cliente.post("/api/projetos", json={"titulo": "Sem campos"}).json()
    (obter_diretorio_dados_davincerebrothers() / "projetos" / sem_campos["id"] / "projeto.json").write_text(
        '{"titulo": "só o título"}', encoding="utf-8"
    )

    r = cliente.get("/api/projetos")

    assert r.status_code == 200
    ids = [p["id"] for p in r.json()["projetos"]]
    assert bom["id"] in ids
    assert quebrado["id"] not in ids
    assert sem_campos["id"] not in ids


def test_criar_projeto_cria_subpastas_e_lista_por_atualizado_em_desc(data_dir_tmp) -> None:
    from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
        criar_projeto_vazio_davincerebrothers,
        listar_projetos_davincerebrothers,
    )

    cliente = TestClient(app)
    r = cliente.post("/api/projetos", json={"titulo": "Com pastas"})
    assert r.status_code == 200
    pasta = obter_diretorio_dados_davincerebrothers() / "projetos" / r.json()["id"]
    for nome in ("fontes", "audio", "cache", "versoes", "exportacoes"):
        assert (pasta / nome).is_dir()

    antigo = criar_projeto_vazio_davincerebrothers(data_dir=data_dir_tmp, titulo="Antigo")
    novo = criar_projeto_vazio_davincerebrothers(data_dir=data_dir_tmp, titulo="Novo")
    for projeto, quando in (
        (antigo, "2020-01-01T00:00:00Z"),
        (novo, "2026-01-01T00:00:00Z"),
    ):
        caminho = data_dir_tmp / "projetos" / projeto.id / "projeto.json"
        dados = json.loads(caminho.read_text(encoding="utf-8"))
        dados["atualizado_em"] = quando
        caminho.write_text(json.dumps(dados), encoding="utf-8")
    ids = [p.id for p in listar_projetos_davincerebrothers(data_dir_tmp)]
    assert ids.index(novo.id) < ids.index(antigo.id)
