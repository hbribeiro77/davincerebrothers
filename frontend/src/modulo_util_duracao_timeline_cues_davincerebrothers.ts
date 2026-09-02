export type CueIntervaloTimelineDavincerebrothers = {
  inicioTimelineSegundos: number;
  fimTimelineSegundos: number;
};

export type CueJanelaFonteDavincerebrothers = CueIntervaloTimelineDavincerebrothers & {
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
};

export type CueComTextoTimelineDavincerebrothers = CueIntervaloTimelineDavincerebrothers & {
  texto: string;
};

export function somarDuracaoTimelineCuesDavincerebrothers(
  cues: CueIntervaloTimelineDavincerebrothers[],
): number {
  return cues.reduce(
    (soma, cue) => soma + Math.max(0, cue.fimTimelineSegundos - cue.inicioTimelineSegundos),
    0,
  );
}

export function mapearTempoTimelineParaCurrentTimeFonteDavincerebrothers(
  cue: CueJanelaFonteDavincerebrothers,
  tempoTimelineSegundos: number,
): number {
  return cue.inicioVideoSegundos + (tempoTimelineSegundos - cue.inicioTimelineSegundos);
}

export function mapearCurrentTimeFonteParaTempoTimelineDavincerebrothers(
  cue: CueJanelaFonteDavincerebrothers,
  currentTimeFonteSegundos: number,
): number {
  return cue.inicioTimelineSegundos + (currentTimeFonteSegundos - cue.inicioVideoSegundos);
}

export function encontrarIndiceCueNoTempoTimelineDavincerebrothers(
  cues: CueIntervaloTimelineDavincerebrothers[],
  tempoSegundos: number,
): number {
  const indice = cues.findIndex(
    (cue) => tempoSegundos >= cue.inicioTimelineSegundos && tempoSegundos < cue.fimTimelineSegundos,
  );
  if (indice >= 0) {
    return indice;
  }
  const ultimo = cues.length - 1;
  if (ultimo >= 0 && tempoSegundos >= cues[ultimo].fimTimelineSegundos) {
    return ultimo;
  }
  return -1;
}

export type ResolucaoIndiceCueAposReconstruirListaDavincerebrothers = {
  indice: number;
  deveSeek: boolean;
};

export function resolverIndiceCueParaTempoAposReconstruirListaDavincerebrothers(
  cues: CueIntervaloTimelineDavincerebrothers[],
  tempoTimelineSegundos: number,
  indiceSelecionado: number,
): ResolucaoIndiceCueAposReconstruirListaDavincerebrothers {
  const indiceNoTempo = encontrarIndiceCueNoTempoTimelineDavincerebrothers(
    cues,
    tempoTimelineSegundos,
  );
  if (indiceNoTempo < 0) {
    return { indice: indiceSelecionado, deveSeek: false };
  }
  const cueSelecionada = cues[indiceSelecionado];
  const tempoDentroSelecionada =
    cueSelecionada != null &&
    ((tempoTimelineSegundos >= cueSelecionada.inicioTimelineSegundos &&
      tempoTimelineSegundos < cueSelecionada.fimTimelineSegundos) ||
      (indiceSelecionado === cues.length - 1 &&
        tempoTimelineSegundos >= cueSelecionada.fimTimelineSegundos));
  if (tempoDentroSelecionada) {
    return { indice: indiceSelecionado, deveSeek: false };
  }
  return { indice: indiceNoTempo, deveSeek: false };
}

export function obterTextoOverlayCueNoTempoTimelineDavincerebrothers(
  cues: CueComTextoTimelineDavincerebrothers[],
  tempoSegundos: number,
): string {
  const indice = encontrarIndiceCueNoTempoTimelineDavincerebrothers(cues, tempoSegundos);
  return indice >= 0 ? cues[indice].texto : "";
}

export function montarUrlFonteVideoProjetoDavincerebrothers(
  idProjeto: string,
  idFonte: string,
): string {
  return `/api/projetos/${encodeURIComponent(idProjeto)}/fontes/${encodeURIComponent(idFonte)}`;
}

export function formatarSegundosComoMmSsDavincerebrothers(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

const FOLGA_FIM_JANELA_FONTE_SEGUNDOS = 0.04;

export function currentTimeFonteEstaAntesDaJanelaCueDavincerebrothers(
  cue: CueJanelaFonteDavincerebrothers,
  currentTimeFonteSegundos: number,
  folgaSegundos = FOLGA_FIM_JANELA_FONTE_SEGUNDOS,
): boolean {
  return currentTimeFonteSegundos + folgaSegundos < cue.inicioVideoSegundos;
}

export function currentTimeFonteChegouAoFimDaJanelaCueDavincerebrothers(
  cue: CueJanelaFonteDavincerebrothers,
  currentTimeFonteSegundos: number,
  tempoTimelineSegundos: number,
  folgaSegundos = FOLGA_FIM_JANELA_FONTE_SEGUNDOS,
): boolean {
  return (
    currentTimeFonteSegundos >= cue.fimVideoSegundos - folgaSegundos ||
    tempoTimelineSegundos >= cue.fimTimelineSegundos - folgaSegundos
  );
}
