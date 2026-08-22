import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ComponenteListaCartoesCuesSortableDavincerebrothers } from "./componente_lista_cartoes_cues_sortable_davincerebrothers.tsx";
import {
  importarFonteApiDavincerebrothers,
  obterProjetoApiDavincerebrothers,
  salvarProjetoApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";
import {
  adicionarCueProvisoriaDavincerebrothers,
  empacotarCuesTimelineSemGapsDavincerebrothers,
  partirCueProjetoNoMeioDavincerebrothers,
  reordenarCuesEmpacotandoTimelineDavincerebrothers,
} from "./modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts";
import { projetoEstaSujoDavincerebrothers } from "./modulo_util_projeto_sujo_editor_video_davincerebrothers.ts";
import type { ProjetoDetalheUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

function clonarProjetoDetalheDavincerebrothers(
  projeto: ProjetoDetalheUiDavincerebrothers,
): ProjetoDetalheUiDavincerebrothers {
  return structuredClone(projeto);
}

function indiceCueAtivaPeloTempoTimelineDavincerebrothers(
  cues: ProjetoDetalheUiDavincerebrothers["cues"],
  tempoSegundos: number,
): number {
  const indice = cues.findIndex(
    (cue) =>
      tempoSegundos >= cue.inicioTimelineSegundos && tempoSegundos < cue.fimTimelineSegundos,
  );
  if (indice >= 0) {
    return indice;
  }
  const ultimo = cues.length - 1;
  if (ultimo >= 0 && tempoSegundos >= cues[ultimo].fimTimelineSegundos) {
    return ultimo;
  }
  return -1;
}

export function ComponentePaginaEditorProjetoVideoCuesDavincerebrothers() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [projeto, setProjeto] = useState<ProjetoDetalheUiDavincerebrothers | null>(null);
  const [salvo, setSalvo] = useState<ProjetoDetalheUiDavincerebrothers | null>(null);
  const [erro, setErro] = useState("");
  const [indiceSelecionado, setIndiceSelecionado] = useState<number | null>(null);
  const [tempoVideoSegundos, setTempoVideoSegundos] = useState(0);

  const sujo = Boolean(
    projeto && salvo && projetoEstaSujoDavincerebrothers(projeto, salvo),
  );

  useEffect(() => {
    if (!id) {
      return;
    }
    void carregarProjetoDavincerebrothers(id);
  }, [id]);

  useEffect(() => {
    function aoAntesDeSair(evento: BeforeUnloadEvent) {
      if (!sujo) {
        return;
      }
      evento.preventDefault();
      evento.returnValue = "";
    }
    window.addEventListener("beforeunload", aoAntesDeSair);
    return () => window.removeEventListener("beforeunload", aoAntesDeSair);
  }, [sujo]);

  async function carregarProjetoDavincerebrothers(idProjeto: string) {
    try {
      const detalhe = await obterProjetoApiDavincerebrothers(idProjeto);
      setProjeto(detalhe);
      setSalvo(clonarProjetoDetalheDavincerebrothers(detalhe));
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar o projeto.");
    }
  }

  function aplicarCuesNoProjetoDavincerebrothers(
    novasCues: ProjetoDetalheUiDavincerebrothers["cues"],
  ) {
    setProjeto((atual) => (atual ? { ...atual, cues: novasCues } : atual));
  }

  const urlVideo = useMemo(() => {
    if (!id || !projeto) {
      return "";
    }
    const idFonte = projeto.fontes[0]?.id || projeto.cues[0]?.idFonteVideo;
    return idFonte ? `/api/projetos/${id}/fontes/${idFonte}` : "";
  }, [id, projeto]);

  const indiceCueAtiva = projeto
    ? indiceCueAtivaPeloTempoTimelineDavincerebrothers(projeto.cues, tempoVideoSegundos)
    : -1;
  const textoOverlay = indiceCueAtiva >= 0 && projeto ? projeto.cues[indiceCueAtiva].texto : "";

  function aoVoltarDavincerebrothers() {
    if (sujo && !window.confirm("Sair sem salvar?")) {
      return;
    }
    navigate("/");
  }

  async function aoSalvarProjetoDavincerebrothers() {
    if (!id || !projeto) {
      return;
    }
    try {
      const persistido = await salvarProjetoApiDavincerebrothers(id, projeto);
      setProjeto(persistido);
      setSalvo(clonarProjetoDetalheDavincerebrothers(persistido));
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao salvar o projeto.");
    }
  }

  async function aoImportarVideosDavincerebrothers(arquivos: FileList | null) {
    if (!id || !arquivos?.length) {
      return;
    }
    try {
      let atual = projeto;
      if (sujo && atual) {
        atual = await salvarProjetoApiDavincerebrothers(id, atual);
      }
      for (const arquivo of Array.from(arquivos)) {
        atual = await importarFonteApiDavincerebrothers(id, arquivo);
      }
      if (!atual) {
        return;
      }
      setProjeto(atual);
      setSalvo(clonarProjetoDetalheDavincerebrothers(atual));
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao importar vídeo.");
    }
  }

  function aoAdicionarCueDavincerebrothers() {
    if (!projeto || projeto.fontes.length === 0) {
      return;
    }
    const cueSelecionada =
      indiceSelecionado != null ? projeto.cues[indiceSelecionado] : undefined;
    const idFonte = cueSelecionada?.idFonteVideo || projeto.fontes[0].id;
    const duracaoFonte =
      projeto.fontes.find((fonte) => fonte.id === idFonte)?.duracaoSegundos ??
      projeto.fontes[0].duracaoSegundos;
    const novas = adicionarCueProvisoriaDavincerebrothers(
      projeto.cues,
      idFonte,
      duracaoFonte,
      indiceSelecionado,
    );
    aplicarCuesNoProjetoDavincerebrothers(novas);
    const indiceInserido =
      indiceSelecionado == null || indiceSelecionado < 0
        ? novas.length - 1
        : Math.min(indiceSelecionado + 1, novas.length - 1);
    setIndiceSelecionado(indiceInserido);
  }

  function aoPartirCueDavincerebrothers() {
    if (!projeto || indiceSelecionado == null) {
      return;
    }
    aplicarCuesNoProjetoDavincerebrothers(
      partirCueProjetoNoMeioDavincerebrothers(projeto.cues, indiceSelecionado),
    );
  }

  function aoExcluirCueDavincerebrothers(indice: number) {
    if (!projeto) {
      return;
    }
    const restantes = projeto.cues.filter((_, i) => i !== indice);
    aplicarCuesNoProjetoDavincerebrothers(
      empacotarCuesTimelineSemGapsDavincerebrothers(restantes),
    );
    if (indiceSelecionado == null) {
      return;
    }
    if (indiceSelecionado === indice) {
      setIndiceSelecionado(null);
    } else if (indiceSelecionado > indice) {
      setIndiceSelecionado(indiceSelecionado - 1);
    }
  }

  function aoReordenarCuesDavincerebrothers(de: number, para: number) {
    if (!projeto) {
      return;
    }
    const idSelecionado =
      indiceSelecionado != null ? projeto.cues[indiceSelecionado]?.id : undefined;
    const reordenadas = reordenarCuesEmpacotandoTimelineDavincerebrothers(
      projeto.cues,
      de,
      para,
    );
    aplicarCuesNoProjetoDavincerebrothers(reordenadas);
    if (idSelecionado) {
      const novoIndice = reordenadas.findIndex((cue) => cue.id === idSelecionado);
      setIndiceSelecionado(novoIndice >= 0 ? novoIndice : null);
    }
  }

  function aoAlterarTextoCueDavincerebrothers(indice: number, texto: string) {
    if (!projeto) {
      return;
    }
    aplicarCuesNoProjetoDavincerebrothers(
      projeto.cues.map((cue, i) => (i === indice ? { ...cue, texto } : cue)),
    );
  }

  if (!id) {
    return (
      <main>
        <p role="alert">Projeto não informado.</p>
      </main>
    );
  }

  if (!projeto) {
    return (
      <main>
        {erro ? <p role="alert">{erro}</p> : <p>Carregando projeto…</p>}
        <button type="button" onClick={() => navigate("/")}>
          Voltar
        </button>
      </main>
    );
  }

  return (
    <main style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <header style={{ display: "flex", gap: "0.75rem", alignItems: "center", padding: "0.75rem" }}>
        <button type="button" onClick={aoVoltarDavincerebrothers}>
          Voltar
        </button>
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>{projeto.titulo}</h1>
      </header>
      {erro ? <p role="alert">{erro}</p> : null}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.2fr) minmax(18rem, 1fr)",
          gap: "1rem",
          padding: "0 0.75rem",
          flex: 1,
        }}
      >
        <div style={{ position: "relative", background: "#111" }}>
          {urlVideo ? (
            <video
              src={urlVideo}
              controls
              style={{ width: "100%", maxHeight: "70vh" }}
              onTimeUpdate={(evento) => setTempoVideoSegundos(evento.currentTarget.currentTime)}
            />
          ) : (
            <p style={{ color: "#fff", padding: "1rem" }}>Importe um vídeo para visualizar.</p>
          )}
          {textoOverlay ? (
            <p
              style={{
                position: "absolute",
                left: "50%",
                bottom: "3rem",
                transform: "translateX(-50%)",
                margin: 0,
                padding: "0.35rem 0.75rem",
                background: "rgba(0,0,0,0.65)",
                color: "#fff",
                maxWidth: "90%",
                textAlign: "center",
              }}
            >
              {textoOverlay}
            </p>
          ) : null}
        </div>
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <label>
              Importar vídeos
              <input
                type="file"
                multiple
                accept=".mp4,.webm,.mkv,.mov,video/mp4,video/webm,video/quicktime"
                onChange={(evento) => {
                  void aoImportarVideosDavincerebrothers(evento.target.files);
                  evento.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              disabled={projeto.fontes.length === 0}
              onClick={aoAdicionarCueDavincerebrothers}
            >
              Adicionar cue
            </button>
            <button
              type="button"
              disabled={indiceSelecionado == null}
              onClick={aoPartirCueDavincerebrothers}
            >
              Partir
            </button>
          </div>
          <ComponenteListaCartoesCuesSortableDavincerebrothers
            cues={projeto.cues}
            indiceSelecionado={indiceSelecionado}
            aoSelecionarIndice={setIndiceSelecionado}
            aoAlterarTextoCue={aoAlterarTextoCueDavincerebrothers}
            aoExcluirCue={aoExcluirCueDavincerebrothers}
            aoReordenarCues={aoReordenarCuesDavincerebrothers}
          />
        </div>
      </section>
      <footer
        style={{
          display: "flex",
          gap: "0.75rem",
          alignItems: "center",
          padding: "0.75rem",
          borderTop: "1px solid #ddd",
        }}
      >
        <button type="button" onClick={() => void aoSalvarProjetoDavincerebrothers()}>
          Salvar projeto
        </button>
        {sujo ? <span>não salvo</span> : null}
        <button type="button" disabled title="Em breve">
          Gerar vídeo
        </button>
        <button type="button" disabled>
          Baixar
        </button>
      </footer>
    </main>
  );
}
