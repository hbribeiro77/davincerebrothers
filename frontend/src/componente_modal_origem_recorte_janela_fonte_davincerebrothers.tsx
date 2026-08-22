import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { formatarSegundosComoMmSsDavincerebrothers } from "./modulo_util_duracao_timeline_cues_davincerebrothers.ts";
import { clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers } from "./modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts";

import "./estilos_css_modal_origem_recorte_janela_fonte_davincerebrothers.css";

export type PropsComponenteModalOrigemRecorteJanelaFonteDavincerebrothers = {
  aberto: boolean;
  urlVideoSrc: string;
  titulo?: string;
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
  duracaoFonteSegundos: number;
  onFechar: () => void;
  onAplicar: (inicioVideo: number, fimVideo: number) => void;
};

const FOLGA_MIN_JANELA_ORIGEM = 0.05;
const MARGEM_FIM_TRECHO_SEGUNDOS = 0.05;

function formatarTempoOrigemDavincerebrothers(segundos: number): string {
  const s = Math.max(0, Number(segundos) || 0);
  const m = Math.floor(s / 60);
  const resto = s - m * 60;
  return `${m}:${resto.toFixed(2).padStart(5, "0")}`;
}

function clampJanelaRascunhoOrigemDavincerebrothers(
  inicio: number,
  fim: number,
  duracaoFonte: number,
): { inicioVideoSegundos: number; fimVideoSegundos: number } {
  const r = clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers(
    inicio,
    fim,
    duracaoFonte,
  );
  return {
    inicioVideoSegundos: r.inicioVideoSegundos,
    fimVideoSegundos: r.fimVideoSegundos,
  };
}

function marcarExtremoJanelaOrigemDavincerebrothers(
  campo: "inicio" | "fim",
  tempoSegundos: number,
  inicioAtual: number,
  fimAtual: number,
  duracaoFonte: number,
  duracaoLivre: boolean,
): { inicioVideoSegundos: number; fimVideoSegundos: number } {
  const t = Math.max(0, tempoSegundos);
  const duracao = Math.max(FOLGA_MIN_JANELA_ORIGEM, fimAtual - inicioAtual);
  let inicio = inicioAtual;
  let fim = fimAtual;
  if (duracaoLivre) {
    if (campo === "inicio") {
      inicio = t;
      if (fim < inicio + FOLGA_MIN_JANELA_ORIGEM) {
        fim = inicio + FOLGA_MIN_JANELA_ORIGEM;
      }
    } else {
      fim = Math.max(FOLGA_MIN_JANELA_ORIGEM, t);
      if (inicio > fim - FOLGA_MIN_JANELA_ORIGEM) {
        inicio = Math.max(0, fim - FOLGA_MIN_JANELA_ORIGEM);
      }
    }
  } else if (campo === "inicio") {
    inicio = t;
    fim = t + duracao;
  } else {
    fim = Math.max(t, FOLGA_MIN_JANELA_ORIGEM);
    inicio = Math.max(0, fim - duracao);
    if (inicio === 0 && fim - inicio < duracao - 1e-9) {
      fim = duracao;
    }
  }
  return clampJanelaRascunhoOrigemDavincerebrothers(inicio, fim, duracaoFonte);
}

