import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  consultarSaudeApiDavincerebrothers,
  entrarSessaoApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";

export function ComponentePaginaEntrarSenhaAcessoDavincerebrothers() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    void consultarSaudeApiDavincerebrothers()
      .then((saude) => {
        if (!saude.senhaExigida) {
          navigate("/", { replace: true });
        }
      })
      .catch(() => undefined);
  }, [navigate]);

  async function aoEntrarDavincerebrothers() {
    if (!senha) {
      return;
    }
    setEnviando(true);
    try {
      await entrarSessaoApiDavincerebrothers(senha);
      navigate("/", { replace: true });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao entrar.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <header className="dv-header-fixed">
        <div className="dv-header-inner">
          <div className="dv-header-bar">
            <div className="dv-header-marca">
              <h1>Davincerebrothers</h1>
              <p className="dv-header-subtitulo">Acesso ao editor</p>
            </div>
          </div>
        </div>
      </header>
      <main className="dv-page">
        <section className="dv-card dv-card-entrar">
          <h2>Entrar</h2>
          {erro ? (
            <p className="dv-alerta" role="alert">
              {erro}
            </p>
          ) : null}
          <form
            onSubmit={(evento) => {
              evento.preventDefault();
              void aoEntrarDavincerebrothers();
            }}
          >
            <label className="dv-label" htmlFor="senha-acesso-davincerebrothers">
              Senha
            </label>
            <input
              id="senha-acesso-davincerebrothers"
              className="dv-input"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(evento) => setSenha(evento.target.value)}
            />
            <div className="dv-row dv-row-entrar">
              <button type="submit" className="dv-btn dv-btn-primario" disabled={enviando || !senha}>
                {enviando ? "Entrando…" : "Entrar"}
              </button>
            </div>
          </form>
        </section>
      </main>
    </>
  );
}
