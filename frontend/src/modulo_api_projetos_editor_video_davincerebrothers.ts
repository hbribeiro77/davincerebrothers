import type {
  CueProjetoUiDavincerebrothers,
  EncodeProjetoUiDavincerebrothers,
  FonteMidiaUiDavincerebrothers,
  ProjetoComMetadadosUiDavincerebrothers,
  ProjetoDetalheUiDavincerebrothers,
} from "./tipos_projeto_editor_video_davincerebrothers.ts";

export type { ProjetoDetalheUiDavincerebrothers };

function numeroOuZeroDavincerebrothers(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function textoOuVazioDavincerebrothers(valor: unknown): string {
  return valor == null ? "" : String(valor);
}

export function cueApiParaUiDavincerebrothers(
  raw: Record<string, unknown>,
): CueProjetoUiDavincerebrothers {
  return {
    id: textoOuVazioDavincerebrothers(raw.id),
    texto: textoOuVazioDavincerebrothers(raw.texto),
    inicioTimelineSegundos: numeroOuZeroDavincerebrothers(raw.inicio_timeline_segundos),
    fimTimelineSegundos: numeroOuZeroDavincerebrothers(raw.fim_timeline_segundos),
    inicioVideoSegundos: numeroOuZeroDavincerebrothers(raw.inicio_video_segundos),
    fimVideoSegundos: numeroOuZeroDavincerebrothers(raw.fim_video_segundos),
    idFonteVideo: textoOuVazioDavincerebrothers(raw.id_fonte_video),
    audio: textoOuVazioDavincerebrothers(raw.audio) || "original",
    vozTts: textoOuVazioDavincerebrothers(raw.voz_tts),
    textoTts: textoOuVazioDavincerebrothers(raw.texto_tts),
    semNarracao: Boolean(raw.sem_narracao),
  };
}

export function cueUiParaApiDavincerebrothers(
  cue: CueProjetoUiDavincerebrothers,
): Record<string, unknown> {
  return {
    id: cue.id,
    texto: cue.texto,
    inicio_timeline_segundos: cue.inicioTimelineSegundos,
    fim_timeline_segundos: cue.fimTimelineSegundos,
    inicio_video_segundos: cue.inicioVideoSegundos,
    fim_video_segundos: cue.fimVideoSegundos,
    id_fonte_video: cue.idFonteVideo,
    audio: cue.audio,
    voz_tts: cue.vozTts,
    texto_tts: cue.textoTts,
    sem_narracao: cue.semNarracao,
  };
}

function encodeApiParaUiDavincerebrothers(raw: unknown): EncodeProjetoUiDavincerebrothers {
  const encode = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    largura: numeroOuZeroDavincerebrothers(encode.largura) || 1920,
    altura: numeroOuZeroDavincerebrothers(encode.altura) || 1080,
    fps: numeroOuZeroDavincerebrothers(encode.fps) || 30,
  };
}

function projetoApiParaUiDavincerebrothers(
  raw: Record<string, unknown>,
): ProjetoComMetadadosUiDavincerebrothers {
  const cuesBrutas = Array.isArray(raw.cues) ? raw.cues : [];
  return {
    id: textoOuVazioDavincerebrothers(raw.id),
    titulo: textoOuVazioDavincerebrothers(raw.titulo),
    versaoSchema: numeroOuZeroDavincerebrothers(raw.versao_schema),
    criadoEm: textoOuVazioDavincerebrothers(raw.criado_em),
    atualizadoEm: textoOuVazioDavincerebrothers(raw.atualizado_em),
    encode: encodeApiParaUiDavincerebrothers(raw.encode),
    cues: cuesBrutas
      .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      .map(cueApiParaUiDavincerebrothers),
  };
}

function fonteApiParaUiDavincerebrothers(raw: Record<string, unknown>): FonteMidiaUiDavincerebrothers {
  return {
    id: textoOuVazioDavincerebrothers(raw.id),
    nomeArquivo: textoOuVazioDavincerebrothers(raw.nome_arquivo),
    nomeOriginal: textoOuVazioDavincerebrothers(raw.nome_original),
    criadoEm: textoOuVazioDavincerebrothers(raw.criado_em),
    tamanhoBytes: numeroOuZeroDavincerebrothers(raw.tamanho_bytes),
    duracaoSegundos: numeroOuZeroDavincerebrothers(raw.duracao_segundos),
  };
}

