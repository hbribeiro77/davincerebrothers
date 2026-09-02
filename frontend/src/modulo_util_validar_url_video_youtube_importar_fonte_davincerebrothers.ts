const RE_ID_VIDEO_YOUTUBE_DAVINCEREBROTHERS = /^[A-Za-z0-9_-]{11}$/;

export type ResultadoValidarUrlVideoYoutubeDavincerebrothers =
  | { ok: true; url: string }
  | { ok: false; motivo: string };

function hospedeYoutubeDavincerebrothers(hospede: string): boolean {
  const h = hospede.replace(/^www\./, "").toLowerCase();
  return (
    h === "youtube.com" ||
    h === "m.youtube.com" ||
    h === "music.youtube.com" ||
    h === "youtu.be"
  );
}

export function validarENormalizarUrlVideoYoutubeDavincerebrothers(
  texto: string,
): ResultadoValidarUrlVideoYoutubeDavincerebrothers {
  let bruto = (texto || "").trim();
  if (!bruto) {
    return { ok: false, motivo: "Informe o link de um vídeo do YouTube." };
  }
  if (!bruto.includes("://")) {
    bruto = `https://${bruto}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(bruto);
  } catch {
    return { ok: false, motivo: "Informe o link de um vídeo do YouTube." };
  }
  if (!hospedeYoutubeDavincerebrothers(parsed.hostname)) {
    return { ok: false, motivo: "Informe o link de um vídeo do YouTube." };
  }
  const hospede = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const caminho = parsed.pathname || "";
  let idVideo = "";
  if (hospede === "youtu.be") {
    idVideo = caminho.replace(/^\//, "").split("/")[0] || "";
  } else if (caminho.includes("/shorts/")) {
    idVideo = caminho.split("/shorts/")[1]?.split("/")[0] || "";
  } else if (caminho.includes("/embed/")) {
    idVideo = caminho.split("/embed/")[1]?.split("/")[0] || "";
  } else if (caminho.includes("/live/")) {
    idVideo = caminho.split("/live/")[1]?.split("/")[0] || "";
  } else if (caminho.replace(/\/$/, "") === "/playlist") {
    return { ok: false, motivo: "Informe o link de um vídeo, não de uma playlist." };
  } else {
    idVideo = parsed.searchParams.get("v") || "";
  }
  if (!RE_ID_VIDEO_YOUTUBE_DAVINCEREBROTHERS.test(idVideo)) {
    if (bruto.includes("list=") && !bruto.includes("v=")) {
      return { ok: false, motivo: "Informe o link de um vídeo, não de uma playlist." };
    }
    return { ok: false, motivo: "Informe o link de um vídeo do YouTube." };
  }
  return { ok: true, url: `https://www.youtube.com/watch?v=${idVideo}` };
}
