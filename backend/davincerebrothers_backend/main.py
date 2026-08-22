from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    ffmpeg_esta_disponivel_davincerebrothers,
)

app = FastAPI(title="Davincerebrothers")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3070", "http://127.0.0.1:3070"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/saude")
def api_saude_davincerebrothers() -> dict:
    return {"ok": True, "ffmpeg": ffmpeg_esta_disponivel_davincerebrothers()}
