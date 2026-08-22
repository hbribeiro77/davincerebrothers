from __future__ import annotations

import mimetypes
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    ffmpeg_esta_disponivel_davincerebrothers,
    obter_diretorio_dados_davincerebrothers,
)
from davincerebrothers_backend.modulo_extrair_wav_janela_fonte_cue_davincerebrothers import (
    extrair_wav_da_janela_fonte_davincerebrothers,
    stderr_indica_video_sem_audio_davincerebrothers,
)
from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
    ErroFfmpegDavincerebrothers,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
    ProjetoDavincerebrothers,
    projeto_para_dict_davincerebrothers,
)
from davincerebrothers_backend.modulo_obter_duracao_midia_segundos_via_ffprobe_davincerebrothers import (
    obter_duracao_video_segundos_via_ffprobe_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_fontes_midia_projeto_davincerebrothers import (
    ErroFonteMidiaDavincerebrothers,
    alocar_destino_nova_fonte_davincerebrothers,
    caminho_wav_da_cue_davincerebrothers,
    confirmar_item_fonte_no_manifesto_davincerebrothers,
    item_fonte_para_dict_davincerebrothers,
    listar_itens_fontes_davincerebrothers,
    remover_item_fonte_davincerebrothers,
    resolver_caminho_arquivo_fonte_por_id_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    apagar_projeto_davincerebrothers,
    criar_projeto_vazio_davincerebrothers,
    gravar_projeto_json_davincerebrothers,
    ler_projeto_json_davincerebrothers,
    listar_projetos_davincerebrothers,
    pasta_do_projeto_davincerebrothers,
)

EXTENSOES_VIDEO_DAVINCEREBROTHERS = {".mp4", ".webm", ".mkv", ".mov"}
TETO_UPLOAD_BYTES_DAVINCEREBROTHERS = 2 * 1024**3
MENSAGEM_FFMPEG_AUSENTE_DAVINCEREBROTHERS = "ffmpeg/ffprobe não encontrados no PATH."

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


def _agora_utc_iso_davincerebrothers() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _corpo_projeto_com_fontes_davincerebrothers(data_dir: Path, projeto: ProjetoDavincerebrothers) -> dict:
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    fontes = listar_itens_fontes_davincerebrothers(pasta / "fontes")
    return {
        **projeto_para_dict_davincerebrothers(projeto),
        "fontes": [item_fonte_para_dict_davincerebrothers(item) for item in fontes],
        "ffmpeg_disponivel": ffmpeg_esta_disponivel_davincerebrothers(),
    }


async def _gravar_upload_com_teto_davincerebrothers(arquivo: UploadFile, destino: Path) -> int:
    escrito = 0
    destino.parent.mkdir(parents=True, exist_ok=True)
    try:
        with destino.open("wb") as saida:
            while True:
                pedaco = await arquivo.read(1024 * 1024)
                if not pedaco:
                    break
                escrito += len(pedaco)
                if escrito > TETO_UPLOAD_BYTES_DAVINCEREBROTHERS:
                    raise HTTPException(status_code=400, detail="Arquivo excede o limite de 2 GiB.")
                saida.write(pedaco)
    except Exception:
        if destino.is_file():
            destino.unlink()
        raise
    return escrito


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
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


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


@app.post("/api/projetos/{projeto_id}/fontes")
async def api_importar_fonte_davincerebrothers(
    projeto_id: str,
    arquivo: UploadFile = File(...),
) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()

    nome_original = Path(arquivo.filename or "").name
    extensao = Path(nome_original).suffix.lower()
    if extensao not in EXTENSOES_VIDEO_DAVINCEREBROTHERS:
        raise HTTPException(status_code=400, detail="Extensão de vídeo não suportada.")
    if not ffmpeg_esta_disponivel_davincerebrothers():
        raise HTTPException(status_code=400, detail=MENSAGEM_FFMPEG_AUSENTE_DAVINCEREBROTHERS)

    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    pasta_fontes = pasta / "fontes"
    item, destino = alocar_destino_nova_fonte_davincerebrothers(
        pasta_fontes=pasta_fontes,
        nome_original=nome_original,
        extensao_com_ponto=extensao,
    )
    cue_id = str(uuid.uuid4())
    caminho_wav = caminho_wav_da_cue_davincerebrothers(pasta, cue_id)
    try:
        tamanho = await _gravar_upload_com_teto_davincerebrothers(arquivo, destino)
        duracao = await obter_duracao_video_segundos_via_ffprobe_davincerebrothers(destino)
        if duracao <= 0:
            raise HTTPException(status_code=400, detail="Não foi possível obter a duração do vídeo.")
        item = confirmar_item_fonte_no_manifesto_davincerebrothers(
            pasta_fontes=pasta_fontes,
            item=item,
            tamanho_bytes=tamanho,
            duracao_segundos=duracao,
        )
        audio = "original"
        sem_narracao = False
        try:
            await extrair_wav_da_janela_fonte_davincerebrothers(
                caminho_video=destino,
                inicio=0.0,
                fim=duracao,
                caminho_wav=caminho_wav,
            )
        except ErroFfmpegDavincerebrothers as exc:
            if caminho_wav.is_file():
                caminho_wav.unlink()
            if stderr_indica_video_sem_audio_davincerebrothers(str(exc)):
                audio = "silencio"
                sem_narracao = True
            else:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
        inicio_timeline = projeto.cues[-1].fim_timeline_segundos if projeto.cues else 0.0
        projeto.cues.append(
            CueProjetoDavincerebrothers(
                id=cue_id,
                texto=item.nome_original,
                inicio_timeline_segundos=inicio_timeline,
                fim_timeline_segundos=inicio_timeline + duracao,
                inicio_video_segundos=0.0,
                fim_video_segundos=duracao,
                id_fonte_video=item.id,
                audio=audio,
                voz_tts="",
                texto_tts="",
                sem_narracao=sem_narracao,
            )
        )
        projeto.atualizado_em = _agora_utc_iso_davincerebrothers()
        gravar_projeto_json_davincerebrothers(pasta, projeto)
    except Exception:
        remover_item_fonte_davincerebrothers(pasta_fontes, item.id)
        if destino.is_file():
            destino.unlink()
        if caminho_wav.is_file():
            caminho_wav.unlink()
        raise
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


@app.get("/api/projetos/{projeto_id}/fontes/{id_fonte}")
def api_obter_arquivo_fonte_davincerebrothers(projeto_id: str, id_fonte: str) -> FileResponse:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    try:
        caminho = resolver_caminho_arquivo_fonte_por_id_davincerebrothers(
            pasta_do_projeto_davincerebrothers(data_dir, projeto_id) / "fontes",
            id_fonte,
        )
    except ErroFonteMidiaDavincerebrothers:
        raise HTTPException(status_code=404, detail="Fonte não encontrada.")
    tipo, _ = mimetypes.guess_type(str(caminho))
    return FileResponse(path=caminho, media_type=tipo or "application/octet-stream")
