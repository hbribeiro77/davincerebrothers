import {
  montarUrlExportacaoLegendasProjetoDavincerebrothers,
  montarUrlExportacaoVideoProjetoDavincerebrothers,
} from "./modulo_api_projetos_editor_video_davincerebrothers.ts";

export type VarianteToastFeedbackUiDavincerebrothers = "success" | "error" | "info";

export type MensagemToastFeedbackUiDavincerebrothers = {
  message: string;
  variant: VarianteToastFeedbackUiDavincerebrothers;
};

export type AcaoAposPollGeracaoVideoDavincerebrothers =
  | { tipo: "sucesso" }
  | { tipo: "cancelou" }
  | { tipo: "falhou"; erro: string };

export function montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers(args: {
  sujo: boolean;
  salvando: boolean;
}): string {
  if (args.salvando) {
    return "Salvando projeto";
  }
  if (args.sujo) {
    return "Salvar projeto (alterações não salvas)";
  }
  return "Salvar projeto";
}

export function deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers(args: {
  sujo: boolean;
  salvando: boolean;
}): boolean {
  return args.sujo && !args.salvando;
}

export function montarMensagemToastAposSalvarProjetoDavincerebrothers(args: {
  ok: boolean;
  erro?: string;
}): MensagemToastFeedbackUiDavincerebrothers {
  if (args.ok) {
    return {
      message: "Projeto salvo (legendas e tempos). O MP4 só muda ao gerar o vídeo.",
      variant: "success",
    };
  }
  const erro = args.erro?.trim();
  return {
    message: erro || "Falha ao salvar o projeto.",
    variant: "error",
  };
}

export function decidirAcaoAposPollGeracaoVideoDavincerebrothers(args: {
  status: "gerando" | "ocioso" | "falhou";
  erro: string | null;
  versaoAtualId: string | null;
  versaoQuandoGeracaoComecou: string | null;
}): AcaoAposPollGeracaoVideoDavincerebrothers | { tipo: "continuar" } {
  if (args.status === "gerando") {
    return { tipo: "continuar" };
  }
  if (args.status === "falhou") {
    return { tipo: "falhou", erro: args.erro?.trim() || "Falha ao gerar o vídeo." };
  }
  if (args.versaoAtualId && args.versaoAtualId !== args.versaoQuandoGeracaoComecou) {
    return { tipo: "sucesso" };
  }
  return { tipo: "cancelou" };
}

export function montarMensagemToastAposGeracaoVideoDavincerebrothers(
  acao: AcaoAposPollGeracaoVideoDavincerebrothers,
): MensagemToastFeedbackUiDavincerebrothers {
  if (acao.tipo === "sucesso") {
    return {
      message: "Vídeo gerado. O download do MP4 e das legendas começou.",
      variant: "success",
    };
  }
  if (acao.tipo === "falhou") {
    return { message: acao.erro, variant: "error" };
  }
  return { message: "Geração cancelada.", variant: "info" };
}

export function listarAncorasDownloadExportacaoAposGeracaoDavincerebrothers(
  idProjeto: string,
): { href: string; nomeArquivo: string }[] {
  return [
    {
      href: montarUrlExportacaoVideoProjetoDavincerebrothers(idProjeto),
      nomeArquivo: "video.mp4",
    },
    {
      href: montarUrlExportacaoLegendasProjetoDavincerebrothers(idProjeto),
      nomeArquivo: "legendas.vtt",
    },
  ];
}

export function dispararDownloadsExportacaoAposGeracaoDavincerebrothers(
  idProjeto: string,
  clicarAncora: (href: string, nomeArquivo: string) => void,
  agendar: (fn: () => void, atrasoMs: number) => void = (fn) => {
    fn();
  },
): void {
  listarAncorasDownloadExportacaoAposGeracaoDavincerebrothers(idProjeto).forEach((item, indice) => {
    agendar(() => clicarAncora(item.href, item.nomeArquivo), indice * 400);
  });
}

export function clicarAncoraDownloadNoDocumentoDavincerebrothers(
  href: string,
  nomeArquivo: string,
): void {
  const ancora = document.createElement("a");
  ancora.href = href;
  ancora.download = nomeArquivo;
  ancora.rel = "noopener";
  document.body.appendChild(ancora);
  ancora.click();
  ancora.remove();
}
