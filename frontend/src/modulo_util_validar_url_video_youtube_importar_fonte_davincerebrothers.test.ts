import { describe, expect, it } from "vitest";

import { validarENormalizarUrlVideoYoutubeDavincerebrothers } from "./modulo_util_validar_url_video_youtube_importar_fonte_davincerebrothers.ts";

describe("validarENormalizarUrlVideoYoutubeDavincerebrothers", () => {
  it("normaliza watch, youtu.be e shorts para a URL canônica", () => {
    expect(
      validarENormalizarUrlVideoYoutubeDavincerebrothers(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      ),
    ).toEqual({ ok: true, url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
    expect(validarENormalizarUrlVideoYoutubeDavincerebrothers("https://youtu.be/dQw4w9WgXcQ")).toEqual({
      ok: true,
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    expect(
      validarENormalizarUrlVideoYoutubeDavincerebrothers(
        "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      ),
    ).toEqual({ ok: true, url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
  });

  it("rejeita playlist sem vídeo e link que não é YouTube", () => {
    expect(
      validarENormalizarUrlVideoYoutubeDavincerebrothers(
        "https://www.youtube.com/playlist?list=PLxxxxxxxxxxxxxxxxxxxxxx",
      ).ok,
    ).toBe(false);
    expect(validarENormalizarUrlVideoYoutubeDavincerebrothers("https://vimeo.com/123456").ok).toBe(
      false,
    );
  });
});
