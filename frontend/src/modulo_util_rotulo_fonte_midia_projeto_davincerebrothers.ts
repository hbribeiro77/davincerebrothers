import type { FonteMidiaUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

export function rotuloFonteMidiaProjetoDavincerebrothers(
  fontes: FonteMidiaUiDavincerebrothers[],
  idFonte: string,
): string {
  const id = (idFonte || "").trim();
  const item = fontes.find((fonte) => fonte.id === id);
  const rotulo = (item?.nomeOriginal || item?.nomeArquivo || id).trim();
  return rotulo;
}
