import type { ReactNode, RefObject } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import {
  currentTimeFonteChegouAoFimDaJanelaCueDavincerebrothers,
  currentTimeFonteEstaAntesDaJanelaCueDavincerebrothers,
  encontrarIndiceCueNoTempoTimelineDavincerebrothers,
  formatarSegundosComoMmSsDavincerebrothers,
  mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers,
  mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers,
  obterTextoOverlayCueNoTempoTimelineDavincerebrothers,
  resolverIndiceCueParaTempoAposReconstruirListaDavincerebrothers,
  somarDuracaoTimelineCuesDavincerebrothers,
} from "./modulo_util_duracao_timeline_cues_davincerebrothers.ts";
import {
  previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers,
  previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers,
} from "./modulo_util_preview_aguardar_troca_src_fonte_cue_antes_do_play_davincerebrothers.ts";

import "./estilos_css_player_video_controles_e_faixa_cues_davincerebrothers.css";

const VELOCIDADES_REPRODUCAO_VIDEO_DAVINCEREBROTHERS = [0.75, 1, 1.25, 1.5, 2] as const;

function obterSrcElementoVideoDavincerebrothers(video: HTMLVideoElement): string {
  return (video.getAttribute("src") || video.currentSrc || "").trim();
}

export type PropsComponentePlayerVideoControlesEFaixaCuesDavincerebrothers = {
  urlVideoSrc: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  cues: CueProjetoUiDavincerebrothers[];
  indiceCueAtiva: number;
  aoClicarCue: (indice: number) => void;
  legendasLigadas: boolean;
  modoReproducao?: "timeline" | "fonte";
  duracaoFonteSegundos?: number;
  classNameEnvoltorio?: string;
  classNameVideo?: string;
  conteudoExtraNaLinhaAcoes?: ReactNode;
  aoLoadedMetadata?: () => void;
  limitarAoTrechoDaCueAtiva?: boolean;
  aoPlay?: () => void;
  aoPause?: () => void;
};

function IconePlayVideoDavincerebrothers() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path fill="currentColor" d="M8 5v14l11-7z" />
    </svg>
  );
}

function IconePauseVideoDavincerebrothers() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path fill="currentColor" d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
    </svg>
  );
}

function IconeVolumeAltoVideoDavincerebrothers() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path
        fill="currentColor"
        d="M3 10v4h4l5 5V5L7 10H3zm13.5 2a4.5 4.5 0 00-2.54-4.06l-.91 1.41A2.96 2.96 0 0115.5 12c0 .96-.46 1.81-1.17 2.35l.91 1.41A4.5 4.5 0 0016.5 12zm2.82-6.36l-.9 1.41A6.96 6.96 0 0119.5 12a6.96 6.96 0 01-1.08 3.95l.9 1.41A8.46 8.46 0 0021.5 12a8.46 8.46 0 00-2.18-6.36z"
      />
    </svg>
  );
}

function IconeVolumeMudoVideoDavincerebrothers() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path
        fill="currentColor"
        d="M16.5 12a4.5 4.5 0 00-2.54-4.06l-.91 1.41A2.96 2.96 0 0115.5 12c0 .96-.46 1.81-1.17 2.35l.91 1.41A4.5 4.5 0 0016.5 12zM3 10v4h4l5 5V5L7 10H3zm14.07-1.36l-1.41-1.41L3 18.59 4.41 20 16.07 8.34z"
      />
    </svg>
  );
}

