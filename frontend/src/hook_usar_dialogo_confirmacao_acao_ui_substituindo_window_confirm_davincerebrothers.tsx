/**
 * Substitui ``window.confirm`` pelo overlay customizado do app.
 * Uso: ``const ok = await pedirConfirmacao({...}); if (!ok) return;``
 * e renderizar ``elementoDialogoConfirmacao`` no JSX do componente.
 */

import { useCallback, useRef, useState, type ReactElement } from "react";

import { ComponenteDialogoConfirmacaoAcaoDestrutivaOverlayDavincerebrothers } from "./componente_dialogo_confirmacao_acao_destrutiva_overlay_davincerebrothers.tsx";
import type { OpcoesPedirConfirmacaoDialogoUiDavincerebrothers } from "./modulo_util_opcoes_dialogo_confirmacao_acao_ui_davincerebrothers.ts";

type PedidoConfirmacaoPendenteUiDavincerebrothers = OpcoesPedirConfirmacaoDialogoUiDavincerebrothers & {
  resolver: (ok: boolean) => void;
};

export type ResultadoHookDialogoConfirmacaoAcaoUiDavincerebrothers = {
  pedirConfirmacao: (
    opcoes: OpcoesPedirConfirmacaoDialogoUiDavincerebrothers,
  ) => Promise<boolean>;
  elementoDialogoConfirmacao: ReactElement;
};

export function usarDialogoConfirmacaoAcaoUiSubstituindoWindowConfirmDavincerebrothers(): ResultadoHookDialogoConfirmacaoAcaoUiDavincerebrothers {
  const [pedido, setPedido] = useState<PedidoConfirmacaoPendenteUiDavincerebrothers | null>(
    null,
  );
  const pedidoRef = useRef<PedidoConfirmacaoPendenteUiDavincerebrothers | null>(null);

  const fecharComResultado = useCallback((ok: boolean) => {
    const atual = pedidoRef.current;
    pedidoRef.current = null;
    setPedido(null);
    atual?.resolver(ok);
  }, []);

  const pedirConfirmacao = useCallback(
    (opcoes: OpcoesPedirConfirmacaoDialogoUiDavincerebrothers) => {
      return new Promise<boolean>((resolver) => {
        if (pedidoRef.current) {
          pedidoRef.current.resolver(false);
        }
        const novo: PedidoConfirmacaoPendenteUiDavincerebrothers = { ...opcoes, resolver };
        pedidoRef.current = novo;
        setPedido(novo);
      });
    },
    [],
  );

  const elementoDialogoConfirmacao = (
    <ComponenteDialogoConfirmacaoAcaoDestrutivaOverlayDavincerebrothers
      aberto={pedido !== null}
      titulo={pedido?.titulo || ""}
      mensagem={pedido?.mensagem || ""}
      rotuloConfirmar={pedido?.rotuloConfirmar}
      rotuloCancelar={pedido?.rotuloCancelar}
      varianteConfirmar={pedido?.varianteConfirmar ?? "destrutiva"}
      aoConfirmar={() => fecharComResultado(true)}
      aoCancelar={() => fecharComResultado(false)}
    />
  );

  return { pedirConfirmacao, elementoDialogoConfirmacao };
}
