/**
 * No play contínuo da timeline: se a fonte da próxima cue muda o src do
 * &lt;video&gt;, não dispara o play na mídia antiga — deixa o pedido pendente
 * para o loadedmetadata após a URL atualizar.
 */

export function previewPrecisaAguardarTrocaSrcAntesDoPlayDavincerebrothers(opts: {
  urlVideoPlayerAtual: string;
  urlVideoFonteAlvo: string;
}): boolean {
  const atual = (opts.urlVideoPlayerAtual || "").trim();
  const alvo = (opts.urlVideoFonteAlvo || "").trim();
  if (!alvo) {
    return false;
  }
  return atual !== alvo;
}

export function idFonteNaUrlArquivoFonteDavincerebrothers(url: string): string {
  const limpa = (url || "").trim();
  if (!limpa) {
    return "";
  }
  try {
    const caminho = limpa.includes("://") ? new URL(limpa).pathname : limpa;
    const partes = caminho.split("/").filter(Boolean);
    const indiceFontes = partes.lastIndexOf("fontes");
    const id = indiceFontes >= 0 ? partes[indiceFontes + 1] : "";
    return id ? decodeURIComponent(id) : "";
  } catch {
    return "";
  }
}

export function previewDeveIgnorarTimeUpdatePorSrcDeOutraFonteDavincerebrothers(opts: {
  srcVideo: string;
  idFonteDaCueAtiva: string;
}): boolean {
  const idCue = (opts.idFonteDaCueAtiva || "").trim();
  if (!idCue) {
    return false;
  }
  const idSrc = idFonteNaUrlArquivoFonteDavincerebrothers(opts.srcVideo);
  if (!idSrc) {
    return false;
  }
  return idSrc !== idCue;
}
