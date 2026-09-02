import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import { calcularJanelaVideoAposTrocaFonteDavincerebrothers } from "./modulo_util_calcular_janela_video_apos_troca_fonte_davincerebrothers.ts";

const FOLGA_MIN = 0.05;

export type ResultadoClampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers = {
  alterou: boolean;
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
};

function arrayMove<T>(itens: T[], de: number, para: number): T[] {
  if (de < 0 || de >= itens.length || para < 0 || para >= itens.length) {
    return [...itens];
  }
  const copia = [...itens];
  const [item] = copia.splice(de, 1);
  copia.splice(para, 0, item);
  return copia;
}

export function empacotarCuesTimelineSemGapsDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
): CueProjetoUiDavincerebrothers[] {
  let t = 0;
  return cues.map((cue) => {
    const dur = Math.max(0, cue.fimVideoSegundos - cue.inicioVideoSegundos);
    const inicioTimelineSegundos = t;
    const fimTimelineSegundos = t + dur;
    t = fimTimelineSegundos;
    return { ...cue, inicioTimelineSegundos, fimTimelineSegundos };
  });
}

export function partirCueProjetoNoMeioDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
  indice: number,
): CueProjetoUiDavincerebrothers[] {
  const original = cues[indice];
  const meio = (original.inicioVideoSegundos + original.fimVideoSegundos) / 2;
  const cueA: CueProjetoUiDavincerebrothers = {
    ...original,
    fimVideoSegundos: meio,
  };
  const cueB: CueProjetoUiDavincerebrothers = {
    ...original,
    id: crypto.randomUUID(),
    inicioVideoSegundos: meio,
  };
  const novas = [...cues];
  novas.splice(indice, 1, cueA, cueB);
  return empacotarCuesTimelineSemGapsDavincerebrothers(novas);
}

export function reordenarCuesEmpacotandoTimelineDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
  de: number,
  para: number,
): CueProjetoUiDavincerebrothers[] {
  return empacotarCuesTimelineSemGapsDavincerebrothers(arrayMove(cues, de, para));
}

export function aplicarRecorteOrigemUmParaUmDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
  indice: number,
  novoInicio: number,
  novoFim: number,
): CueProjetoUiDavincerebrothers[] {
  if (indice < 0 || indice >= cues.length) {
    return [...cues];
  }
  const atualizadas = cues.map((cue, i) =>
    i === indice
      ? { ...cue, inicioVideoSegundos: novoInicio, fimVideoSegundos: novoFim }
      : cue,
  );
  return empacotarCuesTimelineSemGapsDavincerebrothers(atualizadas);
}

export function clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers(
  inicioVideoSegundos: number,
  fimVideoSegundos: number,
  duracaoFonteSegundos: number,
): ResultadoClampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers {
  const durFonte = Number(duracaoFonteSegundos);
  if (!(durFonte > 0) || !Number.isFinite(durFonte)) {
    return {
      alterou: false,
      inicioVideoSegundos: Math.max(0, inicioVideoSegundos),
      fimVideoSegundos: Math.max(FOLGA_MIN, fimVideoSegundos),
    };
  }

  const ini = Math.max(0, Number(inicioVideoSegundos) || 0);
  const fim = Math.max(ini + FOLGA_MIN, Number(fimVideoSegundos) || 0);
  if (ini < durFonte && fim <= durFonte + 1e-3) {
    return { alterou: false, inicioVideoSegundos: ini, fimVideoSegundos: fim };
  }

  const durAnt = Math.max(FOLGA_MIN, fim - ini);
  const novoFim = Math.min(durAnt, durFonte);
  return {
    alterou: true,
    inicioVideoSegundos: 0,
    fimVideoSegundos: Math.max(FOLGA_MIN, novoFim),
  };
}

const DURACAO_CUE_PROVISORIA_SEGUNDOS = 3;

export function adicionarCueProvisoriaDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
  idFonte: string,
  duracaoFonteSegundos: number,
  indiceSelecionado: number | null,
): CueProjetoUiDavincerebrothers[] {
  const clamp = clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers(
    0,
    DURACAO_CUE_PROVISORIA_SEGUNDOS,
    duracaoFonteSegundos,
  );
  const novaCue: CueProjetoUiDavincerebrothers = {
    id: crypto.randomUUID(),
    texto: "",
    inicioTimelineSegundos: 0,
    fimTimelineSegundos: 0,
    inicioVideoSegundos: clamp.inicioVideoSegundos,
    fimVideoSegundos: clamp.fimVideoSegundos,
    idFonteVideo: idFonte,
    audio: "original",
    vozTts: "",
    textoTts: "",
    semNarracao: false,
  };
  const indiceInserir =
    indiceSelecionado == null || indiceSelecionado < 0
      ? cues.length
      : Math.min(indiceSelecionado + 1, cues.length);
  const novas = [...cues];
  novas.splice(indiceInserir, 0, novaCue);
  return empacotarCuesTimelineSemGapsDavincerebrothers(novas);
}

export function aplicarTrocaFonteNaCueDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
  indice: number,
  idFonteNova: string,
  duracaoFonteNovaSegundos: number,
): CueProjetoUiDavincerebrothers[] {
  const atual = cues[indice];
  if (!atual) {
    return [...cues];
  }
  const janela = calcularJanelaVideoAposTrocaFonteDavincerebrothers({
    idFonteAnterior: atual.idFonteVideo,
    idFonteNova,
    inicioVideoSegundos: atual.inicioVideoSegundos,
    fimVideoSegundos: atual.fimVideoSegundos,
    duracaoCueTimelineSegundos: Math.max(
      0,
      atual.fimTimelineSegundos - atual.inicioTimelineSegundos,
    ),
    duracaoFonteNovaSegundos,
  });
  const atualizadas = cues.map((cue, i) =>
    i === indice
      ? {
          ...cue,
          idFonteVideo: idFonteNova,
          inicioVideoSegundos: janela.inicioVideoSegundos,
          fimVideoSegundos: janela.fimVideoSegundos,
        }
      : cue,
  );
  return empacotarCuesTimelineSemGapsDavincerebrothers(atualizadas);
}
