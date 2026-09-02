export type VarianteBotaoConfirmarDialogoUiDavincerebrothers = "destrutiva" | "neutra";

export type OpcoesPedirConfirmacaoDialogoUiDavincerebrothers = {
  titulo: string;
  mensagem: string;
  rotuloConfirmar?: string;
  rotuloCancelar?: string;
  varianteConfirmar?: VarianteBotaoConfirmarDialogoUiDavincerebrothers;
};

export function montarOpcoesConfirmacaoApagarProjetoDavincerebrothers(): OpcoesPedirConfirmacaoDialogoUiDavincerebrothers {
  return {
    titulo: "Apagar projeto",
    mensagem: "Apagar este projeto? Essa ação não pode ser desfeita.",
    rotuloConfirmar: "Apagar",
    rotuloCancelar: "Cancelar",
    varianteConfirmar: "destrutiva",
  };
}

export function montarOpcoesConfirmacaoSairSemSalvarDavincerebrothers(): OpcoesPedirConfirmacaoDialogoUiDavincerebrothers {
  return {
    titulo: "Sair sem salvar",
    mensagem: "Há alterações não salvas. Sair mesmo assim?",
    rotuloConfirmar: "Sair",
    rotuloCancelar: "Continuar editando",
    varianteConfirmar: "neutra",
  };
}

export function montarOpcoesConfirmacaoDescartarRecortesOrigemDavincerebrothers(): OpcoesPedirConfirmacaoDialogoUiDavincerebrothers {
  return {
    titulo: "Descartar recortes",
    mensagem: "Há recortes não aplicados. Fechar e descartar?",
    rotuloConfirmar: "Descartar",
    rotuloCancelar: "Continuar",
    varianteConfirmar: "destrutiva",
  };
}
