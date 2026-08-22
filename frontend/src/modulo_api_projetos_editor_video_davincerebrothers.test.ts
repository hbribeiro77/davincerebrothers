import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apagarProjetoApiDavincerebrothers,
  consultarSaudeApiDavincerebrothers,
  criarProjetoApiDavincerebrothers,
  listarProjetosApiDavincerebrothers,
  obterProjetoApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";

function respostaJsonDavincerebrothers(corpo: unknown) {
  return {
    ok: true,
    json: async () => corpo,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listarProjetosApiDavincerebrothers", () => {
  it("devolve titulo A a partir de GET /api/projetos", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          projetos: [
            {
              id: "x",
              titulo: "A",
              versao_schema: 1,
              criado_em: "2026-08-22T18:00:00Z",
              atualizado_em: "2026-08-22T18:10:00Z",
              encode: { largura: 1920, altura: 1080, fps: 30 },
              cues: [],
            },
          ],
        }),
      }),
    );

    const projetos = await listarProjetosApiDavincerebrothers();

    expect(projetos).toHaveLength(1);
    expect(projetos[0].titulo).toBe("A");
  });

  it("mapeia cues de snake_case da API para camelCase da UI", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          projetos: [
            {
              id: "x",
              titulo: "A",
              versao_schema: 1,
              criado_em: "2026-08-22T18:00:00Z",
              atualizado_em: "2026-08-22T18:10:00Z",
              encode: { largura: 1920, altura: 1080, fps: 30 },
              cues: [
                {
                  id: "cue-1",
                  texto: "Olá",
                  inicio_timeline_segundos: 0,
                  fim_timeline_segundos: 3,
                  inicio_video_segundos: 1,
                  fim_video_segundos: 4,
                  id_fonte_video: "m0123456789ab",
                  audio: "original",
                  voz_tts: "",
                  texto_tts: "",
                  sem_narracao: false,
                },
              ],
            },
          ],
        }),
      }),
    );

    const [projeto] = await listarProjetosApiDavincerebrothers();
    expect(projeto.cues[0]).toEqual({
      id: "cue-1",
      texto: "Olá",
      inicioTimelineSegundos: 0,
      fimTimelineSegundos: 3,
      inicioVideoSegundos: 1,
      fimVideoSegundos: 4,
      idFonteVideo: "m0123456789ab",
      audio: "original",
      vozTts: "",
      textoTts: "",
      semNarracao: false,
    });
    expect(projeto.versaoSchema).toBe(1);
    expect(projeto.criadoEm).toBe("2026-08-22T18:00:00Z");
  });
});

describe("criarProjetoApiDavincerebrothers", () => {
  it("envia POST /api/projetos com titulo e devolve o id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers({
        id: "novo-id",
        titulo: "Tutorial",
        versao_schema: 1,
        criado_em: "2026-08-22T18:00:00Z",
        atualizado_em: "2026-08-22T18:00:00Z",
        encode: { largura: 1920, altura: 1080, fps: 30 },
        cues: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const criado = await criarProjetoApiDavincerebrothers("Tutorial");

    expect(criado.id).toBe("novo-id");
    expect(criado.titulo).toBe("Tutorial");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/projetos",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ titulo: "Tutorial" }),
      }),
    );
  });
});

describe("obterProjetoApiDavincerebrothers", () => {
  it("mapeia fontes e ffmpegDisponivel de GET /api/projetos/{id}", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respostaJsonDavincerebrothers({
          id: "x",
          titulo: "A",
          versao_schema: 1,
          criado_em: "2026-08-22T18:00:00Z",
          atualizado_em: "2026-08-22T18:10:00Z",
          encode: { largura: 1920, altura: 1080, fps: 30 },
          cues: [],
          fontes: [
            {
              id: "m0123456789ab",
              nome_arquivo: "m0123456789ab.mp4",
              nome_original: "tela.mp4",
              criado_em: "2026-08-22T18:05:00Z",
              tamanho_bytes: 12,
              duracao_segundos: 4.5,
            },
          ],
          ffmpeg_disponivel: true,
        }),
      ),
    );

    const detalhe = await obterProjetoApiDavincerebrothers("x");

    expect(detalhe.ffmpegDisponivel).toBe(true);
    expect(detalhe.fontes[0]).toEqual({
      id: "m0123456789ab",
      nomeArquivo: "m0123456789ab.mp4",
      nomeOriginal: "tela.mp4",
      criadoEm: "2026-08-22T18:05:00Z",
      tamanhoBytes: 12,
      duracaoSegundos: 4.5,
    });
  });
});

describe("apagarProjetoApiDavincerebrothers", () => {
  it("chama DELETE /api/projetos/{id}", async () => {
    const fetchMock = vi.fn().mockResolvedValue(respostaJsonDavincerebrothers({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apagarProjetoApiDavincerebrothers("x");

    expect(fetchMock).toHaveBeenCalledWith("/api/projetos/x", { method: "DELETE" });
  });
});

describe("consultarSaudeApiDavincerebrothers", () => {
  it("devolve ffmpeg false de GET /api/saude", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(respostaJsonDavincerebrothers({ ok: true, ffmpeg: false })),
    );

    const saude = await consultarSaudeApiDavincerebrothers();

    expect(saude.ok).toBe(true);
    expect(saude.ffmpeg).toBe(false);
  });
});
