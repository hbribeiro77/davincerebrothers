import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CSSProperties } from "react";

import type { CueProjetoUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";

type PropsListaCartoesCuesSortableDavincerebrothers = {
  cues: CueProjetoUiDavincerebrothers[];
  indiceSelecionado: number | null;
  aoSelecionarIndice: (indice: number) => void;
  aoAlterarTextoCue: (indice: number, texto: string) => void;
  aoExcluirCue: (indice: number) => void;
  aoReordenarCues: (de: number, para: number) => void;
  aoAbrirOrigem: (indice: number) => void;
  desabilitado?: boolean;
};

function CartaoCueSortableDavincerebrothers({
  cue,
  indice,
  selecionado,
  aoSelecionar,
  aoAlterarTexto,
  aoExcluir,
  aoAbrirOrigem,
  desabilitado,
}: {
  cue: CueProjetoUiDavincerebrothers;
  indice: number;
  selecionado: boolean;
  aoSelecionar: () => void;
  aoAlterarTexto: (texto: string) => void;
  aoExcluir: () => void;
  aoAbrirOrigem: () => void;
  desabilitado: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: cue.id });
  const estilo: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
    border: selecionado ? "2px solid #1d4ed8" : "1px solid #ccc",
    padding: "0.5rem",
    marginBottom: "0.5rem",
    listStyle: "none",
    background: "#fff",
  };

  return (
    <li ref={setNodeRef} style={estilo} aria-current={selecionado ? "true" : undefined}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Arrastar cue ${indice + 1}`}
          disabled={desabilitado}
        >
          ⋮⋮
        </button>
        <button type="button" onClick={aoSelecionar} style={{ flex: "0 0 auto" }}>
          Cue {indice + 1}
        </button>
        <textarea
          aria-label={`Legenda da cue ${indice + 1}`}
          value={cue.texto}
          onChange={(evento) => aoAlterarTexto(evento.target.value)}
          onFocus={aoSelecionar}
          rows={3}
          style={{ flex: 1 }}
          disabled={desabilitado}
        />
        <button type="button" onClick={aoAbrirOrigem} disabled={desabilitado}>
          Origem
        </button>
        <button type="button" onClick={aoExcluir} disabled={desabilitado}>
          Excluir
        </button>
      </div>
    </li>
  );
}

export function ComponenteListaCartoesCuesSortableDavincerebrothers({
  cues,
  indiceSelecionado,
  aoSelecionarIndice,
  aoAlterarTextoCue,
  aoExcluirCue,
  aoReordenarCues,
  aoAbrirOrigem,
  desabilitado = false,
}: PropsListaCartoesCuesSortableDavincerebrothers) {
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  function aoTerminarArraste(evento: DragEndEvent) {
    if (desabilitado) {
      return;
    }
    const { active, over } = evento;
    if (!over || active.id === over.id) {
      return;
    }
    const de = cues.findIndex((cue) => cue.id === active.id);
    const para = cues.findIndex((cue) => cue.id === over.id);
    if (de < 0 || para < 0) {
      return;
    }
    aoReordenarCues(de, para);
  }

  return (
    <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoTerminarArraste}>
      <SortableContext items={cues.map((cue) => cue.id)} strategy={verticalListSortingStrategy}>
        <ol style={{ padding: 0, margin: 0 }}>
          {cues.map((cue, indice) => (
            <CartaoCueSortableDavincerebrothers
              key={cue.id}
              cue={cue}
              indice={indice}
              selecionado={indiceSelecionado === indice}
              aoSelecionar={() => aoSelecionarIndice(indice)}
              aoAlterarTexto={(texto) => aoAlterarTextoCue(indice, texto)}
              aoExcluir={() => aoExcluirCue(indice)}
              aoAbrirOrigem={() => aoAbrirOrigem(indice)}
              desabilitado={desabilitado}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
