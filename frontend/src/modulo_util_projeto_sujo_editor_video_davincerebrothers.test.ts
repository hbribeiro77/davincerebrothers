import { describe, expect, it } from "vitest";

import type {
  CueProjetoUiDavincerebrothers,
  ProjetoUiDavincerebrothers,
} from "./tipos_projeto_editor_video_davincerebrothers.ts";
import { projetoEstaSujoDavincerebrothers } from "./modulo_util_projeto_sujo_editor_video_davincerebrothers.ts";
import { serializarCuesParaConteudoWebVttDavincerebrothers } from "./modulo_util_serializar_cues_para_webvtt_davincerebrothers.ts";

function projeto(
  overrides: Partial<ProjetoUiDavincerebrothers> = {},
): ProjetoUiDavincerebrothers {
  const cue: CueProjetoUiDavincerebrothers = {
    id: "cue-1",
    texto: "Olá mundo",
    inicioTimelineSegundos: 0,
    fimTimelineSegundos: 3,
    inicioVideoSegundos: 0,
    fimVideoSegundos: 3,
    idFonteVideo: "m0123456789ab",
    audio: "original",
    vozTts: "",
    textoTts: "",
    semNarracao: false,
  };
  return {
    titulo: "Tutorial",
    cues: [cue],
    ...overrides,
  };
}

describe("projetoEstaSujoDavincerebrothers", () => {
  it("retorna false para o mesmo objeto", () => {
    const p = projeto();
    expect(projetoEstaSujoDavincerebrothers(p, p)).toBe(false);
  });

  it("retorna true ao mudar texto de uma cue", () => {
    const salvo = projeto();
    const atual = projeto({
      cues: [{ ...salvo.cues[0], texto: "Texto alterado" }],
    });
    expect(projetoEstaSujoDavincerebrothers(atual, salvo)).toBe(true);
  });
});

describe("serializarCuesParaConteudoWebVttDavincerebrothers", () => {
  it("inclui WEBVTT e o texto da cue", () => {
    const vtt = serializarCuesParaConteudoWebVttDavincerebrothers(projeto().cues);
    expect(vtt).toContain("WEBVTT");
    expect(vtt).toContain("Olá mundo");
  });
});
