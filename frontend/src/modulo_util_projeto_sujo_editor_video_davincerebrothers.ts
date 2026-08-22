import type { ProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

function serializarCuesParaComparacaoEstavelDavincerebrothers(
  cues: ProjetoUiDavincerebrothers["cues"],
): string {
  const normalizadas = cues.map((cue) => ({
    id: cue.id,
    texto: cue.texto,
    inicioTimelineSegundos: cue.inicioTimelineSegundos,
    fimTimelineSegundos: cue.fimTimelineSegundos,
    inicioVideoSegundos: cue.inicioVideoSegundos,
    fimVideoSegundos: cue.fimVideoSegundos,
    idFonteVideo: cue.idFonteVideo,
    audio: cue.audio,
    vozTts: cue.vozTts,
    textoTts: cue.textoTts,
    semNarracao: cue.semNarracao,
  }));
  return JSON.stringify(normalizadas);
}

export function projetoEstaSujoDavincerebrothers(
  atual: ProjetoUiDavincerebrothers,
  salvo: ProjetoUiDavincerebrothers,
): boolean {
  if (atual === salvo) {
    return false;
  }
  if (atual.titulo !== salvo.titulo) {
    return true;
  }
  return (
    serializarCuesParaComparacaoEstavelDavincerebrothers(atual.cues) !==
    serializarCuesParaComparacaoEstavelDavincerebrothers(salvo.cues)
  );
}
