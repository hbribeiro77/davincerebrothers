import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProjetoDetalheUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import {
  apagarProjetoApiDavincerebrothers,
  cancelarGeracaoVideoApiDavincerebrothers,
  consultarSaudeApiDavincerebrothers,
  entrarSessaoApiDavincerebrothers,
  sairSessaoApiDavincerebrothers,
  criarProjetoApiDavincerebrothers,
  gerarVideoApiDavincerebrothers,
  importarFonteApiDavincerebrothers,
  importarFonteYoutubeApiDavincerebrothers,
  listarProjetosApiDavincerebrothers,
  listarVersoesVideoApiDavincerebrothers,
  montarUrlExportacaoLegendasProjetoDavincerebrothers,
  montarUrlExportacaoVideoProjetoDavincerebrothers,
  obterProjetoApiDavincerebrothers,
  apagarFonteApiDavincerebrothers,
  salvarProjetoApiDavincerebrothers,
  tornarVersaoVideoAtualApiDavincerebrothers,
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

function detalheProjetoParaPatchDavincerebrothers(): ProjetoDetalheUiDavincerebrothers {
  return {
    id: "proj-1",
    titulo: "Tutorial",
    versaoSchema: 1,
    criadoEm: "2026-08-22T18:00:00Z",
    atualizadoEm: "2026-08-22T18:10:00Z",
    encode: { largura: 1920, altura: 1080, fps: 30 },
    cues: [
      {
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
      },
    ],
    fontes: [],
    ffmpegDisponivel: true,
    geracao: { status: "ocioso", erro: null, cancelar: false },
    versaoAtualId: null,
  };
}

function corpoApiDetalheAposSalvarDavincerebrothers() {
  return {
    id: "proj-1",
    titulo: "Tutorial",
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
    fontes: [],
    ffmpeg_disponivel: true,
    geracao: { status: "ocioso", erro: null, cancelar: false },
    versao_atual_id: null,
  };
}

describe("salvarProjetoApiDavincerebrothers", () => {
  it("envia PATCH /api/projetos/{id} com inicioTimelineSegundos em snake_case", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);

    await salvarProjetoApiDavincerebrothers("proj-1", detalheProjetoParaPatchDavincerebrothers());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/projetos/proj-1");
    expect(init.method).toBe("PATCH");
    const corpo = JSON.parse(String(init.body));
    expect(corpo.cues[0].inicio_timeline_segundos).toBe(0);
    expect(corpo.cues[0].fim_timeline_segundos).toBe(3);
    expect(corpo.cues[0].inicio_video_segundos).toBe(1);
    expect(corpo.cues[0].fim_video_segundos).toBe(4);
    expect(corpo.cues[0].id_fonte_video).toBe("m0123456789ab");
    expect(corpo.cues[0].voz_tts).toBe("");
    expect(corpo.cues[0].texto_tts).toBe("");
    expect(corpo.cues[0].sem_narracao).toBe(false);
    expect(corpo.cues[0].inicioTimelineSegundos).toBeUndefined();
  });
});

describe("importarFonteApiDavincerebrothers", () => {
  it("envia POST multipart com campo arquivo para /api/projetos/{id}/fontes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);
    const arquivo = new File(["bytes"], "tela.mp4", { type: "video/mp4" });

    await importarFonteApiDavincerebrothers("proj-1", arquivo);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/projetos/proj-1/fontes");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("arquivo")).toBe(arquivo);
  });

  it("envia criar_cue=false na query quando a mídia só entra na biblioteca", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);
    const arquivo = new File(["bytes"], "extra.mp4", { type: "video/mp4" });

    await importarFonteApiDavincerebrothers("proj-1", arquivo, { criarCue: false });

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/projetos/proj-1/fontes?criar_cue=false");
  });
});

describe("importarFonteYoutubeApiDavincerebrothers", () => {
  it("envia POST JSON com url para /api/projetos/{id}/fontes/youtube", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);

    await importarFonteYoutubeApiDavincerebrothers("proj-1", "https://youtu.be/dQw4w9WgXcQ");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/projetos/proj-1/fontes/youtube");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      url: "https://youtu.be/dQw4w9WgXcQ",
      criar_cue: true,
    });
  });

  it("envia criar_cue false quando a mídia só entra na biblioteca", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);

    await importarFonteYoutubeApiDavincerebrothers("proj-1", "https://youtu.be/dQw4w9WgXcQ", {
      criarCue: false,
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      url: "https://youtu.be/dQw4w9WgXcQ",
      criar_cue: false,
    });
  });
});

