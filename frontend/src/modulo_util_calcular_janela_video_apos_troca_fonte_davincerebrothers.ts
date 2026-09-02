/**
 * Ao trocar a fonte de uma cue, os tempos absolutos da origem anterior
 * (ex.: 6:16–6:47) não fazem sentido no vídeo novo (ex.: 12s).
 * Recalcula uma janela válida a partir de 0.
 */

const FOLGA_MIN_JANELA_SEGUNDOS = 0.05;

export type EntradaCalcularJanelaAposTrocaFonteDavincerebrothers = {
  idFonteAnterior: string | null | undefined;
  idFonteNova: string | null | undefined;
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
  duracaoCueTimelineSegundos: number;
  duracaoFonteNovaSegundos?: number | null;
};

export type ResultadoCalcularJanelaAposTrocaFonteDavincerebrothers = {
  mudouFonte: boolean;
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
};

export function calcularJanelaVideoAposTrocaFonteDavincerebrothers(
  entrada: EntradaCalcularJanelaAposTrocaFonteDavincerebrothers,
): ResultadoCalcularJanelaAposTrocaFonteDavincerebrothers {
  const idAnt = (entrada.idFonteAnterior || "").trim();
  const idNova = (entrada.idFonteNova || "").trim();
  if (idAnt === idNova) {
    return {
      mudouFonte: false,
      inicioVideoSegundos: Math.max(0, entrada.inicioVideoSegundos),
      fimVideoSegundos: Math.max(FOLGA_MIN_JANELA_SEGUNDOS, entrada.fimVideoSegundos),
    };
  }

  const durAnterior = Math.max(
    FOLGA_MIN_JANELA_SEGUNDOS,
    Number(entrada.fimVideoSegundos) - Number(entrada.inicioVideoSegundos),
  );
  const durCue = Math.max(
    FOLGA_MIN_JANELA_SEGUNDOS,
    Number(entrada.duracaoCueTimelineSegundos) || 0,
  );
  const durFonte =
    entrada.duracaoFonteNovaSegundos != null && Number(entrada.duracaoFonteNovaSegundos) > 0
      ? Number(entrada.duracaoFonteNovaSegundos)
      : Number.POSITIVE_INFINITY;

  const fim = Math.min(durAnterior, durCue, durFonte);
  return {
    mudouFonte: true,
    inicioVideoSegundos: 0,
    fimVideoSegundos: Math.max(FOLGA_MIN_JANELA_SEGUNDOS, fim),
  };
}
