from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    ffmpeg_esta_disponivel_davincerebrothers,
    obter_diretorio_dados_davincerebrothers,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    projeto_para_dict_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    apagar_projeto_davincerebrothers,
    criar_projeto_vazio_davincerebrothers,
    ler_projeto_json_davincerebrothers,
    listar_projetos_davincerebrothers,
)

app = FastAPI(title="Davincerebrothers")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3070", "http://127.0.0.1:3070"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PedidoCriarProjetoDavincerebrothers(BaseModel):
    titulo: str


def _http_projeto_nao_encontrado_davincerebrothers() -> HTTPException:
    return HTTPException(status_code=404, detail="Projeto não encontrado.")


@app.get("/api/saude")
def api_saude_davincerebrothers() -> dict:
    return {"ok": True, "ffmpeg": ffmpeg_esta_disponivel_davincerebrothers()}


@app.post("/api/projetos")
def api_criar_projeto_davincerebrothers(pedido: PedidoCriarProjetoDavincerebrothers) -> dict:
    titulo = pedido.titulo.strip()
    if not titulo:
        raise HTTPException(status_code=400, detail="Título obrigatório.")
    projeto = criar_projeto_vazio_davincerebrothers(
        data_dir=obter_diretorio_dados_davincerebrothers(),
        titulo=titulo,
    )
    return projeto_para_dict_davincerebrothers(projeto)


@app.get("/api/projetos")
def api_listar_projetos_davincerebrothers() -> dict:
    projetos = listar_projetos_davincerebrothers(obter_diretorio_dados_davincerebrothers())
    return {"projetos": [projeto_para_dict_davincerebrothers(item) for item in projetos]}


@app.get("/api/projetos/{projeto_id}")
def api_obter_projeto_davincerebrothers(projeto_id: str) -> dict:
    try:
        projeto = ler_projeto_json_davincerebrothers(
            obter_diretorio_dados_davincerebrothers(),
            projeto_id,
        )
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    return projeto_para_dict_davincerebrothers(projeto)


@app.delete("/api/projetos/{projeto_id}")
def api_apagar_projeto_davincerebrothers(projeto_id: str) -> dict:
    try:
        apagar_projeto_davincerebrothers(
            obter_diretorio_dados_davincerebrothers(),
            projeto_id,
        )
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    return {"ok": True}
