import { useEffect, useId } from "react";
import { createPortal } from "react-dom";

import type { VarianteBotaoConfirmarDialogoUiDavincerebrothers } from "./modulo_util_opcoes_dialogo_confirmacao_acao_ui_davincerebrothers.ts";

import "./estilos_css_componente_dialogo_confirmacao_acao_destrutiva_overlay_davincerebrothers.css";

export type PropsComponenteDialogoConfirmacaoAcaoDestrutivaOverlayDavincerebrothers = {
  aberto: boolean;
  titulo: string;
  mensagem: string;
  rotuloConfirmar?: string;
  rotuloCancelar?: string;
  varianteConfirmar?: VarianteBotaoConfirmarDialogoUiDavincerebrothers;
  processando?: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
};

export function ComponenteDialogoConfirmacaoAcaoDestrutivaOverlayDavincerebrothers({
  aberto,
  titulo,
  mensagem,
  rotuloConfirmar = "Confirmar",
  rotuloCancelar = "Cancelar",
  varianteConfirmar = "destrutiva",
  processando = false,
  aoConfirmar,
  aoCancelar,
}: PropsComponenteDialogoConfirmacaoAcaoDestrutivaOverlayDavincerebrothers) {
  const idTitulo = useId();
  const idMensagem = useId();

  useEffect(() => {
    if (!aberto) {
      return;
    }

    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !processando) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
        aoCancelar();
      }
    };

    window.addEventListener("keydown", aoTeclar, true);
    return () => window.removeEventListener("keydown", aoTeclar, true);
  }, [aberto, aoCancelar, processando]);

  if (!aberto || typeof document === "undefined") {
    return null;
  }

  const classeConfirmar =
    varianteConfirmar === "neutra"
      ? "dv-dialogo-confirmacao-btn dv-dialogo-confirmacao-btn--neutro"
      : "dv-dialogo-confirmacao-btn dv-dialogo-confirmacao-btn--confirmar";

  return createPortal(
    <div
      className="dv-dialogo-confirmacao-overlay"
      role="presentation"
      onClick={processando ? undefined : aoCancelar}
    >
      <div
        className="dv-dialogo-confirmacao-painel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idMensagem}
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="dv-dialogo-confirmacao-cabecalho">
          <h2 id={idTitulo} className="dv-dialogo-confirmacao-titulo">
            {titulo}
          </h2>
        </header>

        <div className="dv-dialogo-confirmacao-corpo">
          <p id={idMensagem} className="dv-dialogo-confirmacao-mensagem">
            {mensagem}
          </p>
        </div>

        <footer className="dv-dialogo-confirmacao-rodape">
          <button
            type="button"
            className="dv-dialogo-confirmacao-btn dv-dialogo-confirmacao-btn--cancelar"
            disabled={processando}
            onClick={aoCancelar}
          >
            {rotuloCancelar}
          </button>
          <button
            type="button"
            className={classeConfirmar}
            disabled={processando}
            onClick={aoConfirmar}
          >
            {processando ? "Aguarde…" : rotuloConfirmar}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
