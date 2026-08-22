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

export type EncodeProjetoUiDavincerebrothers = {
  largura: number;
  altura: number;
  fps: number;
};

export type ProjetoUiDavincerebrothers = {
  titulo: string;
  cues: CueProjetoUiDavincerebrothers[];
};

export type ProjetoComMetadadosUiDavincerebrothers = ProjetoUiDavincerebrothers & {
  id: string;
  versaoSchema: number;
  criadoEm: string;
  atualizadoEm: string;
  encode: EncodeProjetoUiDavincerebrothers;
};

export type FonteMidiaUiDavincerebrothers = {
  id: string;
  nomeArquivo: string;
  nomeOriginal: string;
  criadoEm: string;
  tamanhoBytes: number;
  duracaoSegundos: number;
};

export type EstadoGeracaoUiDavincerebrothers = {
  status: "ocioso" | "gerando" | "falhou";
  erro: string | null;
  cancelar: boolean;
};

export type MetaVersaoVideoUiDavincerebrothers = {
  id: string;
  criadoEm: string;
  origem: string;
  duracaoSegundos: number;
  temThumbnail: boolean;
};

export type ListaVersoesUiDavincerebrothers = {
  atualId: string | null;
  versoes: MetaVersaoVideoUiDavincerebrothers[];
};

export type ProjetoDetalheUiDavincerebrothers = ProjetoComMetadadosUiDavincerebrothers & {
  fontes: FonteMidiaUiDavincerebrothers[];
  ffmpegDisponivel: boolean;
  geracao: EstadoGeracaoUiDavincerebrothers;
  versaoAtualId: string | null;
};
