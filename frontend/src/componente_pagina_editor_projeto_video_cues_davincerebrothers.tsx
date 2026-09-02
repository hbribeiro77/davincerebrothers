import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ComponenteBotaoSairSessaoDavincerebrothers } from "./componente_botao_sair_sessao_davincerebrothers.tsx";
import { ComponenteListaCartoesCuesSortableDavincerebrothers } from "./componente_lista_cartoes_cues_sortable_davincerebrothers.tsx";
import { ComponenteModalColarLinkYoutubeImportarFonteDavincerebrothers } from "./componente_modal_colar_link_youtube_importar_fonte_davincerebrothers.tsx";
import { ComponenteModalEscolherFonteMidiaCueBibliotecaDavincerebrothers } from "./componente_modal_escolher_fonte_midia_cue_biblioteca_davincerebrothers.tsx";
import { ComponenteModalOrigemRecorteJanelaFonteDavincerebrothers } from "./componente_modal_origem_recorte_janela_fonte_davincerebrothers.tsx";
import { ComponentePlayerVideoControlesEFaixaCuesDavincerebrothers } from "./componente_player_video_controles_e_faixa_cues_davincerebrothers.tsx";
import {
  cancelarGeracaoVideoApiDavincerebrothers,
  gerarVideoApiDavincerebrothers,
  importarFonteApiDavincerebrothers,
  importarFonteYoutubeApiDavincerebrothers,
  listarVersoesVideoApiDavincerebrothers,
  obterProjetoApiDavincerebrothers,
  salvarProjetoApiDavincerebrothers,
  tornarVersaoVideoAtualApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";
import { usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers } from "./hook_usar_dialogo_confirmacao_acao_ui_substituindo_window_confirm_davincerebrothers.tsx";
import { montarOpcoesConfirmacaoSairSemSalvarDavincerebrothers } from "./modulo_util_opcoes_dialogo_confirmacao_acao_ui_davincerebrothers.ts";
import { usarToastFeedbackAcoesUiDavincerebrothers } from "./provedor_contexto_e_hook_uso_toasts_feedback_acoes_ui_davincerebrothers.tsx";
import type { ListaVersoesUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import { montarUrlFonteVideoProjetoDavincerebrothers } from "./modulo_util_duracao_timeline_cues_davincerebrothers.ts";
import {
  adicionarCueProvisoriaDavincerebrothers,
  aplicarRecorteOrigemUmParaUmDavincerebrothers,
  aplicarTrocaFonteNaCueDavincerebrothers,
  empacotarCuesTimelineSemGapsDavincerebrothers,
  partirCueProjetoNoMeioDavincerebrothers,
  reordenarCuesEmpacotandoTimelineDavincerebrothers,
} from "./modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts";
import { projetoEstaSujoDavincerebrothers } from "./modulo_util_projeto_sujo_editor_video_davincerebrothers.ts";
import {
  clicarAncoraDownloadNoDocumentoDavincerebrothers,
  decidirAcaoAposPollGeracaoVideoDavincerebrothers,
  deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers,
  dispararDownloadsExportacaoAposGeracaoDavincerebrothers,
  montarMensagemToastAposGeracaoVideoDavincerebrothers,
  montarMensagemToastAposSalvarProjetoDavincerebrothers,
  montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers,
} from "./modulo_util_toast_salvar_e_download_apos_geracao_video_davincerebrothers.ts";
import type { ProjetoDetalheUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

function clonarProjetoDetalheDavincerebrothers(
  projeto: ProjetoDetalheUiDavincerebrothers,
): ProjetoDetalheUiDavincerebrothers {
  return structuredClone(projeto);
}

export function ComponentePaginaEditorProjetoVideoCuesDavincerebrothers() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { pushToast } = usarToastFeedbackAcoesUiDavincerebrothers();
  const { pedirConfirmacao, elementoDialogoConfirmacao } =
    usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const versaoQuandoGeracaoComecouRef = useRef<string | null>(null);
  const gerandoAnteriorRef = useRef(false);
  const geracaoConcluidaJaTratadaRef = useRef(false);
  const [projeto, setProjeto] = useState<ProjetoDetalheUiDavincerebrothers | null>(null);
  const [salvo, setSalvo] = useState<ProjetoDetalheUiDavincerebrothers | null>(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [indiceSelecionado, setIndiceSelecionado] = useState<number | null>(null);
  const [indiceOrigem, setIndiceOrigem] = useState<number | null>(null);
  const [indiceEscolherFonte, setIndiceEscolherFonte] = useState<number | null>(null);
  const [bibliotecaAberta, setBibliotecaAberta] = useState(false);
  const [modalYoutubeAberto, setModalYoutubeAberto] = useState(false);
  const [youtubeCriaCue, setYoutubeCriaCue] = useState(true);
  const [importandoYoutube, setImportandoYoutube] = useState(false);
  const [legendasLigadas, setLegendasLigadas] = useState(true);
  const [versoes, setVersoes] = useState<ListaVersoesUiDavincerebrothers>({
    atualId: null,
    versoes: [],
  });
  const gerando = projeto?.geracao.status === "gerando";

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
    if (gerando && !gerandoAnteriorRef.current) {
      versaoQuandoGeracaoComecouRef.current = projeto?.versaoAtualId ?? null;
      geracaoConcluidaJaTratadaRef.current = false;
    }
    gerandoAnteriorRef.current = Boolean(gerando);
  }, [gerando, projeto?.versaoAtualId]);

  useEffect(() => {
    if (!id || !gerando) {
      return;
    }
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const detalhe = await obterProjetoApiDavincerebrothers(id);
          setProjeto((atual) =>
            atual
              ? {
                  ...atual,
                  geracao: detalhe.geracao,
                  versaoAtualId: detalhe.versaoAtualId,
                }
              : detalhe,
          );
            if (detalhe.geracao.status !== "gerando") {
            setSalvo((atual) =>
              atual
                ? { ...atual, geracao: detalhe.geracao, versaoAtualId: detalhe.versaoAtualId }
                : atual,
            );
            const lista = await listarVersoesVideoApiDavincerebrothers(id);
            setVersoes(lista);
            if (geracaoConcluidaJaTratadaRef.current) {
              return;
            }
            const acao = decidirAcaoAposPollGeracaoVideoDavincerebrothers({
              status: detalhe.geracao.status,
              erro: detalhe.geracao.erro,
              versaoAtualId: detalhe.versaoAtualId,
              versaoQuandoGeracaoComecou: versaoQuandoGeracaoComecouRef.current,
            });
            if (acao.tipo === "continuar") {
              return;
            }
            geracaoConcluidaJaTratadaRef.current = true;
            const toast = montarMensagemToastAposGeracaoVideoDavincerebrothers(acao);
            pushToast(toast.message, toast.variant);
            if (acao.tipo === "sucesso") {
              dispararDownloadsExportacaoAposGeracaoDavincerebrothers(
                id,
                clicarAncoraDownloadNoDocumentoDavincerebrothers,
                (fn, atrasoMs) => {
                  window.setTimeout(fn, atrasoMs);
                },
              );
              setErro("");
            } else if (acao.tipo === "falhou") {
              setErro(acao.erro);
            }
          }
        } catch (e) {
          setErro(e instanceof Error ? e.message : "Falha ao acompanhar a geração.");
        }
      })();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gerando, id, pushToast]);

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
      const lista = await listarVersoesVideoApiDavincerebrothers(idProjeto);
      setVersoes(lista);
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

  const indiceCueAtiva =
    projeto && projeto.cues.length > 0
      ? indiceSelecionado != null && projeto.cues[indiceSelecionado]
        ? indiceSelecionado
        : 0
      : -1;

  const urlVideoSrc = useMemo(() => {
    if (!id || !projeto) {
      return "";
    }
    const idFonteAtiva =
      (indiceCueAtiva >= 0 ? projeto.cues[indiceCueAtiva]?.idFonteVideo : "") ||
      projeto.fontes[0]?.id ||
      "";
    return idFonteAtiva ? montarUrlFonteVideoProjetoDavincerebrothers(id, idFonteAtiva) : "";
  }, [id, indiceCueAtiva, projeto]);

  const cueOrigem =
    projeto && indiceOrigem != null ? projeto.cues[indiceOrigem] : undefined;
  const urlVideoOrigem = useMemo(() => {
    if (!id || !cueOrigem?.idFonteVideo) {
      return "";
    }
    return montarUrlFonteVideoProjetoDavincerebrothers(id, cueOrigem.idFonteVideo);
  }, [cueOrigem, id]);
  const duracaoFonteOrigem =
    (projeto &&
      cueOrigem &&
      projeto.fontes.find((fonte) => fonte.id === cueOrigem.idFonteVideo)
        ?.duracaoSegundos) ||
    0;

  async function aoVoltarDavincerebrothers() {
    if (sujo) {
      const ok = await pedirConfirmacao(montarOpcoesConfirmacaoSairSemSalvarDavincerebrothers());
      if (!ok) {
        return;
      }
    }
    navigate("/");
  }

  async function aoSalvarProjetoDavincerebrothers() {
    if (!id || !projeto || gerando || salvando) {
      return;
    }
    setSalvando(true);
    try {
      const persistido = await salvarProjetoApiDavincerebrothers(id, projeto);
      setProjeto(persistido);
      setSalvo(clonarProjetoDetalheDavincerebrothers(persistido));
      setErro("");
      const toast = montarMensagemToastAposSalvarProjetoDavincerebrothers({ ok: true });
      pushToast(toast.message, toast.variant);
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Falha ao salvar o projeto.";
      setErro(mensagem);
      const toast = montarMensagemToastAposSalvarProjetoDavincerebrothers({
        ok: false,
        erro: mensagem,
      });
      pushToast(toast.message, toast.variant);
    } finally {
      setSalvando(false);
    }
  }

  async function aoGerarVideoDavincerebrothers() {
    if (!id || !projeto || gerando) {
      return;
    }
    try {
      const iniciado = await gerarVideoApiDavincerebrothers(id, projeto);
      setProjeto(iniciado);
      setSalvo(clonarProjetoDetalheDavincerebrothers(iniciado));
      setErro("");
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Falha ao gerar o vídeo.";
      setErro(mensagem);
      pushToast(mensagem, "error");
    }
  }

  async function aoCancelarGeracaoDavincerebrothers() {
    if (!id) {
      return;
    }
    try {
      const atualizado = await cancelarGeracaoVideoApiDavincerebrothers(id);
      setProjeto((atual) =>
        atual
          ? { ...atual, geracao: atualizado.geracao, versaoAtualId: atualizado.versaoAtualId }
          : atualizado,
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao cancelar a geração.");
    }
  }

  async function aoTornarVersaoAtualDavincerebrothers(versaoId: string) {
    if (!id || !versaoId || gerando) {
      return;
    }
    try {
      await tornarVersaoVideoAtualApiDavincerebrothers(id, versaoId);
      await carregarProjetoDavincerebrothers(id);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao restaurar a versão.");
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

  async function aoImportarFonteYoutubeDavincerebrothers(urlNormalizada: string) {
    if (!id || gerando || importandoYoutube) {
      return;
    }
    setImportandoYoutube(true);
    pushToast("Baixando vídeo do YouTube…", "info");
    try {
      let atual = projeto;
      if (sujo && atual) {
        atual = await salvarProjetoApiDavincerebrothers(id, atual);
      }
      const idsAntes = new Set((atual?.fontes || []).map((item) => item.id));
      const detalhe = await importarFonteYoutubeApiDavincerebrothers(id, urlNormalizada, {
        criarCue: youtubeCriaCue,
      });
      setProjeto(detalhe);
      setSalvo(clonarProjetoDetalheDavincerebrothers(detalhe));
      setErro("");
      setModalYoutubeAberto(false);
      const adicionada = detalhe.fontes.find((item) => !idsAntes.has(item.id));
      if (!youtubeCriaCue && indiceEscolherFonte != null && adicionada) {
        aoEscolherFonteDaCueDavincerebrothers(adicionada.id, adicionada.duracaoSegundos);
      }
      pushToast("Vídeo do YouTube importado.", "success");
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Falha ao importar o vídeo do YouTube.";
      setErro(mensagem);
      pushToast(mensagem, "error");
    } finally {
      setImportandoYoutube(false);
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

  function aoAplicarRecortesOrigemDavincerebrothers(
    recortes: { indice: number; inicioVideo: number; fimVideo: number }[],
  ) {
    if (!projeto || recortes.length === 0) {
      return;
    }
    let cues = projeto.cues;
    for (const recorte of recortes) {
      cues = aplicarRecorteOrigemUmParaUmDavincerebrothers(
        cues,
        recorte.indice,
        recorte.inicioVideo,
        recorte.fimVideo,
      );
    }
    aplicarCuesNoProjetoDavincerebrothers(cues);
  }

  function aoProjetoAtualizadoPelaBibliotecaDavincerebrothers(
    detalhe: ProjetoDetalheUiDavincerebrothers,
  ) {
    setProjeto((atual) =>
      atual
        ? {
            ...atual,
            fontes: detalhe.fontes,
            ffmpegDisponivel: detalhe.ffmpegDisponivel,
            geracao: detalhe.geracao,
            versaoAtualId: detalhe.versaoAtualId,
          }
        : detalhe,
    );
    setSalvo((atual) =>
      atual
        ? {
            ...atual,
            fontes: detalhe.fontes,
            ffmpegDisponivel: detalhe.ffmpegDisponivel,
            geracao: detalhe.geracao,
            versaoAtualId: detalhe.versaoAtualId,
          }
        : atual,
    );
  }

  function aoEscolherFonteDaCueDavincerebrothers(idFonte: string, duracaoSegundos: number) {
    const indice = indiceEscolherFonte;
    if (indice == null) {
      return;
    }
    setProjeto((atual) =>
      atual
        ? {
            ...atual,
            cues: aplicarTrocaFonteNaCueDavincerebrothers(
              atual.cues,
              indice,
              idFonte,
              duracaoSegundos,
            ),
          }
        : atual,
    );
    setIndiceSelecionado(indice);
    setBibliotecaAberta(false);
    setIndiceEscolherFonte(null);
    setIndiceOrigem(indice);
  }

  if (!id) {
    return (
      <main className="dv-page">
        <p className="dv-alerta" role="alert">
          Projeto não informado.
        </p>
      </main>
    );
  }

  if (!projeto) {
    return (
      <main className="dv-page">
        {erro ? (
          <p className="dv-alerta" role="alert">
            {erro}
          </p>
        ) : (
          <p className="dv-muted">Carregando projeto…</p>
        )}
        <button type="button" className="dv-btn dv-btn-secundario" onClick={() => navigate("/")}>
          Voltar
        </button>
      </main>
    );
  }

  return (
    <div className="dv-editor-shell">
      <header className="dv-header-fixed">
        <div className="dv-header-inner">
          <div className="dv-header-bar">
            <div className="dv-header-marca">
              <h1>{projeto.titulo}</h1>
              <p className="dv-header-subtitulo">Editor de vídeo por cues</p>
            </div>
            <div className="dv-header-divisoria" aria-hidden="true" />
            <div className="dv-header-toolbar">
              <button
                type="button"
                className="dv-btn dv-btn-secundario"
                onClick={() => void aoVoltarDavincerebrothers()}
              >
                Voltar
              </button>
              <ComponenteBotaoSairSessaoDavincerebrothers />
            </div>
          </div>
        </div>
      </header>
      <main className="dv-page dv-page-editor">
        {erro ? (
          <p className="dv-alerta" role="alert">
            {erro}
          </p>
        ) : null}
        <section className="dv-editor-grid">
          <div className="dv-card">
            <div className="dv-editor-player-cabecalho">
              <p className="dv-editor-player-cabecalho-titulo">Vídeo</p>
              <label className="dv-editor-toggle-legendas">
                <input
                  type="checkbox"
                  checked={legendasLigadas}
                  onChange={(evento) => setLegendasLigadas(evento.target.checked)}
                />
                Legendas no vídeo
              </label>
            </div>
            <ComponentePlayerVideoControlesEFaixaCuesDavincerebrothers
              urlVideoSrc={urlVideoSrc}
              videoRef={videoRef}
              cues={projeto.cues}
              indiceCueAtiva={indiceCueAtiva}
              aoClicarCue={setIndiceSelecionado}
              legendasLigadas={legendasLigadas}
            />
          </div>
          <div className="dv-card dv-editor-coluna-cues">
            <div className="dv-editor-coluna-cues-topo">
              <h2>Legendas ({projeto.cues.length})</h2>
              <div className="dv-editor-coluna-cues-toolbar">
                <label className="dv-btn dv-btn-secundario dv-btn-arquivo">
                  Importar vídeos
                  <input
                    type="file"
                    multiple
                    accept=".mp4,.webm,.mkv,.mov,video/mp4,video/webm,video/quicktime"
                    disabled={gerando}
                    onChange={(evento) => {
                      void aoImportarVideosDavincerebrothers(evento.target.files);
                      evento.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="dv-btn dv-btn-secundario"
                  disabled={gerando || importandoYoutube}
                  onClick={() => {
                    setYoutubeCriaCue(true);
                    setModalYoutubeAberto(true);
                  }}
                >
                  Colar link
                </button>
                <button
                  type="button"
                  className="dv-btn dv-btn-secundario"
                  disabled={gerando}
                  onClick={() => {
                    setIndiceEscolherFonte(null);
                    setBibliotecaAberta(true);
                  }}
                >
                  Mídias
                </button>
                <button
                  type="button"
                  className="dv-btn dv-btn-secundario"
                  disabled={gerando || projeto.fontes.length === 0}
                  onClick={aoAdicionarCueDavincerebrothers}
                >
                  Adicionar cue
                </button>
                <button
                  type="button"
                  className="dv-btn dv-btn-secundario"
                  disabled={gerando || indiceSelecionado == null}
                  onClick={aoPartirCueDavincerebrothers}
                >
                  Partir
                </button>
              </div>
            </div>
            {projeto.cues.length === 0 ? (
              <p className="dv-editor-vazio-cues dv-muted">
                Importe um vídeo para criar a primeira cue.
              </p>
            ) : (
              <ComponenteListaCartoesCuesSortableDavincerebrothers
                cues={projeto.cues}
                indiceSelecionado={indiceSelecionado}
                aoSelecionarIndice={setIndiceSelecionado}
                aoAlterarTextoCue={aoAlterarTextoCueDavincerebrothers}
                aoExcluirCue={aoExcluirCueDavincerebrothers}
                aoReordenarCues={aoReordenarCuesDavincerebrothers}
                aoAbrirOrigem={setIndiceOrigem}
                aoAbrirFonte={(indice) => {
                  setIndiceSelecionado(indice);
                  setIndiceEscolherFonte(indice);
                  setBibliotecaAberta(true);
                }}
                fontes={projeto.fontes}
                desabilitado={gerando}
              />
            )}
          </div>
        </section>
      </main>
      <footer className="dv-editor-rodape">
        <button
          type="button"
          className="dv-btn dv-btn-primario dv-btn-salvar-projeto"
          disabled={gerando || salvando}
          aria-busy={salvando}
          aria-label={montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers({
            sujo,
            salvando,
          })}
          onClick={() => void aoSalvarProjetoDavincerebrothers()}
        >
          {salvando ? <span className="dv-spinner-botao" aria-hidden /> : null}
          {salvando ? "Salvando…" : "Salvar projeto"}
          {deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers({ sujo, salvando }) ? (
            <span className="dv-bolinha-alteracoes-nao-salvas" aria-hidden />
          ) : null}
        </button>
        <button
          type="button"
          className="dv-btn dv-btn-primario"
          disabled={gerando}
          onClick={() => void aoGerarVideoDavincerebrothers()}
        >
          Gerar vídeo
        </button>
        <button
          type="button"
          className="dv-btn dv-btn-perigo"
          disabled={!gerando}
          onClick={() => void aoCancelarGeracaoDavincerebrothers()}
        >
          Cancelar
        </button>
        <label className="dv-campo-versao">
          Versão
          <select
            className="dv-select"
            aria-label="Versão do vídeo"
            disabled={gerando || versoes.versoes.length === 0}
            value={versoes.atualId ?? ""}
            onChange={(evento) => {
              const escolhida = evento.target.value;
              if (escolhida && escolhida !== versoes.atualId) {
                void aoTornarVersaoAtualDavincerebrothers(escolhida);
              }
            }}
          >
            {versoes.versoes.length === 0 ? <option value="">Sem versões</option> : null}
            {versoes.versoes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id}
              </option>
            ))}
          </select>
        </label>
        {gerando ? <span className="dv-badge-gerando">gerando…</span> : null}
      </footer>
      {bibliotecaAberta ? (
        <ComponenteModalEscolherFonteMidiaCueBibliotecaDavincerebrothers
          aberto
          idProjeto={id}
          fontes={projeto.fontes}
          idFonteAtual={
            indiceEscolherFonte != null
              ? projeto.cues[indiceEscolherFonte]?.idFonteVideo
              : null
          }
          permitirEscolher={indiceEscolherFonte != null}
          desabilitado={gerando}
          onFechar={() => {
            setBibliotecaAberta(false);
            setIndiceEscolherFonte(null);
          }}
          onEscolherFonte={aoEscolherFonteDaCueDavincerebrothers}
          onProjetoAtualizado={aoProjetoAtualizadoPelaBibliotecaDavincerebrothers}
          onColarLinkYoutube={() => {
            setYoutubeCriaCue(false);
            setModalYoutubeAberto(true);
          }}
        />
      ) : null}
      <ComponenteModalColarLinkYoutubeImportarFonteDavincerebrothers
        aberto={modalYoutubeAberto}
        importando={importandoYoutube}
        onFechar={() => {
          if (!importandoYoutube) {
            setModalYoutubeAberto(false);
          }
        }}
        onConfirmar={(url) => void aoImportarFonteYoutubeDavincerebrothers(url)}
      />
      {cueOrigem && indiceOrigem != null ? (
        <ComponenteModalOrigemRecorteJanelaFonteDavincerebrothers
          aberto
          urlVideoSrc={urlVideoOrigem}
          cues={projeto.cues}
          indiceCueInicial={indiceOrigem}
          duracaoFonteSegundos={duracaoFonteOrigem}
          onFechar={() => setIndiceOrigem(null)}
          onAplicar={aoAplicarRecortesOrigemDavincerebrothers}
        />
      ) : null}
      {elementoDialogoConfirmacao}
    </div>
  );
}
