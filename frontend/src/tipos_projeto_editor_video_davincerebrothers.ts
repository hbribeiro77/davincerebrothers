export type CueProjetoUiDavincerebrothers = {
  id: string;
  texto: string;
  inicioTimelineSegundos: number;
  fimTimelineSegundos: number;
  inicioVideoSegundos: number;
  fimVideoSegundos: number;
  idFonteVideo: string;
  audio: string;
  vozTts: string;
  textoTts: string;
  semNarracao: boolean;
};

export type ProjetoUiDavincerebrothers = {
  titulo: string;
  cues: CueProjetoUiDavincerebrothers[];
};
