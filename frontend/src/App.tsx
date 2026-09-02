import { Route, Routes } from "react-router-dom";

import { ComponentePaginaEditorProjetoVideoCuesDavincerebrothers } from "./componente_pagina_editor_projeto_video_cues_davincerebrothers.tsx";
import { ComponentePaginaEntrarSenhaAcessoDavincerebrothers } from "./componente_pagina_entrar_senha_acesso_davincerebrothers.tsx";
import { ComponentePaginaHomeListaProjetosDavincerebrothers } from "./componente_pagina_home_lista_projetos_davincerebrothers.tsx";
import { ProvedorToastsFeedbackAcoesUiDavincerebrothers } from "./provedor_contexto_e_hook_uso_toasts_feedback_acoes_ui_davincerebrothers.tsx";

export default function App() {
  return (
    <ProvedorToastsFeedbackAcoesUiDavincerebrothers>
      <Routes>
        <Route path="/" element={<ComponentePaginaHomeListaProjetosDavincerebrothers />} />
        <Route path="/entrar" element={<ComponentePaginaEntrarSenhaAcessoDavincerebrothers />} />
        <Route
          path="/projetos/:id"
          element={<ComponentePaginaEditorProjetoVideoCuesDavincerebrothers />}
        />
      </Routes>
    </ProvedorToastsFeedbackAcoesUiDavincerebrothers>
  );
}
