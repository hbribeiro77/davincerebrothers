import { describe, expect, it } from "vitest";

import {
  montarOpcoesConfirmacaoApagarProjetoDavincerebrothers,
  montarOpcoesConfirmacaoDescartarRecortesOrigemDavincerebrothers,
  montarOpcoesConfirmacaoSairSemSalvarDavincerebrothers,
} from "./modulo_util_opcoes_dialogo_confirmacao_acao_ui_davincerebrothers.ts";

describe("opções dos diálogos que substituem window.confirm", () => {
  it("pede confirmação destrutiva ao apagar projeto", () => {
    const opcoes = montarOpcoesConfirmacaoApagarProjetoDavincerebrothers();
    expect(opcoes.titulo).toBe("Apagar projeto");
    expect(opcoes.mensagem).toContain("Apagar este projeto");
    expect(opcoes.rotuloConfirmar).toBe("Apagar");
    expect(opcoes.varianteConfirmar).toBe("destrutiva");
  });

  it("pede confirmação neutra ao sair com alterações não salvas", () => {
    const opcoes = montarOpcoesConfirmacaoSairSemSalvarDavincerebrothers();
    expect(opcoes.titulo).toBe("Sair sem salvar");
    expect(opcoes.mensagem).toContain("alterações não salvas");
    expect(opcoes.rotuloConfirmar).toBe("Sair");
    expect(opcoes.varianteConfirmar).toBe("neutra");
  });

  it("pede confirmação destrutiva ao fechar recortes não aplicados", () => {
    const opcoes = montarOpcoesConfirmacaoDescartarRecortesOrigemDavincerebrothers();
    expect(opcoes.titulo).toBe("Descartar recortes");
    expect(opcoes.mensagem).toContain("recortes não aplicados");
    expect(opcoes.rotuloConfirmar).toBe("Descartar");
    expect(opcoes.varianteConfirmar).toBe("destrutiva");
  });
});