async function mensagemErroHttpDavincerebrothers(
  resposta: Response,
  entrada: string,
): Promise<string> {
  const fallback = `Falha HTTP ${resposta.status} em ${entrada}`;
  try {
    const corpo = (await resposta.json()) as { detail?: unknown };
    const detail = corpo.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail)) {
      const partes = detail
        .map((item) => {
          if (typeof item === "string") {
            return item;
          }
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg: unknown }).msg);
          }
          return "";
        })
        .filter((parte) => parte.trim());
      if (partes.length) {
        return partes.join("; ");
      }
    }
  } catch {
    /* corpo não-JSON */
  }
  return fallback;
}

async function fetchJsonDavincerebrothers(entrada: string, init?: RequestInit): Promise<unknown> {
  const resposta = await fetch(entrada, init);
  if (!resposta.ok) {
    throw new Error(await mensagemErroHttpDavincerebrothers(resposta, entrada));
  }
  return resposta.json();
}

export async function listarProjetosApiDavincerebrothers(): Promise<
  ProjetoComMetadadosUiDavincerebrothers[]
> {
  const corpo = (await fetchJsonDavincerebrothers("/api/projetos")) as {
    projetos?: unknown;
  };
  const lista = Array.isArray(corpo.projetos) ? corpo.projetos : [];
  return lista
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map(projetoApiParaUiDavincerebrothers);
}

export async function criarProjetoApiDavincerebrothers(
  titulo: string,
): Promise<ProjetoComMetadadosUiDavincerebrothers> {
  const corpo = (await fetchJsonDavincerebrothers("/api/projetos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titulo }),
  })) as Record<string, unknown>;
  return projetoApiParaUiDavincerebrothers(corpo);
}

export async function obterProjetoApiDavincerebrothers(
  id: string,
): Promise<ProjetoDetalheUiDavincerebrothers> {
  const corpo = (await fetchJsonDavincerebrothers(`/api/projetos/${id}`)) as Record<
    string,
    unknown
  >;
  return detalheApiParaUiDavincerebrothers(corpo);
}

export async function apagarProjetoApiDavincerebrothers(id: string): Promise<void> {
  await fetchJsonDavincerebrothers(`/api/projetos/${id}`, { method: "DELETE" });
}

function detalheApiParaUiDavincerebrothers(
  corpo: Record<string, unknown>,
): ProjetoDetalheUiDavincerebrothers {
  const fontesBrutas = Array.isArray(corpo.fontes) ? corpo.fontes : [];
  return {
    ...projetoApiParaUiDavincerebrothers(corpo),
    fontes: fontesBrutas
      .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      .map(fonteApiParaUiDavincerebrothers),
    ffmpegDisponivel: Boolean(corpo.ffmpeg_disponivel),
  };
}

export async function salvarProjetoApiDavincerebrothers(
  id: string,
  projeto: ProjetoDetalheUiDavincerebrothers,
): Promise<ProjetoDetalheUiDavincerebrothers> {
  const corpo = (await fetchJsonDavincerebrothers(`/api/projetos/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      titulo: projeto.titulo,
      encode: projeto.encode,
      cues: projeto.cues.map(cueUiParaApiDavincerebrothers),
    }),
  })) as Record<string, unknown>;
  return detalheApiParaUiDavincerebrothers(corpo);
}

export async function importarFonteApiDavincerebrothers(
  id: string,
  arquivo: File,
): Promise<ProjetoDetalheUiDavincerebrothers> {
  const corpoFormulario = new FormData();
  corpoFormulario.set("arquivo", arquivo);
  const corpo = (await fetchJsonDavincerebrothers(`/api/projetos/${id}/fontes`, {
    method: "POST",
    body: corpoFormulario,
  })) as Record<string, unknown>;
  return detalheApiParaUiDavincerebrothers(corpo);
}

export type SaudeApiDavincerebrothers = {
  ok: boolean;
  ffmpeg: boolean;
};

export async function consultarSaudeApiDavincerebrothers(): Promise<SaudeApiDavincerebrothers> {
  const corpo = (await fetchJsonDavincerebrothers("/api/saude")) as Record<string, unknown>;
  return {
    ok: Boolean(corpo.ok),
    ffmpeg: Boolean(corpo.ffmpeg),
  };
}
