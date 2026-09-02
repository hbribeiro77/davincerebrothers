import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  apagarFonteApiDavincerebrothers,
  importarFonteApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";
import { montarUrlFonteVideoProjetoDavincerebrothers } from "./modulo_util_duracao_timeline_cues_davincerebrothers.ts";
import { rotuloFonteMidiaProjetoDavincerebrothers } from "./modulo_util_rotulo_fonte_midia_projeto_davincerebrothers.ts";
import type {
  FonteMidiaUiDavincerebrothers,
  ProjetoDetalheUiDavincerebrothers,
} from "./tipos_projeto_editor_video_davincerebrothers.ts";

import "./estilos_css_modal_escolher_fonte_midia_cue_biblioteca_davincerebrothers.css";

export type PropsComponenteModalEscolherFonteMidiaCueBibliotecaDavincerebrothers = {
  aberto: boolean;
  idProjeto: string;
  fontes: FonteMidiaUiDavincerebrothers[];
  idFonteAtual?: string | null;
  permitirEscolher: boolean;
  desabilitado?: boolean;
  onFechar: () => void;
  onEscolherFonte: (idFonteVideo: string, duracaoSegundos: number) => void;
  onProjetoAtualizado: (projeto: ProjetoDetalheUiDavincerebrothers) => void;
  onColarLinkYoutube?: () => void;
};

function formatarTamanhoBytesFonteDavincerebrothers(bytes: number): string {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  const gb = mb / 1024;
  return `${gb < 10 ? gb.toFixed(2) : gb.toFixed(1)} GB`;
}

function formatarDuracaoSegundosFonteDavincerebrothers(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos <= 0) return "—";
  const s = Math.max(0, Math.round(segundos));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function MiniaturaVideoFonteBibliotecaDavincerebrothers({
  urlVideo,
  rotulo,
}: {
  urlVideo: string;
  rotulo: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setSrc(null);
    setFalhou(false);

    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("playsinline", "");

    const aoErro = () => {
      if (!cancelado) setFalhou(true);
    };

    const capturar = () => {
      try {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (!w || !h) {
          aoErro();
          return;
        }
        const canvas = document.createElement("canvas");
        const maxW = 240;
        const escala = Math.min(1, maxW / w);
        canvas.width = Math.max(1, Math.round(w * escala));
        canvas.height = Math.max(1, Math.round(h * escala));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          aoErro();
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        if (!cancelado) setSrc(dataUrl);
      } catch {
        aoErro();
      }
    };

    const aoSeeked = () => capturar();

    const aoMeta = () => {
      const dur = Number(video.duration);
      const alvo = Number.isFinite(dur) && dur > 0.4 ? Math.min(1, dur * 0.08) : 0.05;
      try {
        video.currentTime = alvo;
      } catch {
        capturar();
      }
    };

    video.addEventListener("loadeddata", aoMeta);
    video.addEventListener("seeked", aoSeeked);
    video.addEventListener("error", aoErro);
    video.src = urlVideo;
    video.load();

    return () => {
      cancelado = true;
      video.removeEventListener("loadeddata", aoMeta);
      video.removeEventListener("seeked", aoSeeked);
      video.removeEventListener("error", aoErro);
      video.removeAttribute("src");
      video.load();
    };
  }, [urlVideo]);

  if (falhou) {
    return (
      <span className="dv-modal-escolher-fonte-thumb-placeholder" aria-hidden>
        Vídeo
      </span>
    );
  }
  if (!src) {
    return (
      <span className="dv-modal-escolher-fonte-thumb-placeholder" aria-hidden>
        …
      </span>
    );
  }
  return <img src={src} alt={`Prévia de ${rotulo}`} draggable={false} />;
}

