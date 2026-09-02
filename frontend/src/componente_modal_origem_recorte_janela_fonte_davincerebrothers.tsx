import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ComponentePlayerVideoControlesEFaixaCuesDavincerebrothers } from "./componente_player_video_controles_e_faixa_cues_davincerebrothers.tsx";
import { usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers } from "./hook_usar_dialogo_confirmacao_acao_ui_substituindo_window_confirm_davincerebrothers.tsx";
import { clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers } from "./modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts";
import { montarOpcoesConfirmacaoDescartarRecortesOrigemDavincerebrothers } from "./modulo_util_opcoes_dialogo_confirmacao_acao_ui_davincerebrothers.ts";
import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

import "./estilos_css_modal_origem_recorte_janela_fonte_davincerebrothers.css";

export type RecorteOrigemCueDavincerebrothers = {
  indice: number;
  inicioVideo: number;
  fimVideo: number;
};

export type PropsComponenteModalOrigemRecorteJanelaFonteDavincerebrothers = {
  aberto: boolean;
  urlVideoSrc: string;
  cues: CueProjetoUiDavincerebrothers[];
  indiceCueInicial: number;
  duracaoFonteSegundos: number;
  onFechar: () => void;
  onAplicar: (recortes: RecorteOrigemCueDavincerebrothers[]) => void;
};

const FOLGA_MIN_JANELA_ORIGEM = 0.05;

type JanelaRascunhoOrigemDavincerebrothers = {
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
};

function formatarTempoOrigemDavincerebrothers(segundos: number): string {
  const s = Math.max(0, Number(segundos) || 0);
  const m = Math.floor(s / 60);
  const resto = s - m * 60;
  return `${m}:${resto.toFixed(2).padStart(5, "0")}`;
}

function formatarDuracaoCurtaOrigemDavincerebrothers(segundos: number): string {
  const arred = Math.max(0, Math.round(segundos));
  if (arred < 60) {
    return `${arred}s`;
  }
  const minutos = Math.floor(arred / 60);
  const resto = arred % 60;
  return resto === 0 ? `${minutos}min` : `${minutos}min ${resto}s`;
}

function clonarJanelasDasCuesDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
): JanelaRascunhoOrigemDavincerebrothers[] {
  return cues.map((cue) => ({
    inicioVideoSegundos: cue.inicioVideoSegundos,
    fimVideoSegundos: cue.fimVideoSegundos,
  }));
}

