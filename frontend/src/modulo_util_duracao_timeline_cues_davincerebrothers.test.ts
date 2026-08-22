import { describe, expect, it } from "vitest";

import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import {
  encontrarIndiceCueNoTempoTimelineDavincerebrothers,
  formatarSegundosComoMmSsDavincerebrothers,
  mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers,
  mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers,
  montarUrlFonteVideoProjetoDavincerebrothers,
  obterTextoOverlayCueNoTempoTimelineDavincerebrothers,
  somarDuracaoTimelineCuesDavincerebrothers,
} from "./modulo_util_duracao_timeline_cues_davincerebrothers.ts";

function cue(
  overrides: Partial<CueProjetoUiDavincerebrothers> & Pick<CueProjetoUiDavincerebrothers, "id">,
): CueProjetoUiDavincerebrothers {
  return {
    texto: "legenda",
    inicioTimelineSegundos: 0,
    fimTimelineSegundos: 4,
    inicioVideoSegundos: 0,
    fimVideoSegundos: 4,
    idFonteVideo: "m0123456789ab",
    audio: "original",
    vozTts: "",
    textoTts: "",
    semNarracao: false,
    ...overrides,
  };
}

describe("somarDuracaoTimelineCuesDavincerebrothers", () => {
  it("soma (fimTimeline - inicioTimeline) de duas cues 0–4 e 4–6 e resulta 6", () => {
    const cues = [
      cue({
        id: "a",
        inicioTimelineSegundos: 0,
        fimTimelineSegundos: 4,
      }),
      cue({
        id: "b",
        inicioTimelineSegundos: 4,
        fimTimelineSegundos: 6,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 2,
      }),
    ];

    expect(somarDuracaoTimelineCuesDavincerebrothers(cues)).toBe(6);
  });
});

describe("mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers", () => {
  it("mapeia tempo da timeline para currentTime = inicioVideo + (tempoTimeline - inicioTimeline)", () => {
    const cueAtiva = cue({
      id: "recorte",
      inicioTimelineSegundos: 4,
      fimTimelineSegundos: 6,
      inicioVideoSegundos: 10,
      fimVideoSegundos: 12,
    });

    expect(mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers(cueAtiva, 5)).toBe(11);
  });
});

describe("mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers", () => {
  it("inverte currentTime da fonte para o instante na timeline", () => {
    const cueAtiva = cue({
      id: "recorte",
      inicioTimelineSegundos: 4,
      fimTimelineSegundos: 6,
      inicioVideoSegundos: 10,
      fimVideoSegundos: 12,
    });

    expect(mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers(cueAtiva, 11)).toBe(5);
  });
});

describe("encontrarIndiceCueNoTempoTimelineDavincerebrothers", () => {
  it("devolve o índice da cue cujo intervalo contém o tempo atual", () => {
    const cues = [
      cue({ id: "a", inicioTimelineSegundos: 0, fimTimelineSegundos: 4 }),
      cue({ id: "b", inicioTimelineSegundos: 4, fimTimelineSegundos: 6 }),
    ];

    expect(encontrarIndiceCueNoTempoTimelineDavincerebrothers(cues, 4.5)).toBe(1);
    expect(encontrarIndiceCueNoTempoTimelineDavincerebrothers(cues, 6)).toBe(1);
  });
});

describe("obterTextoOverlayCueNoTempoTimelineDavincerebrothers", () => {
  it("devolve o texto da cue que contém o tempo atual", () => {
    const cues = [
      cue({ id: "a", texto: "primeira", inicioTimelineSegundos: 0, fimTimelineSegundos: 4 }),
      cue({ id: "b", texto: "segunda", inicioTimelineSegundos: 4, fimTimelineSegundos: 6 }),
    ];

    expect(obterTextoOverlayCueNoTempoTimelineDavincerebrothers(cues, 5)).toBe("segunda");
  });
});

describe("montarUrlFonteVideoProjetoDavincerebrothers", () => {
  it("monta /api/projetos/{id}/fontes/{id_fonte}", () => {
    expect(montarUrlFonteVideoProjetoDavincerebrothers("proj-1", "mabc")).toBe(
      "/api/projetos/proj-1/fontes/mabc",
    );
  });
});

describe("formatarSegundosComoMmSsDavincerebrothers", () => {
  it("formata 65 segundos como 1:05", () => {
    expect(formatarSegundosComoMmSsDavincerebrothers(65)).toBe("1:05");
  });
});
