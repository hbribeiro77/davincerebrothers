from __future__ import annotations

import asyncio
import mimetypes
import shutil
import tempfile
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, RedirectResponse
from pydantic import BaseModel
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    ffmpeg_esta_disponivel_davincerebrothers,
    obter_diretorio_dados_davincerebrothers,
    obter_diretorio_frontend_dist_davincerebrothers,
)
from davincerebrothers_backend.modulo_baixar_video_youtube_via_yt_dlp_davincerebrothers import (
    ErroDownloadYoutubeDavincerebrothers,
    baixar_video_youtube_para_arquivo_davincerebrothers,
    montar_nome_original_fonte_youtube_davincerebrothers,
    yt_dlp_esta_disponivel_davincerebrothers,
)
from davincerebrothers_backend.modulo_extrair_wav_janela_fonte_cue_davincerebrothers import (
    extrair_wav_da_janela_fonte_davincerebrothers,
    stderr_indica_video_sem_audio_davincerebrothers,
)
from davincerebrothers_backend.modulo_validar_url_video_youtube_importar_fonte_davincerebrothers import (
    ErroUrlVideoYoutubeDavincerebrothers,
    validar_e_normalizar_url_video_youtube_davincerebrothers,
)
from davincerebrothers_backend.modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers import (
    ErroFfmpegDavincerebrothers,
)
from davincerebrothers_backend.modulo_gerar_vtt_derivado_cues_projeto_davincerebrothers import (
    NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
    ProjetoDavincerebrothers,
    projeto_para_dict_davincerebrothers,
)
from davincerebrothers_backend.modulo_modelos_corpos_requisicao_salvar_e_gerar_projeto_davincerebrothers import (
    CorpoSalvarOuGerarProjetoDavincerebrothers,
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
from davincerebrothers_backend.modulo_estado_geracao_video_projeto_davincerebrothers import (
    gravar_estado_geracao_davincerebrothers,
)
from davincerebrothers_backend.modulo_supervisao_tarefas_geracao_video_projeto_davincerebrothers import (
    cancelar_e_esquecer_tarefas_geracao_video_davincerebrothers,
    forcar_cancelamento_e_ocioso_sem_tarefa_viva_davincerebrothers,
    geracao_em_andamento_para_projeto_davincerebrothers,
    ler_estado_geracao_sem_travar_em_gerando_davincerebrothers,
    registrar_tarefa_geracao_video_projeto_davincerebrothers,
    resetar_geracoes_travadas_sem_tarefa_viva_davincerebrothers,
)
from davincerebrothers_backend.modulo_ffmpeg_montar_video_por_segmentos_retarget_audio_davincerebrothers import (
    NOME_ARQUIVO_VIDEO_EXPORTACAO_MP4_DAVINCEREBROTHERS,
)
from davincerebrothers_backend.modulo_persistencia_projeto_pasta_disco_davincerebrothers import (
    apagar_projeto_davincerebrothers,
    criar_projeto_vazio_davincerebrothers,
    gravar_projeto_json_davincerebrothers,
    ler_projeto_json_davincerebrothers,
    listar_projetos_davincerebrothers,
    pasta_do_projeto_davincerebrothers,
)
from davincerebrothers_backend.modulo_persistencia_versoes_video_projeto_davincerebrothers import (
    ErroVersaoVideoProjetoDavincerebrothers,
    listar_versoes_video_projeto_davincerebrothers,
    ler_versao_atual_id_davincerebrothers,
    tornar_versao_video_projeto_atual_davincerebrothers,
)
from davincerebrothers_backend.modulo_pipeline_gerar_video_projeto_davincerebrothers import (
    ErroValidacaoGeracaoVideoDavincerebrothers,
    gerar_video_projeto_davincerebrothers,
    persistir_projeto_como_patch_davincerebrothers,
    validar_projeto_pronto_para_gerar_davincerebrothers,
)
from davincerebrothers_backend.modulo_sessao_senha_compartilhada_davincerebrothers import (
    NOME_COOKIE_SESSAO_DAVINCEREBROTHERS,
    VALIDADE_SESSAO_SEGUNDOS_DAVINCEREBROTHERS,
    caminho_esta_liberado_sem_sessao_davincerebrothers,
    cookie_sessao_deve_ser_secure_davincerebrothers,
    emitir_valor_cookie_sessao_davincerebrothers,
    senha_acesso_esta_exigida_davincerebrothers,
    senha_bate_com_configurada_davincerebrothers,
    valor_cookie_sessao_e_valido_davincerebrothers,
)

EXTENSOES_VIDEO_DAVINCEREBROTHERS = {".mp4", ".webm", ".mkv", ".mov"}
TETO_UPLOAD_BYTES_DAVINCEREBROTHERS = 2 * 1024**3
MENSAGEM_FFMPEG_AUSENTE_DAVINCEREBROTHERS = "ffmpeg/ffprobe não encontrados no PATH."
MENSAGEM_FRONTEND_DIST_AUSENTE_DAVINCEREBROTHERS = (
    "frontend/dist não encontrado. No frontend, rode: npm install && npm run build"
)


class MiddlewareSenhaAcessoDavincerebrothers(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if not senha_acesso_esta_exigida_davincerebrothers():
            return await call_next(request)
        caminho = request.url.path
        if caminho_esta_liberado_sem_sessao_davincerebrothers(request.method, caminho):
            return await call_next(request)
        if valor_cookie_sessao_e_valido_davincerebrothers(
            request.cookies.get(NOME_COOKIE_SESSAO_DAVINCEREBROTHERS)
        ):
            return await call_next(request)
        if caminho.startswith("/api/"):
            return JSONResponse({"detail": "Não autenticado."}, status_code=401)
        return RedirectResponse(url="/entrar", status_code=302)


@asynccontextmanager
async def _ciclo_de_vida_api_davincerebrothers(_app: FastAPI) -> AsyncIterator[None]:
    resetar_geracoes_travadas_sem_tarefa_viva_davincerebrothers(
        obter_diretorio_dados_davincerebrothers()
    )
    yield
    cancelar_e_esquecer_tarefas_geracao_video_davincerebrothers()


app = FastAPI(title="Davincerebrothers", lifespan=_ciclo_de_vida_api_davincerebrothers)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3070", "http://127.0.0.1:3070"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(MiddlewareSenhaAcessoDavincerebrothers)


class PedidoCriarProjetoDavincerebrothers(BaseModel):
    titulo: str


class PedidoSessaoAcessoDavincerebrothers(BaseModel):
    senha: str


class PedidoImportarFonteYoutubeDavincerebrothers(BaseModel):
    url: str
    criar_cue: bool = True


def _gravar_cookie_sessao_davincerebrothers(resposta: Response, valor: str) -> None:
    resposta.set_cookie(
        key=NOME_COOKIE_SESSAO_DAVINCEREBROTHERS,
        value=valor,
        httponly=True,
        samesite="lax",
        path="/",
        secure=cookie_sessao_deve_ser_secure_davincerebrothers(),
        max_age=VALIDADE_SESSAO_SEGUNDOS_DAVINCEREBROTHERS,
    )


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
        "geracao": ler_estado_geracao_sem_travar_em_gerando_davincerebrothers(pasta, projeto.id),
        "versao_atual_id": ler_versao_atual_id_davincerebrothers(pasta),
    }


def _recusar_se_geracao_em_andamento_davincerebrothers(pasta_projeto: Path, projeto_id: str) -> None:
    """A geração lê e reescreve `projeto.json` e os WAVs; mutação concorrente os corromperia."""
    if geracao_em_andamento_para_projeto_davincerebrothers(pasta_projeto, projeto_id):
        raise HTTPException(
            status_code=409,
            detail="Geração de vídeo em andamento; aguarde ou cancele antes de alterar o projeto.",
        )


async def _persistir_projeto_ou_400_davincerebrothers(
    *,
    pasta_projeto: Path,
    projeto: ProjetoDavincerebrothers,
    cues_antigas: list[CueProjetoDavincerebrothers],
) -> ProjetoDavincerebrothers:
    try:
        return await persistir_projeto_como_patch_davincerebrothers(
            pasta_projeto=pasta_projeto,
            projeto=projeto,
            cues_antigas=cues_antigas,
        )
    except ErroValidacaoGeracaoVideoDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ErroFonteMidiaDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ErroFfmpegDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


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


async def _finalizar_fonte_video_gravada_davincerebrothers(
    *,
    data_dir: Path,
    projeto: ProjetoDavincerebrothers,
    pasta: Path,
    pasta_fontes: Path,
    item,
    destino: Path,
    tamanho: int,
    criar_cue: bool,
) -> Path | None:
    duracao = await obter_duracao_video_segundos_via_ffprobe_davincerebrothers(destino)
    if duracao <= 0:
        raise HTTPException(status_code=400, detail="Não foi possível obter a duração do vídeo.")
    item = confirmar_item_fonte_no_manifesto_davincerebrothers(
        pasta_fontes=pasta_fontes,
        item=item,
        tamanho_bytes=tamanho,
        duracao_segundos=duracao,
    )
    if not criar_cue:
        return None
    cue_id = str(uuid.uuid4())
    caminho_wav = caminho_wav_da_cue_davincerebrothers(pasta, cue_id)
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
    return caminho_wav if caminho_wav.is_file() else None


@app.get("/api/saude")
def api_saude_davincerebrothers() -> dict:
    return {
        "ok": True,
        "ffmpeg": ffmpeg_esta_disponivel_davincerebrothers(),
        "senha_exigida": senha_acesso_esta_exigida_davincerebrothers(),
    }


@app.post("/api/sessao", status_code=204)
def api_entrar_sessao_davincerebrothers(pedido: PedidoSessaoAcessoDavincerebrothers) -> Response:
    if not senha_acesso_esta_exigida_davincerebrothers():
        raise HTTPException(status_code=404, detail="Senha de acesso não está configurada.")
    if not senha_bate_com_configurada_davincerebrothers(pedido.senha):
        raise HTTPException(status_code=401, detail="Senha inválida.")
    resposta = Response(status_code=204)
    _gravar_cookie_sessao_davincerebrothers(resposta, emitir_valor_cookie_sessao_davincerebrothers())
    return resposta


@app.delete("/api/sessao", status_code=204)
def api_sair_sessao_davincerebrothers() -> Response:
    resposta = Response(status_code=204)
    resposta.delete_cookie(NOME_COOKIE_SESSAO_DAVINCEREBROTHERS, path="/")
    return resposta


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


def _aplicar_corpo_no_projeto_davincerebrothers(
    projeto: ProjetoDavincerebrothers,
    corpo: CorpoSalvarOuGerarProjetoDavincerebrothers,
) -> None:
    if corpo.titulo_foi_enviado_davincerebrothers():
        titulo = (corpo.titulo or "").strip()
        if not titulo:
            raise HTTPException(status_code=400, detail="Título obrigatório.")
        projeto.titulo = titulo
    if corpo.encode is not None:
        projeto.encode = corpo.encode.mesclar_com_encode_atual_davincerebrothers(projeto.encode)
    if corpo.cues_foram_enviadas_davincerebrothers():
        projeto.cues = corpo.cues_do_projeto_davincerebrothers()


@app.patch("/api/projetos/{projeto_id}")
async def api_salvar_projeto_davincerebrothers(
    projeto_id: str,
    corpo: CorpoSalvarOuGerarProjetoDavincerebrothers,
) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()

    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    _recusar_se_geracao_em_andamento_davincerebrothers(pasta, projeto.id)
    cues_antigas = list(projeto.cues)
    _aplicar_corpo_no_projeto_davincerebrothers(projeto, corpo)
    projeto = await _persistir_projeto_ou_400_davincerebrothers(
        pasta_projeto=pasta,
        projeto=projeto,
        cues_antigas=cues_antigas,
    )
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


@app.get("/api/projetos/{projeto_id}/exportacoes/legendas")
def api_obter_legendas_exportacao_davincerebrothers(projeto_id: str) -> FileResponse:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    caminho = (
        pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
        / "exportacoes"
        / NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS
    )
    if not caminho.is_file():
        raise HTTPException(status_code=404, detail="Legendas não encontradas.")
    return FileResponse(path=caminho, media_type="text/vtt")


@app.get("/api/projetos/{projeto_id}/exportacoes/video")
def api_obter_video_exportacao_davincerebrothers(projeto_id: str) -> FileResponse:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    caminho = (
        pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
        / "exportacoes"
        / NOME_ARQUIVO_VIDEO_EXPORTACAO_MP4_DAVINCEREBROTHERS
    )
    if not caminho.is_file():
        raise HTTPException(status_code=404, detail="Vídeo não encontrado.")
    return FileResponse(path=caminho, media_type="video/mp4", filename="video.mp4")


@app.post("/api/projetos/{projeto_id}/gerar-video")
async def api_gerar_video_projeto_davincerebrothers(
    projeto_id: str,
    corpo: CorpoSalvarOuGerarProjetoDavincerebrothers,
) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    if not ffmpeg_esta_disponivel_davincerebrothers():
        raise HTTPException(status_code=400, detail=MENSAGEM_FFMPEG_AUSENTE_DAVINCEREBROTHERS)

    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    if geracao_em_andamento_para_projeto_davincerebrothers(pasta, projeto.id):
        raise HTTPException(status_code=400, detail="Geração já em andamento.")

    cues_antigas = list(projeto.cues)
    _aplicar_corpo_no_projeto_davincerebrothers(projeto, corpo)
    projeto = await _persistir_projeto_ou_400_davincerebrothers(
        pasta_projeto=pasta,
        projeto=projeto,
        cues_antigas=cues_antigas,
    )
    try:
        validar_projeto_pronto_para_gerar_davincerebrothers(pasta, projeto)
    except ErroValidacaoGeracaoVideoDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    gravar_estado_geracao_davincerebrothers(
        pasta,
        {"status": "gerando", "erro": None, "cancelar": False},
    )
    registrar_tarefa_geracao_video_projeto_davincerebrothers(
        projeto.id,
        asyncio.create_task(
            gerar_video_projeto_davincerebrothers(
                data_dir=data_dir,
                projeto_id=projeto.id,
                projeto=projeto,
            )
        ),
    )
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


@app.post("/api/projetos/{projeto_id}/gerar-video/cancelar")
def api_cancelar_geracao_video_projeto_davincerebrothers(projeto_id: str) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    forcar_cancelamento_e_ocioso_sem_tarefa_viva_davincerebrothers(pasta, projeto.id)
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


@app.get("/api/projetos/{projeto_id}/versoes")
def api_listar_versoes_video_projeto_davincerebrothers(projeto_id: str) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    atual_id, versoes = listar_versoes_video_projeto_davincerebrothers(
        pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    )
    return {"atual_id": atual_id, "versoes": [item.para_dict() for item in versoes]}


@app.post("/api/projetos/{projeto_id}/versoes/{versao_id}/tornar-atual")
def api_tornar_versao_video_atual_davincerebrothers(projeto_id: str, versao_id: str) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    _recusar_se_geracao_em_andamento_davincerebrothers(pasta, projeto.id)
    try:
        return tornar_versao_video_projeto_atual_davincerebrothers(
            pasta_projeto=pasta,
            versao_id=versao_id,
        )
    except ErroVersaoVideoProjetoDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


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
    criar_cue: bool = Query(True),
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
    _recusar_se_geracao_em_andamento_davincerebrothers(pasta, projeto.id)
    pasta_fontes = pasta / "fontes"
    item, destino = alocar_destino_nova_fonte_davincerebrothers(
        pasta_fontes=pasta_fontes,
        nome_original=nome_original,
        extensao_com_ponto=extensao,
    )
    caminho_wav: Path | None = None
    try:
        tamanho = await _gravar_upload_com_teto_davincerebrothers(arquivo, destino)
        caminho_wav = await _finalizar_fonte_video_gravada_davincerebrothers(
            data_dir=data_dir,
            projeto=projeto,
            pasta=pasta,
            pasta_fontes=pasta_fontes,
            item=item,
            destino=destino,
            tamanho=tamanho,
            criar_cue=criar_cue,
        )
    except Exception:
        remover_item_fonte_davincerebrothers(pasta_fontes, item.id)
        if destino.is_file():
            destino.unlink()
        if caminho_wav is not None and caminho_wav.is_file():
            caminho_wav.unlink()
        raise
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


@app.post("/api/projetos/{projeto_id}/fontes/youtube")
async def api_importar_fonte_youtube_davincerebrothers(
    projeto_id: str,
    pedido: PedidoImportarFonteYoutubeDavincerebrothers,
) -> dict:
    try:
        url = validar_e_normalizar_url_video_youtube_davincerebrothers(pedido.url)
    except ErroUrlVideoYoutubeDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not yt_dlp_esta_disponivel_davincerebrothers():
        raise HTTPException(
            status_code=400,
            detail="yt-dlp não encontrado. Instale com: python -m pip install yt-dlp",
        )
    if not ffmpeg_esta_disponivel_davincerebrothers():
        raise HTTPException(status_code=400, detail=MENSAGEM_FFMPEG_AUSENTE_DAVINCEREBROTHERS)
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    _recusar_se_geracao_em_andamento_davincerebrothers(pasta, projeto.id)
    pasta_fontes = pasta / "fontes"
    item = None
    destino: Path | None = None
    caminho_wav: Path | None = None
    try:
        with tempfile.TemporaryDirectory(prefix="yt_import_") as tmp:
            baixado, titulo = await baixar_video_youtube_para_arquivo_davincerebrothers(
                url,
                Path(tmp),
            )
            extensao = baixado.suffix.lower()
            if extensao not in EXTENSOES_VIDEO_DAVINCEREBROTHERS:
                raise HTTPException(status_code=400, detail="Extensão de vídeo não suportada.")
            nome_original = montar_nome_original_fonte_youtube_davincerebrothers(titulo, extensao)
            item, destino = alocar_destino_nova_fonte_davincerebrothers(
                pasta_fontes=pasta_fontes,
                nome_original=nome_original,
                extensao_com_ponto=extensao,
            )
            shutil.copy2(baixado, destino)
            caminho_wav = await _finalizar_fonte_video_gravada_davincerebrothers(
                data_dir=data_dir,
                projeto=projeto,
                pasta=pasta,
                pasta_fontes=pasta_fontes,
                item=item,
                destino=destino,
                tamanho=destino.stat().st_size,
                criar_cue=pedido.criar_cue,
            )
    except ErroDownloadYoutubeDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        if item is not None:
            remover_item_fonte_davincerebrothers(pasta_fontes, item.id)
        if destino is not None and destino.is_file():
            destino.unlink()
        if caminho_wav is not None and caminho_wav.is_file():
            caminho_wav.unlink()
        raise
    except Exception:
        if item is not None:
            remover_item_fonte_davincerebrothers(pasta_fontes, item.id)
        if destino is not None and destino.is_file():
            destino.unlink()
        if caminho_wav is not None and caminho_wav.is_file():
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


@app.delete("/api/projetos/{projeto_id}/fontes/{id_fonte}")
def api_apagar_fonte_davincerebrothers(projeto_id: str, id_fonte: str) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    _recusar_se_geracao_em_andamento_davincerebrothers(pasta, projeto.id)
    pasta_fontes = pasta / "fontes"
    id_limpo = (id_fonte or "").strip()
    itens = listar_itens_fontes_davincerebrothers(pasta_fontes)
    if not any(item.id == id_limpo for item in itens):
        raise HTTPException(status_code=404, detail="Fonte não encontrada.")
    if any(cue.id_fonte_video == id_limpo for cue in projeto.cues):
        raise HTTPException(
            status_code=409,
            detail="Esta mídia ainda é usada por uma cue. Troque a fonte da cue antes de excluir.",
        )
    remover_item_fonte_davincerebrothers(pasta_fontes, id_limpo)
    return _corpo_projeto_com_fontes_davincerebrothers(data_dir, projeto)


@app.get("/{caminho_spa:path}")
def api_spa_frontend_build_davincerebrothers(caminho_spa: str):
    dist = obter_diretorio_frontend_dist_davincerebrothers()
    if not dist.is_dir():
        return PlainTextResponse(MENSAGEM_FRONTEND_DIST_AUSENTE_DAVINCEREBROTHERS, status_code=503)
    if caminho_spa:
        candidato = (dist / caminho_spa).resolve()
        try:
            candidato.relative_to(dist.resolve())
        except ValueError:
            raise HTTPException(status_code=404, detail="Arquivo não encontrado.")
        if candidato.is_file():
            sufixo = candidato.suffix.lower()
            tipo, _ = mimetypes.guess_type(str(candidato))
            if sufixo == ".js":
                tipo = "application/javascript"
            elif sufixo == ".css":
                tipo = "text/css"
            return FileResponse(path=candidato, media_type=tipo or "application/octet-stream")
        if Path(caminho_spa).suffix:
            raise HTTPException(status_code=404, detail="Arquivo estático não encontrado.")
    indice = dist / "index.html"
    if indice.is_file():
        return FileResponse(
            path=indice,
            media_type="text/html; charset=utf-8",
            headers={"Cache-Control": "no-store"},
        )
    return PlainTextResponse(MENSAGEM_FRONTEND_DIST_AUSENTE_DAVINCEREBROTHERS, status_code=503)