export function ComponenteModalOrigemRecorteJanelaFonteDavincerebrothers({
  aberto,
  urlVideoSrc,
  titulo,
  inicioVideoSegundos,
  fimVideoSegundos,
  duracaoFonteSegundos,
  onFechar,
  onAplicar,
}: PropsComponenteModalOrigemRecorteJanelaFonteDavincerebrothers) {
  const tituloId = useId();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const limitarReproducaoAoTrechoRef = useRef(false);
  const [inicioRascunho, setInicioRascunho] = useState(inicioVideoSegundos);
  const [fimRascunho, setFimRascunho] = useState(fimVideoSegundos);
  const [marcarExtremos, setMarcarExtremos] = useState(true);
  const [audioOrigemAtivo, setAudioOrigemAtivo] = useState(true);
  const [duracaoFonteLocal, setDuracaoFonteLocal] = useState(duracaoFonteSegundos);
  const [tempoAtual, setTempoAtual] = useState(0);
  const [pausado, setPausado] = useState(true);
  const [erroRecorte, setErroRecorte] = useState<string | null>(null);
  const rascunhoRef = useRef({ inicio: inicioVideoSegundos, fim: fimVideoSegundos });
  rascunhoRef.current = { inicio: inicioRascunho, fim: fimRascunho };

  const rascunhoSujo =
    Math.abs(inicioRascunho - inicioVideoSegundos) > 1e-6 ||
    Math.abs(fimRascunho - fimVideoSegundos) > 1e-6;

  useEffect(() => {
    if (!aberto) {
      return;
    }
    setInicioRascunho(inicioVideoSegundos);
    setFimRascunho(fimVideoSegundos);
    setMarcarExtremos(true);
    setErroRecorte(null);
    setDuracaoFonteLocal(duracaoFonteSegundos);
  }, [aberto, inicioVideoSegundos, fimVideoSegundos, duracaoFonteSegundos]);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = !audioOrigemAtivo;
  }, [aberto, audioOrigemAtivo]);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    const video = videoRef.current;
    if (!video) {
      return;
    }
    const ini = Math.max(0, inicioRascunho);
    const aplicarSeek = () => {
      try {
        video.currentTime = ini;
      } catch {
        /* seek prematuro */
      }
      video.pause();
      setTempoAtual(ini);
      setPausado(true);
    };
    if (video.readyState >= 1) {
      aplicarSeek();
      return;
    }
    const aoMeta = () => {
      video.removeEventListener("loadedmetadata", aoMeta);
      aplicarSeek();
    };
    video.addEventListener("loadedmetadata", aoMeta);
    return () => video.removeEventListener("loadedmetadata", aoMeta);
  }, [aberto, urlVideoSrc, inicioVideoSegundos]);

  const aplicarDuracaoFonteDoVideo = useCallback(() => {
    const video = videoRef.current;
    const dur = Number(video?.duration);
    if (!(dur > 0) || !Number.isFinite(dur)) {
      return;
    }
    setDuracaoFonteLocal(dur);
    const r = clampJanelaRascunhoOrigemDavincerebrothers(
      rascunhoRef.current.inicio,
      rascunhoRef.current.fim,
      dur,
    );
    setInicioRascunho(r.inicioVideoSegundos);
    setFimRascunho(r.fimVideoSegundos);
  }, []);

  const marcarPontoRecorte = useCallback(
    (campo: "inicio" | "fim") => {
      const video = videoRef.current;
      if (!video) {
        setErroRecorte("O vídeo da origem ainda não está pronto.");
        return;
      }
      const marcado = marcarExtremoJanelaOrigemDavincerebrothers(
        campo,
        video.currentTime || 0,
        inicioRascunho,
        fimRascunho,
        duracaoFonteLocal,
        marcarExtremos,
      );
      setInicioRascunho(marcado.inicioVideoSegundos);
      setFimRascunho(marcado.fimVideoSegundos);
      setErroRecorte(null);
    },
    [duracaoFonteLocal, fimRascunho, inicioRascunho, marcarExtremos],
  );

  const descartarRascunho = useCallback(() => {
    setInicioRascunho(inicioVideoSegundos);
    setFimRascunho(fimVideoSegundos);
    setErroRecorte(null);
  }, [fimVideoSegundos, inicioVideoSegundos]);

  const aplicarEFechar = useCallback(() => {
    const r = clampJanelaRascunhoOrigemDavincerebrothers(
      inicioRascunho,
      fimRascunho,
      duracaoFonteLocal,
    );
    onAplicar(r.inicioVideoSegundos, r.fimVideoSegundos);
    onFechar();
  }, [duracaoFonteLocal, fimRascunho, inicioRascunho, onAplicar, onFechar]);

  const tentarFechar = useCallback(() => {
    if (
      rascunhoSujo &&
      !window.confirm("Há recortes não aplicados. Fechar e descartar?")
    ) {
      return;
    }
    onFechar();
  }, [onFechar, rascunhoSujo]);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        evento.stopPropagation();
        tentarFechar();
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, tentarFechar]);

  if (!aberto) {
    return null;
  }

  const duracaoRascunho = Math.max(0, fimRascunho - inicioRascunho);
  const duracaoBarra = Math.max(duracaoFonteLocal, fimRascunho, 0.05);

  return createPortal(
    <div className="dv-modal-origem-recorte-root" role="presentation">
      <button
        type="button"
        className="dv-modal-origem-recorte-backdrop"
        aria-label="Fechar"
        onClick={tentarFechar}
      />
      <div
        className="dv-modal-origem-recorte-painel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
      >
        <header className="dv-modal-origem-recorte-cabecalho">
          <h2 id={tituloId} className="dv-modal-origem-recorte-titulo">
            {titulo?.trim() || "Trecho na origem"}
          </h2>
          <button
            type="button"
            className="dv-modal-origem-recorte-btn-icone"
            aria-label="Fechar"
            title="Fechar"
            onClick={tentarFechar}
          >
            ×
          </button>
        </header>

        <div className="dv-modal-origem-recorte-corpo">
          <div className="dv-modal-origem-recorte-player-wrap">
            {urlVideoSrc ? (
              <video
                ref={videoRef}
                className="dv-modal-origem-recorte-video"
                src={urlVideoSrc}
                preload="metadata"
                onLoadedMetadata={aplicarDuracaoFonteDoVideo}
                onTimeUpdate={(evento) => {
                  const video = evento.currentTarget;
                  const t = video.currentTime || 0;
                  setTempoAtual(t);
                  if (
                    limitarReproducaoAoTrechoRef.current &&
                    t >= fimRascunho - MARGEM_FIM_TRECHO_SEGUNDOS
                  ) {
                    limitarReproducaoAoTrechoRef.current = false;
                    video.pause();
                    video.currentTime = Math.max(
                      inicioRascunho,
                      fimRascunho - MARGEM_FIM_TRECHO_SEGUNDOS,
                    );
                    setPausado(true);
                  }
                }}
                onPlay={() => {
                  limitarReproducaoAoTrechoRef.current = true;
                  setPausado(false);
                }}
                onPause={() => setPausado(true)}
              />
            ) : (
              <p className="dv-modal-origem-recorte-placeholder">
                Sem vídeo de origem nesta cue.
              </p>
            )}
          </div>

          <div className="dv-modal-origem-recorte-controles">
            <button
              type="button"
              onClick={() => {
                const video = videoRef.current;
                if (!video) {
                  return;
                }
                if (video.paused) {
                  if (
                    video.currentTime < inicioRascunho ||
                    video.currentTime >= fimRascunho - MARGEM_FIM_TRECHO_SEGUNDOS
                  ) {
                    try {
                      video.currentTime = inicioRascunho;
                    } catch {
                      /* ignore */
                    }
                  }
                  limitarReproducaoAoTrechoRef.current = true;
                  void video.play().catch(() => undefined);
                } else {
                  video.pause();
                }
              }}
            >
              {pausado ? "Play" : "Pausar"}
            </button>
            <input
              type="range"
              min={0}
              max={duracaoBarra}
              step={0.01}
              value={Math.min(tempoAtual, duracaoBarra)}
              aria-label="Tempo na origem"
              onChange={(evento) => {
                const video = videoRef.current;
                const t = Number(evento.target.value);
                if (video) {
                  try {
                    video.currentTime = t;
                  } catch {
                    /* ignore */
                  }
                }
                setTempoAtual(t);
              }}
            />
            <span className="dv-modal-origem-recorte-tempo">
              {formatarTempoOrigemDavincerebrothers(tempoAtual)}
              {" / "}
              {formatarSegundosComoMmSsDavincerebrothers(duracaoBarra)}
            </span>
          </div>

          <div className="dv-modal-origem-recorte-barra">
            <p className="dv-modal-origem-recorte-tempos">
              {formatarTempoOrigemDavincerebrothers(inicioRascunho)}
              {" – "}
              {formatarTempoOrigemDavincerebrothers(fimRascunho)}
              {" · "}
              {formatarTempoOrigemDavincerebrothers(duracaoRascunho)}
              {rascunhoSujo ? " · rascunho" : ""}
            </p>
            <button
              type="button"
              className="dv-modal-origem-recorte-btn"
              title="Início = tempo atual"
              onClick={() => marcarPontoRecorte("inicio")}
            >
              Início
            </button>
            <button
              type="button"
              className="dv-modal-origem-recorte-btn"
              title="Fim = tempo atual"
              onClick={() => marcarPontoRecorte("fim")}
            >
              Fim
            </button>
            <label className="dv-modal-origem-recorte-check">
              <input
                type="checkbox"
                checked={marcarExtremos}
                onChange={(evento) => setMarcarExtremos(evento.target.checked)}
              />
              <span>Marcar extremos</span>
            </label>
            <label className="dv-modal-origem-recorte-check">
              <input
                type="checkbox"
                checked={audioOrigemAtivo}
                onChange={(evento) => setAudioOrigemAtivo(evento.target.checked)}
              />
              <span>Áudio da origem</span>
            </label>
          </div>
          {erroRecorte ? (
            <p className="dv-modal-origem-recorte-erro" role="alert">
              {erroRecorte}
            </p>
          ) : (
            <p className="dv-modal-origem-recorte-ajuda">
              {marcarExtremos
                ? "Marque início e fim no tempo atual — a duração da janela muda (1:1 com a timeline)."
                : "Duração fixa: o outro extremo acompanha para manter o tamanho da janela."}
            </p>
          )}
        </div>

        <footer className="dv-modal-origem-recorte-rodape">
          <button type="button" disabled={!rascunhoSujo} onClick={descartarRascunho}>
            Descartar
          </button>
          <button
            type="button"
            className="dv-modal-origem-recorte-aplicar"
            onClick={aplicarEFechar}
          >
            Usar no editor
          </button>
          <button type="button" onClick={tentarFechar}>
            Fechar
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
