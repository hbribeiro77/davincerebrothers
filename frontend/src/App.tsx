import { Route, Routes } from "react-router-dom";

import { ComponentePaginaHomeListaProjetosDavincerebrothers } from "./componente_pagina_home_lista_projetos_davincerebrothers.tsx";

function PaginaEditorProjetoVazio() {
  return null;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ComponentePaginaHomeListaProjetosDavincerebrothers />} />
      <Route path="/projetos/:id" element={<PaginaEditorProjetoVazio />} />
    </Routes>
  );
}
