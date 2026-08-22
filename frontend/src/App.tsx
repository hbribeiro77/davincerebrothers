import { Route, Routes } from "react-router-dom";

function PaginaEditorProjetoVazio() {
  return null;
}

export default function App() {
  return (
    <>
      <p>Davincerebrothers</p>
      <Routes>
        <Route path="/" element={null} />
        <Route path="/projetos/:id" element={<PaginaEditorProjetoVazio />} />
      </Routes>
    </>
  );
}