describe("apagarFonteApiDavincerebrothers", () => {
  it("chama DELETE /api/projetos/{id}/fontes/{idFonte}", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apagarFonteApiDavincerebrothers("proj-1", "m0123456789ab");

    expect(fetchMock).toHaveBeenCalledWith("/api/projetos/proj-1/fontes/m0123456789ab", {
      method: "DELETE",
    });
  });
});

describe("erro HTTP com detail FastAPI", () => {
  it("propaga detail string do corpo de erro", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ detail: "Extensão de vídeo não suportada." }),
      }),
    );

    await expect(obterProjetoApiDavincerebrothers("x")).rejects.toThrow(
      "Extensão de vídeo não suportada.",
    );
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
    expect(saude.senhaExigida).toBe(false);
  });

  it("mapeia senha_exigida de GET /api/saude", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respostaJsonDavincerebrothers({ ok: true, ffmpeg: true, senha_exigida: true }),
      ),
    );

    const saude = await consultarSaudeApiDavincerebrothers();

    expect(saude.senhaExigida).toBe(true);
  });
});

describe("sessao de senha da API", () => {
  it("envia POST /api/sessao com a senha", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    vi.stubGlobal("fetch", fetchMock);

    await entrarSessaoApiDavincerebrothers("segredo-vps");

    expect(fetchMock).toHaveBeenCalledWith("/api/sessao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senha: "segredo-vps" }),
    });
  });

  it("envia DELETE /api/sessao", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    vi.stubGlobal("fetch", fetchMock);

    await sairSessaoApiDavincerebrothers();

    expect(fetchMock).toHaveBeenCalledWith("/api/sessao", { method: "DELETE" });
  });
});

describe("gerar e versões da API", () => {
  it("mapeia geracao e versaoAtualId de GET /api/projetos/{id}", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respostaJsonDavincerebrothers({
          ...corpoApiDetalheAposSalvarDavincerebrothers(),
          geracao: { status: "gerando", erro: null, cancelar: false },
          versao_atual_id: "v0001",
        }),
      ),
    );

    const detalhe = await obterProjetoApiDavincerebrothers("proj-1");

    expect(detalhe.geracao).toEqual({ status: "gerando", erro: null, cancelar: false });
    expect(detalhe.versaoAtualId).toBe("v0001");
  });

  it("envia POST /api/projetos/{id}/gerar-video com o corpo do projeto", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers({
        ...corpoApiDetalheAposSalvarDavincerebrothers(),
        geracao: { status: "gerando", erro: null, cancelar: false },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await gerarVideoApiDavincerebrothers("proj-1", detalheProjetoParaPatchDavincerebrothers());

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/projetos/proj-1/gerar-video");
    expect(init.method).toBe("POST");
    const corpo = JSON.parse(String(init.body));
    expect(corpo.cues[0].inicio_timeline_segundos).toBe(0);
  });

  it("envia POST /api/projetos/{id}/gerar-video/cancelar", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      respostaJsonDavincerebrothers(corpoApiDetalheAposSalvarDavincerebrothers()),
    );
    vi.stubGlobal("fetch", fetchMock);

    await cancelarGeracaoVideoApiDavincerebrothers("proj-1");

    expect(fetchMock).toHaveBeenCalledWith("/api/projetos/proj-1/gerar-video/cancelar", {
      method: "POST",
    });
  });

  it("mapeia GET /api/projetos/{id}/versoes e POST tornar-atual", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        respostaJsonDavincerebrothers({
          atual_id: "v0001",
          versoes: [
            {
              id: "v0001",
              criado_em: "2026-08-22T18:00:00Z",
              origem: "gerar-video",
              duracao_segundos: 2,
              tem_thumbnail: true,
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        respostaJsonDavincerebrothers({
          atual_id: "v0001",
          versoes: [{ id: "v0001", criado_em: "2026-08-22T18:00:00Z" }],
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const lista = await listarVersoesVideoApiDavincerebrothers("proj-1");
    expect(lista.atualId).toBe("v0001");
    expect(lista.versoes[0].id).toBe("v0001");
    expect(lista.versoes[0].criadoEm).toBe("2026-08-22T18:00:00Z");

    await tornarVersaoVideoAtualApiDavincerebrothers("proj-1", "v0001");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/projetos/proj-1/versoes/v0001/tornar-atual", {
      method: "POST",
    });
  });

  it("monta URLs de exportação de vídeo e legendas", () => {
    expect(montarUrlExportacaoVideoProjetoDavincerebrothers("proj-1")).toBe(
      "/api/projetos/proj-1/exportacoes/video",
    );
    expect(montarUrlExportacaoLegendasProjetoDavincerebrothers("proj-1")).toBe(
      "/api/projetos/proj-1/exportacoes/legendas",
    );
  });
});
