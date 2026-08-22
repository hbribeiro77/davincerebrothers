from __future__ import annotations

import asyncio
import mimetypes
import uuid
from dataclasses import replace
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
from davincerebrothers_backend.modulo_gerar_vtt_derivado_cues_projeto_davincerebrothers import (
    NOME_ARQUIVO_VTT_DERIVADO_EXPORTACAO_DAVINCEREBROTHERS,
    gravar_vtt_derivado_exportacao_davincerebrothers,
)
from davincerebrothers_backend.modulo_modelo_projeto_json_davincerebrothers import (
    CueProjetoDavincerebrothers,
    EncodeProjetoDavincerebrothers,
    ProjetoDavincerebrothers,
    projeto_para_dict_davincerebrothers,
)
from davincerebrothers_backend.modulo_partir_e_empacotar_cues_timeline_projeto_davincerebrothers import (
    empacotar_cues_timeline_sem_gaps_davincerebrothers,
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
    ler_estado_geracao_davincerebrothers,
    pedir_cancelamento_geracao_davincerebrothers,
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
        "geracao": ler_estado_geracao_davincerebrothers(pasta),
        "versao_atual_id": ler_versao_atual_id_davincerebrothers(pasta),
    }


async def _rodar_geracao_video_em_background_davincerebrothers(
    data_dir: Path,
    projeto_id: str,
    projeto: ProjetoDavincerebrothers,
) -> None:
    try:
        await gerar_video_projeto_davincerebrothers(
            data_dir=data_dir,
            projeto_id=projeto_id,
            projeto=projeto,
        )
    except Exception:
        return


def _alinhar_audio_e_sem_narracao_cue_davincerebrothers(
    cue: CueProjetoDavincerebrothers,
) -> CueProjetoDavincerebrothers:
    audio = (cue.audio or "").strip()
    if audio == "tts":
        raise HTTPException(status_code=400, detail="TTS ainda não está no MVP.")
    if audio == "silencio":
        return replace(cue, audio="silencio", sem_narracao=True)
    if audio == "original":
        return replace(cue, audio="original", sem_narracao=False)
    return cue


def _janela_video_cue_diferiu_davincerebrothers(
    antiga: CueProjetoDavincerebrothers | None,
    nova: CueProjetoDavincerebrothers,
) -> bool:
    if antiga is None:
        return True
    return (
        abs(antiga.inicio_video_segundos - nova.inicio_video_segundos) > 1e-3
        or abs(antiga.fim_video_segundos - nova.fim_video_segundos) > 1e-3
    )


async def _reextrair_wavs_quando_janela_origem_mudou_davincerebrothers(
    pasta_projeto: Path,
    cues_antigas: list[CueProjetoDavincerebrothers],
    cues_novas: list[CueProjetoDavincerebrothers],
) -> None:
    antigas_por_id = {cue.id: cue for cue in cues_antigas}
    pasta_fontes = pasta_projeto / "fontes"
    for cue in cues_novas:
        if cue.audio != "original":
            continue
        if not _janela_video_cue_diferiu_davincerebrothers(antigas_por_id.get(cue.id), cue):
            continue
        try:
            caminho_fonte = resolver_caminho_arquivo_fonte_por_id_davincerebrothers(
                pasta_fontes,
                cue.id_fonte_video,
            )
        except ErroFonteMidiaDavincerebrothers as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        caminho_wav = caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue.id)
        caminho_tmp = caminho_wav.with_name(f"{caminho_wav.stem}.reextrair.tmp.wav")
        try:
            await extrair_wav_da_janela_fonte_davincerebrothers(
                caminho_video=caminho_fonte,
                inicio=cue.inicio_video_segundos,
                fim=cue.fim_video_segundos,
                caminho_wav=caminho_tmp,
            )
            caminho_tmp.replace(caminho_wav)
        except ErroFfmpegDavincerebrothers as exc:
            if caminho_tmp.is_file():
                caminho_tmp.unlink()
            raise HTTPException(status_code=400, detail=str(exc)) from exc


