import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { VarianteToastFeedbackUiDavincerebrothers } from "./modulo_util_toast_salvar_e_download_apos_geracao_video_davincerebrothers.ts";

import "./estilos_css_portal_toasts_feedback_acoes_ui_davincerebrothers.css";

type ItemToastInternoDavincerebrothers = {
  id: string;
  message: string;
  variant: VarianteToastFeedbackUiDavincerebrothers;
};

type ValorContextoToastDavincerebrothers = {
  pushToast: (message: string, variant?: VarianteToastFeedbackUiDavincerebrothers) => void;
};

const ContextoToastFeedbackAcoesUiDavincerebrothers =
  createContext<ValorContextoToastDavincerebrothers | null>(null);

const DURACAO_MS_TOAST_PADRAO_DAVINCEREBROTHERS = 4200;
const MAX_TOASTS_VISIVEIS_SIMULTANEOS_DAVINCEREBROTHERS = 5;

function novoIdToastDavincerebrothers(): string {
  return typeof globalThis.crypto !== "undefined" && "randomUUID" in globalThis.crypto
    ? globalThis.crypto.randomUUID()
    : `toast-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function usarToastFeedbackAcoesUiDavincerebrothers(): ValorContextoToastDavincerebrothers {
  const valor = useContext(ContextoToastFeedbackAcoesUiDavincerebrothers);
  if (!valor) {
    throw new Error(
      "usarToastFeedbackAcoesUiDavincerebrothers: envolva a árvore com ProvedorToastsFeedbackAcoesUiDavincerebrothers.",
    );
  }
  return valor;
}

export function ProvedorToastsFeedbackAcoesUiDavincerebrothers(props: { children: ReactNode }) {
  const [items, setItems] = useState<ItemToastInternoDavincerebrothers[]>([]);
  const timeoutsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timeouts = timeoutsRef.current;
    return () => {
      for (const t of timeouts.values()) {
        window.clearTimeout(t);
      }
      timeouts.clear();
    };
  }, []);

  const pushToast = useCallback(
    (message: string, variant: VarianteToastFeedbackUiDavincerebrothers = "info") => {
      const id = novoIdToastDavincerebrothers();
      setItems((prev) => [
        ...prev.slice(-(MAX_TOASTS_VISIVEIS_SIMULTANEOS_DAVINCEREBROTHERS - 1)),
        { id, message, variant },
      ]);
      const prevT = timeoutsRef.current.get(id);
      if (prevT !== undefined) {
        window.clearTimeout(prevT);
      }
      const t = window.setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== id));
        timeoutsRef.current.delete(id);
      }, DURACAO_MS_TOAST_PADRAO_DAVINCEREBROTHERS);
      timeoutsRef.current.set(id, t);
    },
    [],
  );

  const valor = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ContextoToastFeedbackAcoesUiDavincerebrothers.Provider value={valor}>
      {props.children}
      {createPortal(
        <div className="dv-toast-stack" aria-live="polite">
          {items.map((it) => (
            <div key={it.id} className={`dv-toast dv-toast-${it.variant}`} role="status">
              <div className="dv-toast-mensagem">{it.message}</div>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ContextoToastFeedbackAcoesUiDavincerebrothers.Provider>
  );
}
