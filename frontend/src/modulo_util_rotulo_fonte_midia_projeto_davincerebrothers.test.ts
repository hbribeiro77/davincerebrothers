import { describe, expect, it } from "vitest";

import { rotuloFonteMidiaProjetoDavincerebrothers } from "./modulo_util_rotulo_fonte_midia_projeto_davincerebrothers.ts";
import type { FonteMidiaUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

const fontes: FonteMidiaUiDavincerebrothers[] = [
  {
    id: "m0123456789ab",
    nomeArquivo: "m0123456789ab.mp4",
    nomeOriginal: "tela-login.mp4",
    criadoEm: "2026-08-24T12:00:00Z",
    tamanhoBytes: 1024,
    duracaoSegundos: 12,
  },
];

describe("rotuloFonteMidiaProjetoDavincerebrothers", () => {
  it("devolve o nome original da fonte usada pela cue", () => {
    expect(rotuloFonteMidiaProjetoDavincerebrothers(fontes, "m0123456789ab")).toBe(
      "tela-login.mp4",
    );
  });

  it("devolve o id se a fonte não estiver na biblioteca", () => {
    expect(rotuloFonteMidiaProjetoDavincerebrothers(fontes, "mffffffffffffffff")).toBe(
      "mffffffffffffffff",
    );
  });
});