function ComponenteFaixaCuesTimelineDavincerebrothers({
  cues,
  duracaoSegundos,
  indiceAtiva,
  aoClicarCue,
  usarTemposDaFonte,
}: {
  cues: CueProjetoUiDavincerebrothers[];
  duracaoSegundos: number;
  indiceAtiva: number;
  aoClicarCue: (indice: number) => void;
  usarTemposDaFonte?: boolean;
}) {
  if (!(duracaoSegundos > 0) || cues.length === 0) {
    return null;
  }
  const idFonteFiltro = usarTemposDaFonte ? cues[indiceAtiva]?.idFonteVideo || "" : "";

  return (
    <div className="dv-video-player-faixa-cues" role="list" aria-label="Trechos das cues na timeline">
      {cues.map((cue, indice) => {
        if (idFonteFiltro && cue.idFonteVideo !== idFonteFiltro) {
          return null;
        }
        const inicioBruto = usarTemposDaFonte ? cue.inicioVideoSegundos : cue.inicioTimelineSegundos;
        const fimBruto = usarTemposDaFonte ? cue.fimVideoSegundos : cue.fimTimelineSegundos;
        const inicio = Math.max(0, Math.min(inicioBruto, duracaoSegundos));
        const fim = Math.max(inicio, Math.min(fimBruto, duracaoSegundos));
        const larguraPct = ((fim - inicio) / duracaoSegundos) * 100;
        const esquerdaPct = (inicio / duracaoSegundos) * 100;
        if (!(larguraPct > 0)) {
          return null;
        }
        const ativa = indice === indiceAtiva;
        const rotulo = cue.texto.trim() || `Cue ${indice + 1}`;
        return (
          <button
            key={cue.id || `faixa-cue-${indice}`}
            type="button"
            role="listitem"
            className={
              "dv-video-player-faixa-cues-segmento" +
              (ativa ? " dv-video-player-faixa-cues-segmento--ativa" : "")
            }
            style={{ left: `${esquerdaPct}%`, width: `${larguraPct}%` }}
            title={rotulo}
            aria-label={ativa ? `Cue ${indice + 1} (selecionada)` : `Cue ${indice + 1}`}
            aria-current={ativa ? "true" : undefined}
            onClick={() => aoClicarCue(indice)}
          >
            <span className="dv-video-player-faixa-cues-numero" aria-hidden>
              {indice + 1}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ComponentePlayerVideoControlesEFaixaCuesDavincerebrothers({
  urlVideoSrc,
  videoRef,
  cues,
  indiceCueAtiva,
  aoClicarCue,
  legendasLigadas,
  modoReproducao = "timeline",
  duracaoFonteSegundos = 0,
  classNameEnvoltorio,
  classNameVideo,
  conteudoExtraNaLinhaAcoes,
  aoLoadedMetadata,
  limitarAoTrechoDaCueAtiva = false,
  aoPlay,
  aoPause,
}: PropsComponentePlayerVideoControlesEFaixaCuesDavincerebrothers) {
  const [videoMontado, setVideoMontado] = useState<HTMLVideoElement | null>(null);
  const [tempoAtualSegundos, setTempoAtualSegundos] = useState(0);
  const [pausado, setPausado] = useState(true);
  const [mudo, setMudo] = useState(false);
  const [volume, setVolume] = useState(1);
  const [velocidadeReproducao, setVelocidadeReproducao] = useState(1);
  const [arrastandoBarraProgresso, setArrastandoBarraProgresso] = useState(false);
  const [duracaoFonteVideo, setDuracaoFonteVideo] = useState(0);
  const modoFonte = modoReproducao === "fonte";

  const cuesRef = useRef(cues);
  cuesRef.current = cues;
  const indiceCueAtivaRef = useRef(indiceCueAtiva);
  const indiceCueAtivaPropAnteriorRef = useRef(indiceCueAtiva);
  if (indiceCueAtivaPropAnteriorRef.current !== indiceCueAtiva) {
    indiceCueAtivaRef.current = indiceCueAtiva;
    indiceCueAtivaPropAnteriorRef.current = indiceCueAtiva;
  }
  const aoClicarCueRef = useRef(aoClicarCue);
  aoClicarCueRef.current = aoClicarCue;
  const tempoAtualRef = useRef(tempoAtualSegundos);
  tempoAtualRef.current = tempoAtualSegundos;
  const arrastandoBarraRef = useRef(false);
  const queriaTocarRef = useRef(false);
  const seekTimelinePendenteRef = useRef<number | null>(null);
  const aoPlayRef = useRef(aoPlay);
  aoPlayRef.current = aoPlay;
  const aoPauseRef = useRef(aoPause);
  aoPauseRef.current = aoPause;
  const limitarAoTrechoDaCueAtivaRef = useRef(limitarAoTrechoDaCueAtiva);
  limitarAoTrechoDaCueAtivaRef.current = limitarAoTrechoDaCueAtiva;

  const duracaoSegundos = modoFonte
    ? duracaoFonteVideo > 0
      ? duracaoFonteVideo
      : duracaoFonteSegundos
    : somarDuracaoTimelineCuesDavincerebrothers(cues);
  const textoOverlay = obterTextoOverlayCueNoTempoTimelineDavincerebrothers(
    cues,
    tempoAtualSegundos,
  );

  const atribuirRefVideo = useCallback(
    (elemento: HTMLVideoElement | null) => {
      videoRef.current = elemento;
      setVideoMontado(elemento);
    },
    [videoRef],
  );

  const aplicarCurrentTimeNaFonteDavincerebrothers = useCallback(
    (video: HTMLVideoElement, tempoTimelineSegundos: number, indice: number) => {
      const cue = cuesRef.current[indice];
      if (!cue) {
        return;
      }
      try {
        video.currentTime = mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers(
          cue,
          tempoTimelineSegundos,
        );
      } catch {
        /* seek pode falhar antes do metadata */
      }
    },
    [],
  );

  const aplicarTempoTimelineDavincerebrothers = useCallback(
    (tempoTimelineSegundos: number) => {
      if (modoFonte) {
        const video = videoRef.current;
        const t = Math.max(0, tempoTimelineSegundos);
        setTempoAtualSegundos(t);
        tempoAtualRef.current = t;
        if (video) {
          try {
            video.currentTime = t;
          } catch {
            /* seek prematuro */
          }
        }
        return;
      }
      const lista = cuesRef.current;
      const duracao = somarDuracaoTimelineCuesDavincerebrothers(lista);
      const t = Math.max(0, duracao > 0 ? Math.min(tempoTimelineSegundos, duracao) : tempoTimelineSegundos);
      setTempoAtualSegundos(t);
      tempoAtualRef.current = t;
      const indiceAlvo = encontrarIndiceCueNoTempoTimelineDavincerebrothers(lista, t);
      const indiceAtual = indiceCueAtivaRef.current;
      const video = videoRef.current;
      if (indiceAlvo >= 0 && indiceAlvo !== indiceAtual) {
        const mesmaFonte =
          lista[indiceAlvo]?.idFonteVideo &&
          lista[indiceAlvo].idFonteVideo === lista[indiceAtual]?.idFonteVideo;
        if (mesmaFonte && video) {
          aplicarCurrentTimeNaFonteDavincerebrothers(video, t, indiceAlvo);
        } else {
          seekTimelinePendenteRef.current = t;
        }
        aoClicarCueRef.current(indiceAlvo);
        return;
      }
      if (video && indiceAlvo >= 0) {
        aplicarCurrentTimeNaFonteDavincerebrothers(video, t, indiceAlvo);
      }
    },
    [aplicarCurrentTimeNaFonteDavincerebrothers, modoFonte, videoRef],
  );

  useEffect(() => {
    const lista = cuesRef.current;
    const cue = lista[indiceCueAtiva];
    if (!cue) {
      return;
    }
    if (modoFonte) {
      const video = videoRef.current;
      try {
        if (video) {
          video.currentTime = cue.inicioVideoSegundos;
        }
      } catch {
        /* seek prematuro */
      }
      setTempoAtualSegundos(cue.inicioVideoSegundos);
      tempoAtualRef.current = cue.inicioVideoSegundos;
      return;
    }
    const t = tempoAtualRef.current;
    const dentro = t >= cue.inicioTimelineSegundos && t < cue.fimTimelineSegundos;
    const noFimUltima =
      indiceCueAtiva === lista.length - 1 && t >= cue.fimTimelineSegundos;
    const video = videoRef.current;
    if (
      video &&
      previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers({
        srcVideo: obterSrcElementoVideoDavincerebrothers(video),
        idFonteDaCueAtiva: cue.idFonteVideo,
      })
    ) {
      if (seekTimelinePendenteRef.current == null) {
        seekTimelinePendenteRef.current =
          dentro || noFimUltima ? t : cue.inicioTimelineSegundos;
      }
      queriaTocarRef.current = queriaTocarRef.current || !video.paused;
      return;
    }
    if (dentro || noFimUltima) {
      const video = videoRef.current;
      const pendente = seekTimelinePendenteRef.current;
      if (pendente != null) {
        seekTimelinePendenteRef.current = null;
      }
      const alvoTimeline = pendente ?? t;
      if (video) {
        const alvoFonte = mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers(
          cue,
          alvoTimeline,
        );
        if (Math.abs((video.currentTime || 0) - alvoFonte) > 0.08) {
          aplicarCurrentTimeNaFonteDavincerebrothers(video, alvoTimeline, indiceCueAtiva);
        }
      }
      return;
    }
    aplicarTempoTimelineDavincerebrothers(cue.inicioTimelineSegundos);
  }, [
    aplicarCurrentTimeNaFonteDavincerebrothers,
    aplicarTempoTimelineDavincerebrothers,
    indiceCueAtiva,
    modoFonte,
    videoRef,
  ]);

  useEffect(() => {
    if (modoFonte) {
      return;
    }
    const lista = cues;
    const resolucao = resolverIndiceCueParaTempoAposReconstruirListaDavincerebrothers(
      lista,
      tempoAtualRef.current,
      indiceCueAtivaRef.current,
    );
    if (resolucao.indice < 0 || resolucao.indice === indiceCueAtivaRef.current) {
      return;
    }
    if (resolucao.deveSeek) {
      return;
    }
    indiceCueAtivaRef.current = resolucao.indice;
    aoClicarCueRef.current(resolucao.indice);
  }, [cues, modoFonte]);

  useEffect(() => {
    const video = videoMontado;
    if (!video) {
      return;
    }

    const aoTimeUpdate = () => {
      if (arrastandoBarraRef.current) {
        return;
      }
      if (modoFonte) {
        const t = video.currentTime || 0;
        setTempoAtualSegundos(t);
        tempoAtualRef.current = t;
        if (limitarAoTrechoDaCueAtivaRef.current && !video.paused) {
          const cueFonte = cuesRef.current[indiceCueAtivaRef.current];
          if (cueFonte && t >= cueFonte.fimVideoSegundos - 0.05) {
            queriaTocarRef.current = false;
            video.pause();
            try {
              video.currentTime = Math.max(
                cueFonte.inicioVideoSegundos,
                cueFonte.fimVideoSegundos - 0.05,
              );
            } catch {
              /* seek prematuro */
            }
          }
        }
        return;
      }
      const lista = cuesRef.current;
      if (lista.length === 0) {
        return;
      }
      const indiceSelecionado = indiceCueAtivaRef.current;
      const cueTentativa = lista[indiceSelecionado] ?? lista[0];
      if (
        previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers({
          srcVideo: obterSrcElementoVideoDavincerebrothers(video),
          idFonteDaCueAtiva: cueTentativa?.idFonteVideo || "",
        })
      ) {
        return;
      }
      if (currentTimeFonteEstaAntesDaJanelaCueDavincerebrothers(cueTentativa, video.currentTime)) {
        aplicarCurrentTimeNaFonteDavincerebrothers(
          video,
          cueTentativa.inicioTimelineSegundos,
          indiceSelecionado >= 0 ? indiceSelecionado : 0,
        );
        return;
      }
      const tempoTentativa = mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers(
        cueTentativa,
        video.currentTime,
      );
      const indiceNoTempo = encontrarIndiceCueNoTempoTimelineDavincerebrothers(
        lista,
        tempoTentativa,
      );
      const indice = indiceNoTempo >= 0 ? indiceNoTempo : indiceSelecionado;
      const cue = lista[indice];
      if (!cue) {
        return;
      }
      const tempo = mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers(
        cue,
        video.currentTime,
      );
      const noFimDaCue = currentTimeFonteChegouAoFimDaJanelaCueDavincerebrothers(
        cue,
        video.currentTime,
        tempo,
      );
      if (noFimDaCue) {
        const proximo = indice + 1;
        if (proximo < lista.length) {
          const inicioProxima = lista[proximo].inicioTimelineSegundos;
          setTempoAtualSegundos(inicioProxima);
          tempoAtualRef.current = inicioProxima;
          if (lista[proximo].idFonteVideo === cue.idFonteVideo) {
            aplicarCurrentTimeNaFonteDavincerebrothers(video, inicioProxima, proximo);
          } else {
            seekTimelinePendenteRef.current = inicioProxima;
            queriaTocarRef.current = true;
          }
          indiceCueAtivaRef.current = proximo;
          aoClicarCueRef.current(proximo);
          return;
        }
        setTempoAtualSegundos(cue.fimTimelineSegundos);
        tempoAtualRef.current = cue.fimTimelineSegundos;
        queriaTocarRef.current = false;
        video.pause();
        return;
      }
      if (indice !== indiceSelecionado) {
        indiceCueAtivaRef.current = indice;
        aoClicarCueRef.current(indice);
      }
      const limitado = Math.max(cue.inicioTimelineSegundos, Math.min(tempo, cue.fimTimelineSegundos));
      setTempoAtualSegundos(limitado);
      tempoAtualRef.current = limitado;
    };

    const aoPlayInterno = () => {
      setPausado(false);
      queriaTocarRef.current = true;
      aoPlayRef.current?.();
    };
    const aoPauseInterno = () => {
      const cueAtiva = cuesRef.current[indiceCueAtivaRef.current];
      if (
        queriaTocarRef.current &&
        previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers({
          srcVideo: obterSrcElementoVideoDavincerebrothers(video),
          idFonteDaCueAtiva: cueAtiva?.idFonteVideo || "",
        })
      ) {
        return;
      }
      setPausado(true);
      aoPauseRef.current?.();
    };
    const aoVolume = () => {
      setMudo(video.muted);
      setVolume(video.volume);
    };

    video.addEventListener("timeupdate", aoTimeUpdate);
    video.addEventListener("seeked", aoTimeUpdate);
    video.addEventListener("play", aoPlayInterno);
    video.addEventListener("pause", aoPauseInterno);
    video.addEventListener("volumechange", aoVolume);
    setPausado(video.paused);
    setMudo(video.muted);
    setVolume(video.volume);
    setVelocidadeReproducao(video.playbackRate);

    return () => {
      video.removeEventListener("timeupdate", aoTimeUpdate);
      video.removeEventListener("seeked", aoTimeUpdate);
      video.removeEventListener("play", aoPlayInterno);
      video.removeEventListener("pause", aoPauseInterno);
      video.removeEventListener("volumechange", aoVolume);
    };
  }, [aplicarCurrentTimeNaFonteDavincerebrothers, modoFonte, videoMontado]);

  useEffect(() => {
    if (!arrastandoBarraProgresso) {
      return;
    }
    const aoSoltar = () => {
      window.setTimeout(() => {
        arrastandoBarraRef.current = false;
        setArrastandoBarraProgresso(false);
      }, 0);
    };
    window.addEventListener("mouseup", aoSoltar);
    window.addEventListener("touchend", aoSoltar);
    return () => {
      window.removeEventListener("mouseup", aoSoltar);
      window.removeEventListener("touchend", aoSoltar);
    };
  }, [arrastandoBarraProgresso]);

  function aoAlternarPlayPauseDavincerebrothers() {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (!video.paused) {
      queriaTocarRef.current = false;
      video.pause();
      return;
    }
    if (
      previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers({
        urlVideoPlayerAtual: video.getAttribute("src") || "",
        urlVideoFonteAlvo: urlVideoSrc,
      })
    ) {
      queriaTocarRef.current = true;
      return;
    }
    if (modoFonte && limitarAoTrechoDaCueAtiva) {
      const cueFonte = cues[indiceCueAtiva];
      if (
        cueFonte &&
        (video.currentTime < cueFonte.inicioVideoSegundos ||
          video.currentTime >= cueFonte.fimVideoSegundos - 0.05)
      ) {
        aplicarTempoTimelineDavincerebrothers(cueFonte.inicioVideoSegundos);
      }
    } else if (duracaoSegundos > 0 && tempoAtualSegundos >= duracaoSegundos - 0.05) {
      aplicarTempoTimelineDavincerebrothers(0);
    } else if (!modoFonte) {
      const cuePlay = cues[indiceCueAtiva];
      if (
        cuePlay &&
        (currentTimeFonteEstaAntesDaJanelaCueDavincerebrothers(cuePlay, video.currentTime) ||
          currentTimeFonteChegouAoFimDaJanelaCueDavincerebrothers(
            cuePlay,
            video.currentTime,
            tempoAtualSegundos,
          ))
      ) {
        aplicarCurrentTimeNaFonteDavincerebrothers(
          video,
          Math.max(cuePlay.inicioTimelineSegundos, tempoAtualSegundos),
          indiceCueAtiva,
        );
      }
    }
    queriaTocarRef.current = true;
    void video.play().catch(() => undefined);
  }

  function aoAlternarMudoDavincerebrothers() {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = !video.muted;
  }

  function aoAlterarVolumeDavincerebrothers(novoVolume: number) {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.volume = Math.max(0, Math.min(1, novoVolume));
    if (novoVolume > 0) {
      video.muted = false;
    }
  }

  function aoIniciarArrastarBarraDavincerebrothers() {
    arrastandoBarraRef.current = true;
    setArrastandoBarraProgresso(true);
  }

  function aoAlterarTempoPelaBarraDavincerebrothers(tempoSegundos: number) {
    arrastandoBarraRef.current = true;
    aplicarTempoTimelineDavincerebrothers(tempoSegundos);
  }

  function aoAlternarVelocidadeDavincerebrothers() {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    const lista = VELOCIDADES_REPRODUCAO_VIDEO_DAVINCEREBROTHERS;
    const indiceAtual = lista.findIndex((v) => Math.abs(v - video.playbackRate) < 0.01);
    const proximo = lista[(indiceAtual + 1) % lista.length] ?? 1;
    video.playbackRate = proximo;
    setVelocidadeReproducao(proximo);
  }

  function aoClicarSegmentoFaixaDavincerebrothers(indice: number) {
    const cue = cues[indice];
    if (!cue) {
      return;
    }
    aplicarTempoTimelineDavincerebrothers(
      modoFonte ? cue.inicioVideoSegundos : cue.inicioTimelineSegundos,
    );
    if (indice !== indiceCueAtiva) {
      aoClicarCue(indice);
    }
  }

  function aoMetadataVideoDavincerebrothers() {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (Number.isFinite(video.duration) && video.duration > 0) {
      setDuracaoFonteVideo(video.duration);
    }
    video.playbackRate = velocidadeReproducao;
    aoLoadedMetadata?.();
    if (modoFonte) {
      const cue = cuesRef.current[indiceCueAtivaRef.current];
      if (cue) {
        try {
          video.currentTime = cue.inicioVideoSegundos;
        } catch {
          /* seek prematuro */
        }
        setTempoAtualSegundos(cue.inicioVideoSegundos);
        tempoAtualRef.current = cue.inicioVideoSegundos;
      }
      if (queriaTocarRef.current) {
        void video.play().catch(() => undefined);
      }
      return;
    }
    const pendente = seekTimelinePendenteRef.current;
    seekTimelinePendenteRef.current = null;
    const t = pendente ?? tempoAtualRef.current;
    const indice = encontrarIndiceCueNoTempoTimelineDavincerebrothers(cuesRef.current, t);
    const indiceEfetivo = indice >= 0 ? indice : indiceCueAtivaRef.current;
    if (indiceEfetivo >= 0) {
      aplicarCurrentTimeNaFonteDavincerebrothers(video, t, indiceEfetivo);
    }
    if (queriaTocarRef.current) {
      void video.play().catch(() => undefined);
    }
  }

  const duracaoValida = duracaoSegundos > 0;
  const maxBarra = duracaoValida ? duracaoSegundos : 0;
  const valorBarra = Math.min(tempoAtualSegundos, maxBarra || tempoAtualSegundos);
  const temFaixaCues = cues.length > 0 && duracaoValida;
  const overlaySobreVideo =
    legendasLigadas && textoOverlay ? (
      <p className="dv-video-player-legenda-overlay" role="status" aria-live="polite">
        {textoOverlay}
      </p>
    ) : null;

  return (
    <div
      className={
        "dv-video-player-envoltorio" + (classNameEnvoltorio ? ` ${classNameEnvoltorio}` : "")
      }
    >
      <div className="dv-video-player-area-midia">
        {urlVideoSrc ? (
          <video
            ref={atribuirRefVideo}
            className={"dv-video" + (classNameVideo ? ` ${classNameVideo}` : "")}
            src={urlVideoSrc}
            key={urlVideoSrc}
            playsInline
            preload="metadata"
            onLoadedMetadata={aoMetadataVideoDavincerebrothers}
            onClick={aoAlternarPlayPauseDavincerebrothers}
          />
        ) : (
          <p className="dv-video-player-placeholder">Importe um vídeo para visualizar.</p>
        )}
        {overlaySobreVideo ? (
          <div className="dv-video-player-overlay-sobre-video">{overlaySobreVideo}</div>
        ) : null}
      </div>
      <div
        className={
          "dv-video-player-controles" +
          (temFaixaCues ? " dv-video-player-controles--com-faixa-cues" : "")
        }
        onClick={(evento) => evento.stopPropagation()}
      >
        <div
          className={
            "dv-video-player-controles-linha-acoes" +
            (conteudoExtraNaLinhaAcoes ? " dv-video-player-controles-linha-acoes--com-extra" : "")
          }
        >
          <button
            type="button"
            className="dv-video-player-btn-icone"
            aria-label={pausado ? "Reproduzir" : "Pausar"}
            title={pausado ? "Reproduzir" : "Pausar"}
            disabled={!videoMontado}
            onClick={aoAlternarPlayPauseDavincerebrothers}
          >
            {pausado ? <IconePlayVideoDavincerebrothers /> : <IconePauseVideoDavincerebrothers />}
          </button>
          <span className="dv-video-player-tempo" aria-live="off">
            {formatarSegundosComoMmSsDavincerebrothers(tempoAtualSegundos)}
            <span className="dv-video-player-tempo-separador">/</span>
            {duracaoValida ? formatarSegundosComoMmSsDavincerebrothers(duracaoSegundos) : "0:00"}
          </span>
          {conteudoExtraNaLinhaAcoes ? (
            <div className="dv-video-player-controles-extra">{conteudoExtraNaLinhaAcoes}</div>
          ) : null}
          <div className="dv-video-player-controles-grupo-direita">
            <button
              type="button"
              className="dv-video-player-btn-icone"
              aria-label={mudo ? "Ativar som" : "Silenciar"}
              title={mudo ? "Ativar som" : "Silenciar"}
              disabled={!videoMontado}
              onClick={aoAlternarMudoDavincerebrothers}
            >
              {mudo || volume === 0 ? (
                <IconeVolumeMudoVideoDavincerebrothers />
              ) : (
                <IconeVolumeAltoVideoDavincerebrothers />
              )}
            </button>
            <input
              type="range"
              className="dv-video-player-barra-volume"
              min={0}
              max={1}
              step={0.05}
              value={mudo ? 0 : volume}
              disabled={!videoMontado}
              aria-label="Volume"
              onChange={(evento) => aoAlterarVolumeDavincerebrothers(Number(evento.target.value))}
            />
            <button
              type="button"
              className="dv-video-player-btn-velocidade"
              aria-label={`Velocidade de reprodução: ${velocidadeReproducao}x`}
              title="Alterar velocidade"
              disabled={!videoMontado}
              onClick={aoAlternarVelocidadeDavincerebrothers}
            >
              {velocidadeReproducao}x
            </button>
          </div>
        </div>
        <div className="dv-video-player-coluna-progresso-e-faixa-cues">
          <input
            type="range"
            className="dv-video-player-barra-progresso"
            min={0}
            max={maxBarra || 100}
            step={0.1}
            value={valorBarra}
            disabled={!videoMontado}
            aria-label="Posição na timeline"
            aria-valuemin={0}
            aria-valuemax={maxBarra}
            aria-valuenow={valorBarra}
            aria-valuetext={formatarSegundosComoMmSsDavincerebrothers(tempoAtualSegundos)}
            onMouseDown={aoIniciarArrastarBarraDavincerebrothers}
            onTouchStart={aoIniciarArrastarBarraDavincerebrothers}
            onChange={(evento) => aoAlterarTempoPelaBarraDavincerebrothers(Number(evento.target.value))}
          />
          {temFaixaCues ? (
            <ComponenteFaixaCuesTimelineDavincerebrothers
              cues={cues}
              duracaoSegundos={maxBarra}
              indiceAtiva={indiceCueAtiva}
              aoClicarCue={aoClicarSegmentoFaixaDavincerebrothers}
              usarTemposDaFonte={modoFonte}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
