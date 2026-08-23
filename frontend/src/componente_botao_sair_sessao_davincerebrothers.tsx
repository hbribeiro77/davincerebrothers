import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  consultarSaudeApiDavincerebrothers,
  sairSessaoApiDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";

export function ComponenteBotaoSairSessaoDavincerebrothers() {
  const navigate = useNavigate();
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    void consultarSaudeApiDavincerebrothers()
      .then((saude) => setVisivel(saude.senhaExigida))
      .catch(() => setVisivel(false));
  }, []);

  if (!visivel) {
    return null;
  }

  return (
    <button
      type="button"
      className="dv-btn dv-btn-secundario"
      onClick={() => {
        void sairSessaoApiDavincerebrothers()
          .catch(() => undefined)
          .finally(() => navigate("/entrar", { replace: true }));
      }}
    >
      Sair
    </button>
  );
}