def _apagar_wavs_orfaos_e_de_silencio_davincerebrothers(
    pasta_projeto: Path,
    cues: list[CueProjetoDavincerebrothers],
) -> None:
    ids_vivos = {cue.id for cue in cues}
    pasta_audio = pasta_projeto / "audio"
    if pasta_audio.is_dir():
        for wav in pasta_audio.glob("cue_*.wav"):
            cue_id = wav.name[len("cue_") : -len(".wav")]
            if cue_id not in ids_vivos:
                wav.unlink()
    for cue in cues:
        if cue.audio == "silencio" or cue.sem_narracao:
            caminho = caminho_wav_da_cue_davincerebrothers(pasta_projeto, cue.id)
            if caminho.is_file():
                caminho.unlink()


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


@app.patch("/api/projetos/{projeto_id}")
async def api_salvar_projeto_davincerebrothers(projeto_id: str, corpo: dict) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()

    cues_antigas = list(projeto.cues)
    if "titulo" in corpo:
        projeto.titulo = str(corpo["titulo"])
    encode_bruto = corpo.get("encode")
    if isinstance(encode_bruto, dict):
        projeto.encode = EncodeProjetoDavincerebrothers(
            largura=int(encode_bruto.get("largura", projeto.encode.largura)),
            altura=int(encode_bruto.get("altura", projeto.encode.altura)),
            fps=int(encode_bruto.get("fps", projeto.encode.fps)),
        )
    if "cues" in corpo:
        cues = [CueProjetoDavincerebrothers(**cue) for cue in (corpo.get("cues") or [])]
    else:
        cues = list(projeto.cues)
    projeto.cues = empacotar_cues_timeline_sem_gaps_davincerebrothers(
        [_alinhar_audio_e_sem_narracao_cue_davincerebrothers(cue) for cue in cues]
    )
    projeto.atualizado_em = _agora_utc_iso_davincerebrothers()
    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    _apagar_wavs_orfaos_e_de_silencio_davincerebrothers(pasta, projeto.cues)
    await _reextrair_wavs_quando_janela_origem_mudou_davincerebrothers(
        pasta, cues_antigas, projeto.cues
    )
    gravar_projeto_json_davincerebrothers(pasta, projeto)
    gravar_vtt_derivado_exportacao_davincerebrothers(pasta, projeto.cues)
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
async def api_gerar_video_projeto_davincerebrothers(projeto_id: str, corpo: dict) -> dict:
    data_dir = obter_diretorio_dados_davincerebrothers()
    try:
        projeto = ler_projeto_json_davincerebrothers(data_dir, projeto_id)
    except FileNotFoundError:
        raise _http_projeto_nao_encontrado_davincerebrothers()
    if not ffmpeg_esta_disponivel_davincerebrothers():
        raise HTTPException(status_code=400, detail=MENSAGEM_FFMPEG_AUSENTE_DAVINCEREBROTHERS)

    pasta = pasta_do_projeto_davincerebrothers(data_dir, projeto.id)
    if ler_estado_geracao_davincerebrothers(pasta).get("status") == "gerando":
        raise HTTPException(status_code=400, detail="Geração já em andamento.")

    cues_antigas = list(projeto.cues)
    if "titulo" in corpo:
        projeto.titulo = str(corpo["titulo"])
    encode_bruto = corpo.get("encode")
    if isinstance(encode_bruto, dict):
        projeto.encode = EncodeProjetoDavincerebrothers(
            largura=int(encode_bruto.get("largura", projeto.encode.largura)),
            altura=int(encode_bruto.get("altura", projeto.encode.altura)),
            fps=int(encode_bruto.get("fps", projeto.encode.fps)),
        )
    if "cues" in corpo:
        projeto.cues = [CueProjetoDavincerebrothers(**cue) for cue in (corpo.get("cues") or [])]

    try:
        projeto = await persistir_projeto_como_patch_davincerebrothers(
            pasta_projeto=pasta,
            projeto=projeto,
            cues_antigas=cues_antigas,
        )
        validar_projeto_pronto_para_gerar_davincerebrothers(pasta, projeto)
    except ErroValidacaoGeracaoVideoDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ErroFonteMidiaDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ErroFfmpegDavincerebrothers as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    gravar_estado_geracao_davincerebrothers(
        pasta,
        {"status": "gerando", "erro": None, "cancelar": False},
    )
    asyncio.create_task(
        _rodar_geracao_video_em_background_davincerebrothers(data_dir, projeto.id, projeto)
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
    pedir_cancelamento_geracao_davincerebrothers(pasta)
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
    try:
        return tornar_versao_video_projeto_atual_davincerebrothers(
            pasta_projeto=pasta_do_projeto_davincerebrothers(data_dir, projeto.id),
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