function clampJanelaRascunhoOrigemDavincerebrothers(
  inicio: number,
  fim: number,
  duracaoFonte: number,
): JanelaRascunhoOrigemDavincerebrothers {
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
): JanelaRascunhoOrigemDavincerebrothers {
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
  cues,
  indiceCueInicial,
  duracaoFonteSegundos,
  onFechar,
  onAplicar,
}: PropsComponenteModalOrigemRecorteJanelaFonteDavincerebrothers) {
  const tituloId = useId();
  const { pedirConfirmacao, elementoDialogoConfirmacao } =
    usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [indiceAtivo, setIndiceAtivo] = useState(indiceCueInicial);
  const [janelasRascunho, setJanelasRascunho] = useState(() =>
    clonarJanelasDasCuesDavincerebrothers(cues),
  );
  const [maximizado, setMaximizado] = useState(false);
  const [marcarExtremos, setMarcarExtremos] = useState(true);
  const [audioOrigemAtivo, setAudioOrigemAtivo] = useState(true);
  const [duracaoFonteLocal, setDuracaoFonteLocal] = useState(duracaoFonteSegundos);
  const [pausado, setPausado] = useState(true);
  const [erroRecorte, setErroRecorte] = useState<string | null>(null);
  const janelasRascunhoRef = useRef(janelasRascunho);
  janelasRascunhoRef.current = janelasRascunho;
  const indiceAtivoRef = useRef(indiceAtivo);
  indiceAtivoRef.current = indiceAtivo;

  const idFonteEscopo = cues[indiceCueInicial]?.idFonteVideo || "";
  const indicesMesmaOrigem = useMemo(
    () =>
      cues
        .map((_, indice) => indice)
        .filter((indice) => !idFonteEscopo || cues[indice].idFonteVideo === idFonteEscopo),
    [cues, idFonteEscopo],
  );

  const janelaAtiva = janelasRascunho[indiceAtivo];
  const inicioRascunho = janelaAtiva?.inicioVideoSegundos ?? 0;
  const fimRascunho = janelaAtiva?.fimVideoSegundos ?? FOLGA_MIN_JANELA_ORIGEM;

  const rascunhoSujo = janelasRascunho.some((janela, indice) => {
    const original = cues[indice];
    if (!original) {
      return false;
    }
    return (
      Math.abs(janela.inicioVideoSegundos - original.inicioVideoSegundos) > 1e-6 ||
      Math.abs(janela.fimVideoSegundos - original.fimVideoSegundos) > 1e-6
    );
  });

  useEffect(() => {
    if (!aberto) {
      return;
    }
    setIndiceAtivo(indiceCueInicial);
    setJanelasRascunho(clonarJanelasDasCuesDavincerebrothers(cues));
    setMarcarExtremos(true);
    setErroRecorte(null);
    setDuracaoFonteLocal(duracaoFonteSegundos);
    setMaximizado(false);
  }, [aberto, cues, duracaoFonteSegundos, indiceCueInicial]);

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

  const seekParaInicioDaAtiva = useCallback((inicio: number) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    const ini = Math.max(0, inicio);
    const aplicarSeek = () => {
      try {
        video.currentTime = ini;
      } catch {
        /* seek prematuro */
      }
      video.pause();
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
  }, []);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    seekParaInicioDaAtiva(inicioRascunho);
  }, [aberto, urlVideoSrc, indiceCueInicial, seekParaInicioDaAtiva]);

  const aplicarDuracaoFonteDoVideo = useCallback(() => {
    const video = videoRef.current;
    const dur = Number(video?.duration);
    if (!(dur > 0) || !Number.isFinite(dur)) {
      return;
    }
    setDuracaoFonteLocal(dur);
    setJanelasRascunho((atual) =>
      atual.map((janela) =>
        clampJanelaRascunhoOrigemDavincerebrothers(
          janela.inicioVideoSegundos,
          janela.fimVideoSegundos,
          dur,
        ),
      ),
    );
  }, []);

  const atualizarJanelaAtiva = useCallback((proxima: JanelaRascunhoOrigemDavincerebrothers) => {
    const indice = indiceAtivoRef.current;
    setJanelasRascunho((atual) =>
      atual.map((janela, i) => (i === indice ? proxima : janela)),
    );
  }, []);

  const marcarPontoRecorte = useCallback(
    (campo: "inicio" | "fim") => {
      const video = videoRef.current;
      if (!video) {
        setErroRecorte("O vídeo da origem ainda não está pronto.");
        return;
      }
      const atual = janelasRascunhoRef.current[indiceAtivoRef.current];
      if (!atual) {
        return;
      }
      const marcado = marcarExtremoJanelaOrigemDavincerebrothers(
        campo,
        video.currentTime || 0,
        atual.inicioVideoSegundos,
        atual.fimVideoSegundos,
        duracaoFonteLocal,
        marcarExtremos,
      );
      atualizarJanelaAtiva(marcado);
      setErroRecorte(null);
    },
    [atualizarJanelaAtiva, duracaoFonteLocal, marcarExtremos],
  );

  const selecionarCue = useCallback(
    (indice: number) => {
      const janela = janelasRascunhoRef.current[indice];
      if (!janela) {
        return;
      }
      setIndiceAtivo(indice);
      seekParaInicioDaAtiva(janela.inicioVideoSegundos);
    },
    [seekParaInicioDaAtiva],
  );

  const tocarTrechoDaCue = useCallback(
    (indice: number) => {
      const video = videoRef.current;
      const janela = janelasRascunhoRef.current[indice];
      if (!video || !janela) {
        return;
      }
      if (indiceAtivoRef.current === indice && !video.paused) {
        video.pause();
        return;
      }
      setIndiceAtivo(indice);
      try {
        video.currentTime = janela.inicioVideoSegundos;
      } catch {
        /* ignore */
      }
      void video.play().catch(() => undefined);
    },
    [],
  );

  const descartarRascunho = useCallback(() => {
    setJanelasRascunho(clonarJanelasDasCuesDavincerebrothers(cues));
    setErroRecorte(null);
  }, [cues]);

  const aplicarEFechar = useCallback(() => {
    const recortes = janelasRascunho
      .map((janela, indice) => {
        const original = cues[indice];
        if (!original) {
          return null;
        }
        const suja =
          Math.abs(janela.inicioVideoSegundos - original.inicioVideoSegundos) > 1e-6 ||
          Math.abs(janela.fimVideoSegundos - original.fimVideoSegundos) > 1e-6;
        if (!suja) {
          return null;
        }
        const r = clampJanelaRascunhoOrigemDavincerebrothers(
          janela.inicioVideoSegundos,
          janela.fimVideoSegundos,
          duracaoFonteLocal,
        );
        return {
          indice,
          inicioVideo: r.inicioVideoSegundos,
          fimVideo: r.fimVideoSegundos,
        };
      })
      .filter((item): item is RecorteOrigemCueDavincerebrothers => item != null);
    if (recortes.length > 0) {
      onAplicar(recortes);
    }
    onFechar();
  }, [cues, duracaoFonteLocal, janelasRascunho, onAplicar, onFechar]);

  const tentarFechar = useCallback(async () => {
    if (rascunhoSujo) {
      const ok = await pedirConfirmacao(
        montarOpcoesConfirmacaoDescartarRecortesOrigemDavincerebrothers(),
      );
      if (!ok) {
        return;
      }
    }
    onFechar();
  }, [onFechar, pedirConfirmacao, rascunhoSujo]);

  useEffect(() => {
    if (!aberto) {
      return;
    }
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        evento.stopPropagation();
        if (maximizado) {
          setMaximizado(false);
          return;
        }
        tentarFechar();
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, maximizado, tentarFechar]);

  if (!aberto) {
    return null;
  }

  const duracaoRascunho = Math.max(0, fimRascunho - inicioRascunho);
  const cuesComJanelasRascunho = cues.map((cue, indice) => {
    const janela = janelasRascunho[indice];
    if (!janela) {
      return cue;
    }
    return {
      ...cue,
      inicioVideoSegundos: janela.inicioVideoSegundos,
      fimVideoSegundos: janela.fimVideoSegundos,
    };
  });

  const conteudoRecorteNaLinhaAcoes = (
    <div className="dv-modal-origem-recorte-barra">
      <span className="dv-modal-origem-recorte-divisor" aria-hidden="true" />
      <div className="dv-modal-origem-recorte-grupo-janela">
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
        <details className="dv-modal-origem-recorte-ajuda-details">
          <summary
            className="dv-modal-origem-recorte-ajuda-resumo"
            aria-label="Como marcar o recorte"
            title="Como marcar o recorte"
          >
            ?
          </summary>
          <p className="dv-modal-origem-recorte-ajuda-popover">
            {marcarExtremos
              ? "Marque início e fim no tempo atual — a duração da janela muda (1:1 com a timeline)."
              : "Duração fixa: o outro extremo acompanha para manter o tamanho da janela."}
          </p>
        </details>
      </div>
      <label className="dv-modal-origem-recorte-check dv-modal-origem-recorte-check--direita">
        <span className="dv-modal-origem-recorte-divisor" aria-hidden="true" />
        <input
          type="checkbox"
          checked={audioOrigemAtivo}
          onChange={(evento) => setAudioOrigemAtivo(evento.target.checked)}
        />
        <span>Áudio da origem</span>
      </label>
    </div>
  );

  return createPortal(
    <>
    <div
      className={
        "dv-modal-origem-recorte-root" +
        (maximizado ? " dv-modal-origem-recorte-root--maximizado" : "")
      }
      role="presentation"
    >
      {!maximizado ? (
        <button
          type="button"
          className="dv-modal-origem-recorte-backdrop"
          aria-label="Fechar"
          onClick={tentarFechar}
        />
      ) : null}
      <div
        className={
          "dv-modal-origem-recorte-painel" +
          (maximizado ? " dv-modal-origem-recorte-painel--maximizado" : "")
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
      >
        <header className="dv-modal-origem-recorte-cabecalho">
          <h2 id={tituloId} className="dv-modal-origem-recorte-titulo">
            {`Origem — cue #${indiceAtivo + 1}`}
          </h2>
          <div className="dv-modal-origem-recorte-cabecalho-acoes">
            <button
              type="button"
              className="dv-modal-origem-recorte-btn-icone"
              aria-label={maximizado ? "Restaurar tamanho da janela" : "Maximizar janela"}
              title={maximizado ? "Restaurar" : "Maximizar"}
              onClick={() => setMaximizado((atual) => !atual)}
            >
              {maximizado ? "▢" : "□"}
            </button>
            <button
              type="button"
              className="dv-modal-origem-recorte-btn-icone"
              aria-label="Fechar"
              title="Fechar"
              onClick={tentarFechar}
            >
              ×
            </button>
          </div>
        </header>

        <div className="dv-modal-origem-recorte-corpo">
          <div className="dv-modal-origem-recorte-col-player">
            <div className="dv-modal-origem-recorte-player-wrap">
              <ComponentePlayerVideoControlesEFaixaCuesDavincerebrothers
                urlVideoSrc={urlVideoSrc}
                videoRef={videoRef}
                cues={cuesComJanelasRascunho}
                indiceCueAtiva={indiceAtivo}
                aoClicarCue={setIndiceAtivo}
                legendasLigadas={false}
                modoReproducao="fonte"
                duracaoFonteSegundos={duracaoFonteLocal}
                classNameEnvoltorio="dv-modal-origem-recorte-player-envoltorio"
                classNameVideo="dv-modal-origem-recorte-video"
                conteudoExtraNaLinhaAcoes={conteudoRecorteNaLinhaAcoes}
                aoLoadedMetadata={aplicarDuracaoFonteDoVideo}
                limitarAoTrechoDaCueAtiva
                aoPlay={() => {
                  setPausado(false);
                }}
                aoPause={() => setPausado(true)}
              />
            </div>
            {erroRecorte ? (
              <p className="dv-modal-origem-recorte-erro" role="alert">
                {erroRecorte}
              </p>
            ) : null}
          </div>

          <aside className="dv-modal-origem-recorte-col-trechos" aria-label="Trechos nesta origem">
            <p className="dv-modal-origem-recorte-col-trechos-titulo">
              Nesta origem ({indicesMesmaOrigem.length}
              {cues.length !== indicesMesmaOrigem.length ? ` de ${cues.length}` : ""})
            </p>
            <ul className="dv-modal-origem-recorte-trechos-lista">
              {indicesMesmaOrigem.map((indice) => {
                const janela = janelasRascunho[indice];
                const cue = cues[indice];
                if (!janela || !cue) {
                  return null;
                }
                const ativa = indice === indiceAtivo;
                const tocando = ativa && !pausado;
                const ini = Math.max(0, janela.inicioVideoSegundos);
                const fim = Math.max(ini + FOLGA_MIN_JANELA_ORIGEM, janela.fimVideoSegundos);
                const original = cues[indice];
                const cardSujo =
                  Math.abs(janela.inicioVideoSegundos - original.inicioVideoSegundos) > 1e-6 ||
                  Math.abs(janela.fimVideoSegundos - original.fimVideoSegundos) > 1e-6;
                return (
                  <li
                    key={cue.id}
                    className={
                      "dv-modal-origem-recorte-trecho-card" +
                      (ativa ? " dv-modal-origem-recorte-trecho-card--ativo" : "")
                    }
                    aria-current={ativa ? "true" : undefined}
                    onClick={() => selecionarCue(indice)}
                  >
                    <div className="dv-modal-origem-recorte-trecho-topo">
                      <span className="dv-modal-origem-recorte-trecho-numero">
                        #{indice + 1}
                        {cardSujo ? " ·" : ""}
                      </span>
                      <span className="dv-modal-origem-recorte-trecho-duracao">
                        {formatarDuracaoCurtaOrigemDavincerebrothers(fim - ini)}
                      </span>
                    </div>
                    <p className="dv-modal-origem-recorte-trecho-tempos">
                      {formatarTempoOrigemDavincerebrothers(ini)}
                      {" – "}
                      {formatarTempoOrigemDavincerebrothers(fim)}
                    </p>
                    {cue.texto.trim() || cue.semNarracao ? (
                      <p className="dv-modal-origem-recorte-trecho-texto">
                        {cue.audio === "silencio" || cue.semNarracao
                          ? "Sem narração"
                          : cue.texto.trim()}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      className={
                        "dv-modal-origem-recorte-trecho-play" +
                        (tocando ? " dv-modal-origem-recorte-trecho-play--tocando" : "")
                      }
                      onClick={(evento) => {
                        evento.stopPropagation();
                        tocarTrechoDaCue(indice);
                      }}
                    >
                      {tocando ? "Pausar" : "Play"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>

        <footer className="dv-modal-origem-recorte-rodape">
          <button
            type="button"
            className="dv-modal-origem-recorte-btn-secundario"
            disabled={!rascunhoSujo}
            onClick={descartarRascunho}
          >
            Descartar
          </button>
          <button
            type="button"
            className="dv-modal-origem-recorte-aplicar"
            onClick={aplicarEFechar}
          >
            Usar no editor
          </button>
          <button
            type="button"
            className="dv-modal-origem-recorte-btn-secundario"
            onClick={tentarFechar}
          >
            Fechar
          </button>
        </footer>
      </div>
    </div>
    {elementoDialogoConfirmacao}
    </>,
    document.body,
  );
}
