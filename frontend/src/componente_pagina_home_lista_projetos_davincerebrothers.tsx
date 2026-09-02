import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ComponenteBotaoSairSessaoDavincerebrothers } from "./componente_botao_sair_sessao_davincerebrothers.tsx";
import { usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers } from "./hook_usar_dialogo_confirmacao_acao_ui_substituindo_window_confirm_davincerebrothers.tsx";
import {
  apagarProjetoApiDavincerebrothers,
  consultarSaudeApiDavincerebrothers,
  criarProjetoApiDavincerebrothers,
  listarProjetosApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";
import { montarOpcoesConfirmacaoApagarProjetoDavincerebrothers } from "./modulo_util_opcoes_dialogo_confirmacao_acao_ui_davincerebrothers.ts";
import {
  formatarSegundosComoMmSsDavincerebrothers,
  somarDuracaoTimelineCuesDavincerebrothers,
} from "./modulo_util_duracao_timeline_cues_davincerebrothers.ts";
import type { ProjetoComMetadadosUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

function formatarDataProjetoDavincerebrothers(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) {
    return iso;
  }
  return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function ComponentePaginaHomeListaProjetosDavincerebrothers() {
  const navigate = useNavigate();
  const { pedirConfirmacao, elementoDialogoConfirmacao } =
    usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers();
  const [tituloNovo, setTituloNovo] = useState("");
  const [projetos, setProjetos] = useState<ProjetoComMetadadosUiDavincerebrothers[]>(
    [],
  );
  const [ffmpegDisponivel, setFfmpegDisponivel] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    void carregarInicioDavincerebrothers();
  }, []);

  async function carregarInicioDavincerebrothers() {
    try {
      const [lista, saude] = await Promise.all([
        listarProjetosApiDavincerebrothers(),
        consultarSaudeApiDavincerebrothers(),
      ]);
      setProjetos(lista);
      setFfmpegDisponivel(saude.ffmpeg);
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar projetos.");
    }
  }

  async function aoCriarNovoProjetoDavincerebrothers() {
    const titulo = tituloNovo.trim();
    if (!titulo) {
      return;
    }
    try {
      const criado = await criarProjetoApiDavincerebrothers(titulo);
      navigate(`/projetos/${criado.id}`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao criar projeto.");
    }
  }

  async function aoApagarProjetoDavincerebrothers(id: string) {
    const ok = await pedirConfirmacao(montarOpcoesConfirmacaoApagarProjetoDavincerebrothers());
    if (!ok) {
      return;
    }
    try {
      await apagarProjetoApiDavincerebrothers(id);
      setProjetos((atual) => atual.filter((item) => item.id !== id));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao apagar projeto.");
    }
  }

  return (
    <>
      {elementoDialogoConfirmacao}
      <header className="dv-header-fixed">
        <div className="dv-header-inner">
          <div className="dv-header-bar">
            <div className="dv-header-marca">
              <h1>Davincerebrothers</h1>
              <p className="dv-header-subtitulo">
                Editor de vídeo por cues — recorte, legendas e MP4 local.
              </p>
            </div>
            <div className="dv-header-toolbar dv-header-toolbar--direita">
              <ComponenteBotaoSairSessaoDavincerebrothers />
            </div>
          </div>
        </div>
      </header>
      <main className="dv-page">
        {!ffmpegDisponivel ? (
          <p className="dv-alerta dv-alerta--aviso" role="alert">
            ffmpeg/ffprobe não encontrados no PATH.
          </p>
        ) : null}
        {erro ? (
          <p className="dv-alerta" role="alert">
            {erro}
          </p>
        ) : null}
        <section className="dv-card">
          <h2>Novo projeto</h2>
          <form
            onSubmit={(evento) => {
              evento.preventDefault();
              void aoCriarNovoProjetoDavincerebrothers();
            }}
          >
            <label className="dv-label" htmlFor="titulo-novo-projeto-davincerebrothers">
              Título
            </label>
            <div className="dv-row">
              <input
                id="titulo-novo-projeto-davincerebrothers"
                className="dv-input"
                aria-label="Título do novo projeto"
                placeholder="Tutorial do portal"
                value={tituloNovo}
                onChange={(evento) => setTituloNovo(evento.target.value)}
              />
              <button className="dv-btn dv-btn-primario" type="submit">
                Novo
              </button>
            </div>
          </form>
        </section>
        <section className="dv-card">
          <h2>Projetos</h2>
          {projetos.length === 0 ? (
            <p className="dv-muted">Nenhum projeto ainda. Crie um acima e importe um vídeo.</p>
          ) : (
            <ul className="dv-lista-projetos">
              {projetos.map((projeto) => {
                const duracao = somarDuracaoTimelineCuesDavincerebrothers(projeto.cues);
                return (
                  <li key={projeto.id} className="dv-item-projeto">
                    <div className="dv-item-projeto-meta">
                      <span className="dv-item-projeto-titulo">{projeto.titulo}</span>
                      <span className="dv-muted">
                        {projeto.atualizadoEm ? (
                          <time dateTime={projeto.atualizadoEm}>
                            {formatarDataProjetoDavincerebrothers(projeto.atualizadoEm)}
                          </time>
                        ) : null}
                        {duracao > 0
                          ? ` · ${formatarSegundosComoMmSsDavincerebrothers(duracao)}`
                          : ""}
                      </span>
                    </div>
                    <div className="dv-item-projeto-acoes">
                      <Link className="dv-linkbtn" to={`/projetos/${projeto.id}`}>
                        Abrir
                      </Link>
                      <button
                        type="button"
                        className="dv-btn dv-btn-perigo"
                        onClick={() => void aoApagarProjetoDavincerebrothers(projeto.id)}
                      >
                        Apagar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
