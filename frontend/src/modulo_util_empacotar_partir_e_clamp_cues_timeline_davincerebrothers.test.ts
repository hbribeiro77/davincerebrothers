import { describe, expect, it, vi } from "vitest";

import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import {
  aplicarRecorteOrigemUmParaUmDavincerebrothers,
  aplicarTrocaFonteNaCueDavincerebrothers,
  clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers,
  empacotarCuesTimelineSemGapsDavincerebrothers,
  partirCueProjetoNoMeioDavincerebrothers,
  reordenarCuesEmpacotandoTimelineDavincerebrothers,
} from "./modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts";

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

describe("empacotarCuesTimelineSemGapsDavincerebrothers", () => {
  it("empacota duas cues de 4 s e 2 s em timelines 0–4 e 4–6", () => {
    const cues = [
      cue({
        id: "a",
        inicioTimelineSegundos: 10,
        fimTimelineSegundos: 14,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 4,
      }),
      cue({
        id: "b",
        inicioTimelineSegundos: 0,
        fimTimelineSegundos: 2,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 2,
      }),
    ];

    const empacotadas = empacotarCuesTimelineSemGapsDavincerebrothers(cues);

    expect(empacotadas[0].inicioTimelineSegundos).toBe(0);
    expect(empacotadas[0].fimTimelineSegundos).toBe(4);
    expect(empacotadas[1].inicioTimelineSegundos).toBe(4);
    expect(empacotadas[1].fimTimelineSegundos).toBe(6);
  });
});

describe("reordenarCuesEmpacotandoTimelineDavincerebrothers", () => {
  it("reordena [A,B,C] de 0 para 2 em C,A,B empacotada sem gap", () => {
    const cues = [
      cue({
        id: "A",
        inicioTimelineSegundos: 0,
        fimTimelineSegundos: 1,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 1,
      }),
      cue({
        id: "B",
        inicioTimelineSegundos: 1,
        fimTimelineSegundos: 2,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 1,
      }),
      cue({
        id: "C",
        inicioTimelineSegundos: 2,
        fimTimelineSegundos: 3,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 1,
      }),
    ];

    const reordenadas = reordenarCuesEmpacotandoTimelineDavincerebrothers(cues, 0, 2);

    expect(reordenadas.map((c) => c.id)).toEqual(["B", "C", "A"]);
    expect(reordenadas[0].inicioTimelineSegundos).toBe(0);
    expect(reordenadas[0].fimTimelineSegundos).toBe(1);
    expect(reordenadas[1].inicioTimelineSegundos).toBe(1);
    expect(reordenadas[1].fimTimelineSegundos).toBe(2);
    expect(reordenadas[2].inicioTimelineSegundos).toBe(2);
    expect(reordenadas[2].fimTimelineSegundos).toBe(3);
  });
});

describe("partirCueProjetoNoMeioDavincerebrothers", () => {
  it("parte cue 0–10 em duas janelas 0–5 e 5–10", () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");

    const original = cue({
      id: "cue-inteira",
      inicioTimelineSegundos: 0,
      fimTimelineSegundos: 10,
      inicioVideoSegundos: 0,
      fimVideoSegundos: 10,
    });

    const partidas = partirCueProjetoNoMeioDavincerebrothers([original], 0);

    expect(partidas).toHaveLength(2);
    expect(partidas[0].inicioVideoSegundos).toBe(0);
    expect(partidas[0].fimVideoSegundos).toBe(5);
    expect(partidas[1].inicioVideoSegundos).toBe(5);
    expect(partidas[1].fimVideoSegundos).toBe(10);
    expect(partidas[1].id).toBe("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(partidas[0].inicioTimelineSegundos).toBe(0);
    expect(partidas[0].fimTimelineSegundos).toBe(5);
    expect(partidas[1].inicioTimelineSegundos).toBe(5);
    expect(partidas[1].fimTimelineSegundos).toBe(10);
  });
});

describe("clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers", () => {
  it("zera e limita janela 8–12 em fonte de 6 s para 0…min(4,6)", () => {
    const r = clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers(8, 12, 6);

    expect(r.alterou).toBe(true);
    expect(r.inicioVideoSegundos).toBe(0);
    expect(r.fimVideoSegundos).toBe(4);
  });
});

describe("aplicarRecorteOrigemUmParaUmDavincerebrothers", () => {
  it("recorte 2–6 em cue 0–10 deixa timeline com duração 4 e reempacota vizinhas", () => {
    const cues = [
      cue({
        id: "a",
        inicioTimelineSegundos: 0,
        fimTimelineSegundos: 10,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 10,
      }),
      cue({
        id: "b",
        inicioTimelineSegundos: 10,
        fimTimelineSegundos: 15,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 5,
      }),
    ];

    const recortadas = aplicarRecorteOrigemUmParaUmDavincerebrothers(cues, 0, 2, 6);

    expect(recortadas[0].inicioVideoSegundos).toBe(2);
    expect(recortadas[0].fimVideoSegundos).toBe(6);
    expect(recortadas[0].fimTimelineSegundos - recortadas[0].inicioTimelineSegundos).toBe(4);
    expect(recortadas[0].inicioTimelineSegundos).toBe(0);
    expect(recortadas[0].fimTimelineSegundos).toBe(4);
    expect(recortadas[1].inicioTimelineSegundos).toBe(4);
    expect(recortadas[1].fimTimelineSegundos).toBe(9);
    expect(recortadas[1].inicioVideoSegundos).toBe(0);
    expect(recortadas[1].fimVideoSegundos).toBe(5);
  });
});

describe("aplicarTrocaFonteNaCueDavincerebrothers", () => {
  it("troca idFonteVideo, zera a janela no vídeo novo e reempacota a timeline", () => {
    const cues = [
      cue({
        id: "a",
        inicioTimelineSegundos: 0,
        fimTimelineSegundos: 10,
        inicioVideoSegundos: 20,
        fimVideoSegundos: 30,
        idFonteVideo: "m0123456789ab",
      }),
      cue({
        id: "b",
        inicioTimelineSegundos: 10,
        fimTimelineSegundos: 15,
        inicioVideoSegundos: 0,
        fimVideoSegundos: 5,
        idFonteVideo: "m0123456789ab",
      }),
    ];

    const trocadas = aplicarTrocaFonteNaCueDavincerebrothers(
      cues,
      0,
      "mffffffffffffffff",
      4,
    );

    expect(trocadas[0].idFonteVideo).toBe("mffffffffffffffff");
    expect(trocadas[0].inicioVideoSegundos).toBe(0);
    expect(trocadas[0].fimVideoSegundos).toBe(4);
    expect(trocadas[0].inicioTimelineSegundos).toBe(0);
    expect(trocadas[0].fimTimelineSegundos).toBe(4);
    expect(trocadas[1].inicioTimelineSegundos).toBe(4);
    expect(trocadas[1].fimTimelineSegundos).toBe(9);
    expect(trocadas[1].idFonteVideo).toBe("m0123456789ab");
  });

  it("mantém a janela se a fonte escolhida já for a da cue", () => {
    const cues = [
      cue({
        id: "a",
        inicioVideoSegundos: 2,
        fimVideoSegundos: 6,
        idFonteVideo: "m0123456789ab",
      }),
    ];

    const iguais = aplicarTrocaFonteNaCueDavincerebrothers(
      cues,
      0,
      "m0123456789ab",
      20,
    );

    expect(iguais[0].inicioVideoSegundos).toBe(2);
    expect(iguais[0].fimVideoSegundos).toBe(6);
  });
});
