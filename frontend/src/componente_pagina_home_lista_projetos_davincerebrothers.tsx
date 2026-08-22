import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  apagarProjetoApiDavincerebrothers,
  consultarSaudeApiDavincerebrothers,
  criarProjetoApiDavincerebrothers,
  listarProjetosApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";
import type { ProjetoComMetadadosUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

export function ComponentePaginaHomeListaProjetosDavincerebrothers() {
  const navigate = useNavigate();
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
    if (!window.confirm("Apagar este projeto?")) {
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
    <main>
      <h1>Davincerebrothers</h1>
      {!ffmpegDisponivel ? (
        <p role="alert">ffmpeg/ffprobe não encontrados no PATH.</p>
      ) : null}
      {erro ? <p role="alert">{erro}</p> : null}
      <form
        onSubmit={(evento) => {
          evento.preventDefault();
          void aoCriarNovoProjetoDavincerebrothers();
        }}
      >
        <input
          aria-label="Título do novo projeto"
          value={tituloNovo}
          onChange={(evento) => setTituloNovo(evento.target.value)}
        />
        <button type="submit">Novo</button>
      </form>
      <ul>
        {projetos.map((projeto) => (
          <li key={projeto.id}>
            <span>{projeto.titulo}</span>
            {projeto.atualizadoEm ? <time dateTime={projeto.atualizadoEm}>{projeto.atualizadoEm}</time> : null}
            <Link to={`/projetos/${projeto.id}`}>Abrir</Link>
            <button
              type="button"
              onClick={() => void aoApagarProjetoDavincerebrothers(projeto.id)}
            >
              Apagar
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