export function ComponenteModalEscolherFonteMidiaCueBibliotecaDavincerebrothers({
  aberto,
  idProjeto,
  fontes,
  idFonteAtual,
  permitirEscolher,
  desabilitado = false,
  onFechar,
  onEscolherFonte,
  onProjetoAtualizado,
  onColarLinkYoutube,
}: PropsComponenteModalEscolherFonteMidiaCueBibliotecaDavincerebrothers) {
  const tituloId = useId();
  const inputFileRef = useRef<HTMLInputElement | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [apagandoId, setApagandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [idPrevia, setIdPrevia] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    setIdPrevia(null);
    setErro(null);
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (idPrevia) {
          setIdPrevia(null);
          return;
        }
        onFechar();
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, onFechar, idPrevia]);

  if (!aberto) return null;

  const idAtual = (idFonteAtual || "").trim();
  const itemPrevia = idPrevia ? fontes.find((item) => item.id === idPrevia) ?? null : null;
  const urlPrevia = itemPrevia
    ? montarUrlFonteVideoProjetoDavincerebrothers(idProjeto, itemPrevia.id)
    : null;

  function escolherFonteDavincerebrothers(item: FonteMidiaUiDavincerebrothers) {
    if (!permitirEscolher || desabilitado) {
      return;
    }
    onEscolherFonte(item.id, item.duracaoSegundos);
  }

  return createPortal(
    <div className="dv-modal-escolher-fonte-overlay" role="presentation">
      <button
        type="button"
        className="dv-modal-escolher-fonte-backdrop"
        aria-label="Fechar mídias do projeto"
        onClick={onFechar}
      />
      <div
        className="dv-modal-escolher-fonte"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
      >
        <header className="dv-modal-escolher-fonte-cabecalho">
          <h2 id={tituloId} className="dv-modal-escolher-fonte-titulo">
            {permitirEscolher ? "Escolher origem" : "Mídias do projeto"}
          </h2>
          <button
            type="button"
            className="dv-modal-escolher-fonte-fechar"
            onClick={onFechar}
            aria-label="Fechar"
          >
            ×
          </button>
        </header>

        <p className="dv-modal-escolher-fonte-ajuda">
          {permitirEscolher
            ? "Escolha o vídeo de origem desta cue (de onde cortar o trecho). Adicionar vídeo não cria uma cue nova."
            : "Vídeos importados neste projeto. Use Fonte na cue para apontar outro arquivo."}
        </p>

        <div className="dv-modal-escolher-fonte-toolbar">
          <span className="dv-modal-escolher-fonte-contagem">
            {fontes.length} mídia{fontes.length === 1 ? "" : "s"}
          </span>
          <input
            ref={inputFileRef}
            type="file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              void (async () => {
                setEnviando(true);
                setErro(null);
                try {
                  const idsAntes = new Set(fontes.map((item) => item.id));
                  const detalhe = await importarFonteApiDavincerebrothers(idProjeto, file, {
                    criarCue: false,
                  });
                  onProjetoAtualizado(detalhe);
                  const adicionada = detalhe.fontes.find((item) => !idsAntes.has(item.id));
                  if (permitirEscolher && adicionada) {
                    onEscolherFonte(adicionada.id, adicionada.duracaoSegundos);
                  }
                } catch (err: unknown) {
                  setErro(err instanceof Error ? err.message : String(err));
                } finally {
                  setEnviando(false);
                }
              })();
            }}
          />
          <button
            type="button"
            className="dv-btn dv-btn-secundario dv-modal-escolher-fonte-btn-acao"
            disabled={enviando || desabilitado}
            onClick={() => inputFileRef.current?.click()}
          >
            {enviando ? "Enviando…" : "Adicionar vídeo"}
          </button>
          {onColarLinkYoutube ? (
            <button
              type="button"
              className="dv-btn dv-btn-secundario dv-modal-escolher-fonte-btn-acao"
              disabled={enviando || desabilitado}
              onClick={onColarLinkYoutube}
            >
              Colar link
            </button>
          ) : null}
        </div>

        {erro ? <p className="dv-modal-escolher-fonte-erro">{erro}</p> : null}

        {fontes.length === 0 ? (
          <p className="dv-modal-escolher-fonte-estado">
            Nenhuma mídia neste projeto. Adicione um vídeo para usar nas cues.
          </p>
        ) : (
          <ul className="dv-modal-escolher-fonte-grade" role="list">
            {fontes.map((item) => {
              const selecionado = item.id === idAtual;
              const rotulo = rotuloFonteMidiaProjetoDavincerebrothers(fontes, item.id);
              const url = montarUrlFonteVideoProjetoDavincerebrothers(idProjeto, item.id);
              const previaAtiva = idPrevia === item.id;
              return (
                <li
                  key={item.id}
                  className={
                    "dv-modal-escolher-fonte-card" +
                    (selecionado ? " dv-modal-escolher-fonte-card--selecionado" : "") +
                    (previaAtiva ? " dv-modal-escolher-fonte-card--previa" : "")
                  }
                >
                  <button
                    type="button"
                    className="dv-modal-escolher-fonte-card-corpo"
                    title={
                      permitirEscolher
                        ? "Usar esta mídia e abrir o recorte"
                        : rotulo
                    }
                    disabled={!permitirEscolher || desabilitado}
                    onClick={() => escolherFonteDavincerebrothers(item)}
                  >
                    <div className="dv-modal-escolher-fonte-thumb">
                      <MiniaturaVideoFonteBibliotecaDavincerebrothers
                        urlVideo={url}
                        rotulo={rotulo}
                      />
                    </div>
                    <div className="dv-modal-escolher-fonte-meta">
                      <div className="dv-modal-escolher-fonte-titulo-linha">
                        <strong className="dv-modal-escolher-fonte-nome" title={rotulo}>
                          {rotulo}
                        </strong>
                        {selecionado ? (
                          <span className="dv-modal-escolher-fonte-badge">atual</span>
                        ) : null}
                      </div>
                      <p className="dv-modal-escolher-fonte-detalhe">
                        Duração {formatarDuracaoSegundosFonteDavincerebrothers(item.duracaoSegundos)}
                        {item.tamanhoBytes > 0
                          ? ` · ${formatarTamanhoBytesFonteDavincerebrothers(item.tamanhoBytes)}`
                          : ""}
                      </p>
                    </div>
                  </button>
                  <div
                    className="dv-modal-escolher-fonte-acoes"
                    role="group"
                    aria-label={`Ações de ${rotulo}`}
                  >
                    <button
                      type="button"
                      className={
                        "dv-btn dv-btn-secundario dv-modal-escolher-fonte-btn-acao" +
                        (previaAtiva ? " dv-modal-escolher-fonte-btn-acao--ativa" : "")
                      }
                      title="Pré-visualizar este vídeo"
                      onClick={() => setIdPrevia((atual) => (atual === item.id ? null : item.id))}
                    >
                      {previaAtiva ? "Fechar prévia" : "Prévia"}
                    </button>
                    {permitirEscolher ? (
                      <button
                        type="button"
                        className="dv-btn dv-btn-primario dv-modal-escolher-fonte-btn-acao"
                        disabled={desabilitado}
                        title="Usar esta mídia e abrir o recorte"
                        onClick={() => escolherFonteDavincerebrothers(item)}
                      >
                        Usar
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="dv-btn dv-btn-perigo dv-modal-escolher-fonte-btn-acao"
                      disabled={desabilitado || apagandoId === item.id}
                      title="Remover desta biblioteca"
                      onClick={() => {
                        void (async () => {
                          setApagandoId(item.id);
                          setErro(null);
                          try {
                            const detalhe = await apagarFonteApiDavincerebrothers(
                              idProjeto,
                              item.id,
                            );
                            if (idPrevia === item.id) setIdPrevia(null);
                            onProjetoAtualizado(detalhe);
                          } catch (e: unknown) {
                            setErro(e instanceof Error ? e.message : String(e));
                          } finally {
                            setApagandoId(null);
                          }
                        })();
                      }}
                    >
                      {apagandoId === item.id ? "…" : "Excluir"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {itemPrevia && urlPrevia ? (
          <div className="dv-modal-escolher-fonte-previa">
            <div className="dv-modal-escolher-fonte-previa-cabecalho">
              <strong>Prévia — {rotuloFonteMidiaProjetoDavincerebrothers(fontes, itemPrevia.id)}</strong>
              <button
                type="button"
                className="dv-btn dv-btn-secundario dv-modal-escolher-fonte-btn-acao"
                onClick={() => setIdPrevia(null)}
              >
                Fechar
              </button>
            </div>
            <video
              key={urlPrevia}
              className="dv-modal-escolher-fonte-previa-video"
              src={urlPrevia}
              controls
              playsInline
              preload="metadata"
            />
          </div>
        ) : null}

        <footer className="dv-modal-escolher-fonte-rodape">
          <button type="button" className="dv-btn dv-btn-secundario" onClick={onFechar}>
            Cancelar
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
