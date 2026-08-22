import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

function formatarSegundosComoTimestampWebVttCompletoDavincerebrothers(segundos: number): string {
  const totalMs = Math.max(0, Math.round(segundos * 1000));
  const horas = Math.floor(totalMs / 3_600_000);
  const resto = totalMs % 3_600_000;
  const minutos = Math.floor(resto / 60_000);
  const restoMin = resto % 60_000;
  const segs = Math.floor(restoMin / 1000);
  const ms = restoMin % 1000;
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}:${String(segs).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export function serializarCuesParaConteudoWebVttDavincerebrothers(
  cues: CueProjetoUiDavincerebrothers[],
): string {
  const linhas = ["WEBVTT", ""];
  let indice = 0;

  for (const cue of cues) {
    const texto = (cue.texto || "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/\n/g, " ")
      .trim();
    if (!texto) {
      continue;
    }
    const inicio = cue.inicioTimelineSegundos;
    const fim = cue.fimTimelineSegundos;
    if (!(fim > inicio)) {
      continue;
    }
    indice += 1;
    linhas.push(String(indice));
    linhas.push(
      `${formatarSegundosComoTimestampWebVttCompletoDavincerebrothers(inicio)} --> ${formatarSegundosComoTimestampWebVttCompletoDavincerebrothers(fim)}`,
    );
    linhas.push(texto);
    linhas.push("");
  }

  return `${linhas.join("\n").replace(/\n+$/, "")}\n`;
}
