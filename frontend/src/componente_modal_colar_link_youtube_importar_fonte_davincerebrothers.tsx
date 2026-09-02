import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

import { validarENormalizarUrlVideoYoutubeDavincerebrothers } from "./modulo_util_validar_url_video_youtube_importar_fonte_davincerebrothers.ts";

import "./estilos_css_modal_colar_link_youtube_importar_fonte_davincerebrothers.css";

export type PropsComponenteModalColarLinkYoutubeImportarFonteDavincerebrothers = {
  aberto: boolean;
  importando: boolean;
  onFechar: () => void;
  onConfirmar: (urlNormalizada: string) => void;
};

export function ComponenteModalColarLinkYoutubeImportarFonteDavincerebrothers({
  aberto,
  importando,
  onFechar,
  onConfirmar,
}: PropsComponenteModalColarLinkYoutubeImportarFonteDavincerebrothers) {
  const tituloId = useId();
  const campoId = useId();
  const [url, setUrl] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (aberto) {
      setUrl("");
      setErro("");
    }
  }, [aberto]);

  if (!aberto) {
    return null;
  }

  function aoConfirmarDavincerebrothers() {
    const resultado = validarENormalizarUrlVideoYoutubeDavincerebrothers(url);
    if (!resultado.ok) {
      setErro(resultado.motivo);
      return;
    }
    setErro("");
    onConfirmar(resultado.url);
  }

  return createPortal(
    <div className="dv-modal-colar-youtube-overlay" role="presentation">
      <button
        type="button"
        className="dv-modal-colar-youtube-backdrop"
        aria-label="Fechar"
        disabled={importando}
        onClick={onFechar}
      />
      <div
        className="dv-modal-colar-youtube"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
      >
        <header className="dv-modal-colar-youtube-cabecalho">
          <h2 id={tituloId} className="dv-modal-colar-youtube-titulo">
            Colar link do YouTube
          </h2>
          <button
            type="button"
            className="dv-modal-colar-youtube-fechar"
            aria-label="Fechar"
            disabled={importando}
            onClick={onFechar}
          >
            ×
          </button>
        </header>
        <p className="dv-modal-colar-youtube-ajuda">
          Cole o link de um vídeo (watch, youtu.be ou Shorts). Playlists não são importadas.
        </p>
        <label className="dv-modal-colar-youtube-campo" htmlFor={campoId}>
          Link
          <input
            id={campoId}
            type="url"
            value={url}
            disabled={importando}
            placeholder="https://www.youtube.com/watch?v=…"
            autoFocus
            onChange={(evento) => {
              setUrl(evento.target.value);
              if (erro) setErro("");
            }}
            onKeyDown={(evento) => {
              if (evento.key === "Enter") {
                evento.preventDefault();
                aoConfirmarDavincerebrothers();
              }
            }}
          />
        </label>
        {erro ? (
          <p className="dv-modal-colar-youtube-erro" role="alert">
            {erro}
          </p>
        ) : null}
        <div className="dv-modal-colar-youtube-acoes">
          <button
            type="button"
            className="dv-btn dv-btn-secundario"
            disabled={importando}
            onClick={onFechar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="dv-btn dv-btn-primario"
            disabled={importando}
            onClick={aoConfirmarDavincerebrothers}
          >
            {importando ? "Baixando…" : "Importar"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
