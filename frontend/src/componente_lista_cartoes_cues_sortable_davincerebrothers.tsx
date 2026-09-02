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

import type { CueProjetoUiDavincerebrothers, FonteMidiaUiDavincerebrothers } from "./tipos_projeto_editor_video_davincerebrothers.ts";
import { rotuloFonteMidiaProjetoDavincerebrothers } from "./modulo_util_rotulo_fonte_midia_projeto_davincerebrothers.ts";

type PropsListaCartoesCuesSortableDavincerebrothers = {
  cues: CueProjetoUiDavincerebrothers[];
  indiceSelecionado: number | null;
  aoSelecionarIndice: (indice: number) => void;
  aoAlterarTextoCue: (indice: number, texto: string) => void;
  aoExcluirCue: (indice: number) => void;
  aoReordenarCues: (de: number, para: number) => void;
  aoAbrirOrigem: (indice: number) => void;
  aoAbrirFonte: (indice: number) => void;
  fontes: FonteMidiaUiDavincerebrothers[];
  desabilitado?: boolean;
};

function formatarTimestampCueDavincerebrothers(segundos: number): string {
  const s = Math.max(0, segundos);
  const m = Math.floor(s / 60);
  const resto = s - m * 60;
  const inteiro = Math.floor(resto);
  const ms = Math.round((resto - inteiro) * 1000);
  return `${m}:${String(inteiro).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

function formatarDuracaoCurtaDavincerebrothers(segundos: number): string {
  const arred = Math.max(0, Math.round(segundos));
  if (arred < 60) {
    return `${arred}s`;
  }
  const minutos = Math.floor(arred / 60);
  const resto = arred % 60;
  return resto === 0 ? `${minutos}min` : `${minutos}min ${resto}s`;
}

function CartaoCueSortableDavincerebrothers({
  cue,
  indice,
  total,
  selecionado,
  aoSelecionar,
  aoAlterarTexto,
  aoExcluir,
  aoAbrirOrigem,
  aoAbrirFonte,
  rotuloFonte,
  aoMover,
  desabilitado,
}: {
  cue: CueProjetoUiDavincerebrothers;
  indice: number;
  total: number;
  selecionado: boolean;
  aoSelecionar: () => void;
  aoAlterarTexto: (texto: string) => void;
  aoExcluir: () => void;
  aoAbrirOrigem: () => void;
  aoAbrirFonte: () => void;
  rotuloFonte: string;
  aoMover: (para: number) => void;
  desabilitado: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: cue.id });
  const estilo: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };
  const silencio = cue.audio === "silencio" || cue.semNarracao;
  const duracaoTimeline = Math.max(0, cue.fimTimelineSegundos - cue.inicioTimelineSegundos);
  const duracaoTela = Math.max(0, cue.fimVideoSegundos - cue.inicioVideoSegundos);
  const mostrarTela = Math.abs(duracaoTela - duracaoTimeline) > 0.05;
  const classes = [
    "dv-cartao-cue",
    selecionado ? "dv-cartao-cue--selecionado" : "",
    silencio ? "dv-cartao-cue--silencio" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li
      ref={setNodeRef}
      style={estilo}
      className={classes}
      aria-current={selecionado ? "true" : undefined}
      onClick={aoSelecionar}
    >
      <div className="dv-cartao-cue-cabecalho">
        <button
          type="button"
          className="dv-btn-arrastar"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Arrastar cue ${indice + 1}`}
          title="Arrastar para reordenar"
          disabled={desabilitado}
          onClick={(evento) => evento.stopPropagation()}
        >
          <span aria-hidden="true">⋮⋮</span>
        </button>
        <span className="dv-cartao-cue-numero" title={`Cue ${indice + 1} de ${total}`}>
          #{indice + 1}
        </span>
        <button
          type="button"
          className="dv-cartao-cue-nudge"
          disabled={desabilitado || indice === 0}
          title="Mover cue para cima"
          aria-label={`Mover cue ${indice + 1} para cima`}
          onClick={(evento) => {
            evento.stopPropagation();
            aoMover(indice - 1);
          }}
        >
          ↑
        </button>
        <button
          type="button"
          className="dv-cartao-cue-nudge"
          disabled={desabilitado || indice >= total - 1}
          title="Mover cue para baixo"
          aria-label={`Mover cue ${indice + 1} para baixo`}
          onClick={(evento) => {
            evento.stopPropagation();
            aoMover(indice + 1);
          }}
        >
          ↓
        </button>
        <button
          type="button"
          className="dv-cartao-cue-tempo"
          title="Selecionar esta cue"
          onClick={(evento) => {
            evento.stopPropagation();
            aoSelecionar();
          }}
        >
          {formatarTimestampCueDavincerebrothers(cue.inicioTimelineSegundos)}
          {" – "}
          {formatarTimestampCueDavincerebrothers(cue.fimTimelineSegundos)}
        </button>
        <span className="dv-cartao-cue-duracao" title="Duração desta cue na timeline">
          {formatarDuracaoCurtaDavincerebrothers(duracaoTimeline)}
        </span>
        {mostrarTela ? (
          <span className="dv-cartao-cue-tela" title="Duração da janela na origem">
            tela {formatarDuracaoCurtaDavincerebrothers(duracaoTela)}
          </span>
        ) : null}
        <span className="dv-cartao-cue-fonte" title={`Vídeo desta cue: ${rotuloFonte}`}>
          {rotuloFonte}
        </span>
        <button
          type="button"
          className="dv-cartao-cue-mini"
          title="Selecionar esta cue"
          onClick={(evento) => {
            evento.stopPropagation();
            aoSelecionar();
          }}
        >
          Ir
        </button>
        <button
          type="button"
          className="dv-cartao-cue-mini"
          disabled={desabilitado}
          title="Trocar o vídeo de origem desta cue"
          onClick={(evento) => {
            evento.stopPropagation();
            aoAbrirFonte();
          }}
        >
          Fonte
        </button>
        <button
          type="button"
          className="dv-cartao-cue-mini"
          disabled={desabilitado}
          title="Recortar trecho na origem desta cue"
          onClick={(evento) => {
            evento.stopPropagation();
            aoAbrirOrigem();
          }}
        >
          Origem
        </button>
        <button
          type="button"
          className="dv-cartao-cue-excluir"
          disabled={desabilitado}
          title="Remove esta cue da lista"
          onClick={(evento) => {
            evento.stopPropagation();
            aoExcluir();
          }}
        >
          Excluir
        </button>
      </div>
      {silencio ? (
        <div className="dv-cartao-cue-acoes-extras">
          <span className="dv-cartao-cue-badge-silencio">Sem narração</span>
        </div>
      ) : null}
      <div className="dv-cartao-cue-textos">
        <span className="dv-cartao-cue-rotulo">Legenda</span>
        <textarea
          className="dv-cartao-cue-textarea"
          aria-label={`Legenda da cue ${indice + 1}`}
          value={cue.texto}
          onChange={(evento) => aoAlterarTexto(evento.target.value)}
          onFocus={aoSelecionar}
          onClick={(evento) => evento.stopPropagation()}
          rows={3}
          disabled={desabilitado}
        />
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
  aoAbrirFonte,
  fontes,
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
        <div className="dv-lista-cues-wrap">
          <ol className="dv-lista-cues">
            {cues.map((cue, indice) => (
              <CartaoCueSortableDavincerebrothers
                key={cue.id}
                cue={cue}
                indice={indice}
                total={cues.length}
                selecionado={indiceSelecionado === indice}
                aoSelecionar={() => aoSelecionarIndice(indice)}
                aoAlterarTexto={(texto) => aoAlterarTextoCue(indice, texto)}
                aoExcluir={() => aoExcluirCue(indice)}
                aoAbrirOrigem={() => aoAbrirOrigem(indice)}
                aoAbrirFonte={() => aoAbrirFonte(indice)}
                rotuloFonte={rotuloFonteMidiaProjetoDavincerebrothers(fontes, cue.idFonteVideo)}
                aoMover={(para) => aoReordenarCues(indice, para)}
                desabilitado={desabilitado}
              />
            ))}
          </ol>
        </div>
      </SortableContext>
    </DndContext>
  );
}
