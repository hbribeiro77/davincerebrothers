import { describe, expect, it } from "vitest";

import {
  idFonteNaUrlArquivoFonteDavincerebrothers,
  previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers,
  previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers,
} from "./modulo_util_preview_aguardar_troca_src_fonte_cue_antes_do_play_davincerebrothers.ts";

describe("previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers", () => {
  it("se a URL já é a da fonte da cue, toca na hora", () => {
    expect(
      previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers({
        urlVideoPlayerAtual: "/api/projetos/p/fontes/m1",
        urlVideoFonteAlvo: "/api/projetos/p/fontes/m1",
      }),
    ).toBe(false);
  });

  it("se a fonte da próxima cue muda o src, aguarda o metadata da mídia nova", () => {
    expect(
      previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers({
        urlVideoPlayerAtual: "/api/projetos/p/fontes/m1",
        urlVideoFonteAlvo: "/api/projetos/p/fontes/m2",
      }),
    ).toBe(true);
  });

  it("sem URL alvo, não aguarda", () => {
    expect(
      previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers({
        urlVideoPlayerAtual: "/api/projetos/p/fontes/m1",
        urlVideoFonteAlvo: "",
      }),
    ).toBe(false);
  });
});

describe("idFonteNaUrlArquivoFonteDavincerebrothers", () => {
  it("extrai o id da fonte de uma URL relativa de /fontes/{id}", () => {
    expect(
      idFonteNaUrlArquivoFonteDavincerebrothers(
        "/api/projetos/243bece3-12f1-4579-8d1a-7b6dbb1edef3/fontes/m7b1d72411764",
      ),
    ).toBe("m7b1d72411764");
  });

  it("extrai o id de currentSrc absoluto", () => {
    expect(
      idFonteNaUrlArquivoFonteDavincerebrothers(
        "http://localhost:3070/api/projetos/p/fontes/m8daba76a8f17",
      ),
    ).toBe("m8daba76a8f17");
  });
});

describe("previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers", () => {
  it("ignora timeupdate do arquivo antigo depois de avançar para cue de outra fonte", () => {
    expect(
      previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers({
        srcVideo: "/api/projetos/p/fontes/m7b1d72411764",
        idFonteDaCueAtiva: "m8daba76a8f17",
      }),
    ).toBe(true);
  });

  it("não ignora quando o src já é a fonte da cue ativa", () => {
    expect(
      previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers({
        srcVideo: "/api/projetos/p/fontes/m8daba76a8f17",
        idFonteDaCueAtiva: "m8daba76a8f17",
      }),
    ).toBe(false);
  });

  it("não ignora entre cues da mesma fonte", () => {
    expect(
      previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers({
        srcVideo: "/api/projetos/p/fontes/m7b1d72411764",
        idFonteDaCueAtiva: "m7b1d72411764",
      }),
    ).toBe(false);
  });
});
