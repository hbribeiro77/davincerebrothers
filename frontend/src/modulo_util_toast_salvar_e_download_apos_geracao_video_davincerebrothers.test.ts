import { describe, expect, it, vi } from "vitest";

import { montarUrlExportacaoLegendasProjetoDavincerebrothers, montarUrlExportacaoVideoProjetoDavincerebrothers } from "./modulo_api_projetos_editor_video_davincerebrothers.ts";
import {
  decidirAcaoAposPollGeracaoVideoDavincerebrothers,
  deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers,
  dispararDownloadsExportacaoAposGeracaoDavincerebrothers,
  listarAncorasDownloadExportacaoAposGeracaoDavincerebrothers,
  montarMensagemToastAposGeracaoVideoDavincerebrothers,
  montarMensagemToastAposSalvarProjetoDavincerebrothers,
  montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers,
} from "./modulo_util_toast_salvar_e_download_apos_geracao_video_davincerebrothers.ts";

describe("montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers", () => {
  it("avisa alterações não salvas quando o projeto está sujo", () => {
    expect(
      montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers({ sujo: true, salvando: false }),
    ).toBe("Salvar projeto (alterações não salvas)");
  });

  it("usa Salvando projeto enquanto o pedido está em andamento", () => {
    expect(
      montarRotuloAcessivelBotaoSalvarProjetoDavincerebrothers({ sujo: true, salvando: true }),
    ).toBe("Salvando projeto");
  });
});

describe("deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers", () => {
  it("mostra a bolinha só com alteração pendente e sem spinner", () => {
    expect(deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers({ sujo: true, salvando: false })).toBe(
      true,
    );
    expect(deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers({ sujo: true, salvando: true })).toBe(
      false,
    );
    expect(deveExibirBolinhaAlteracoesNaoSalvasDavincerebrothers({ sujo: false, salvando: false })).toBe(
      false,
    );
  });
});

describe("montarMensagemToastAposSalvarProjetoDavincerebrothers", () => {
  it("explica que o MP4 só muda ao gerar", () => {
    expect(montarMensagemToastAposSalvarProjetoDavincerebrothers({ ok: true })).toEqual({
      message: "Projeto salvo (legendas e tempos). O MP4 só muda ao gerar o vídeo.",
      variant: "success",
    });
  });

  it("usa a mensagem de erro da API quando o save falha", () => {
    expect(
      montarMensagemToastAposSalvarProjetoDavincerebrothers({
        ok: false,
        erro: "Projeto em geração.",
      }),
    ).toEqual({
      message: "Projeto em geração.",
      variant: "error",
    });
  });
});

describe("decidirAcaoAposPollGeracaoVideoDavincerebrothers", () => {
  it("baixa quando a geração termina com versão nova", () => {
    expect(
      decidirAcaoAposPollGeracaoVideoDavincerebrothers({
        status: "ocioso",
        erro: null,
        versaoAtualId: "v0002",
        versaoQuandoGeracaoComecou: "v0001",
      }),
    ).toEqual({ tipo: "sucesso" });
  });

  it("trata cancelamento quando o status volta a ocioso sem versão nova", () => {
    expect(
      decidirAcaoAposPollGeracaoVideoDavincerebrothers({
        status: "ocioso",
        erro: null,
        versaoAtualId: "v0001",
        versaoQuandoGeracaoComecou: "v0001",
      }),
    ).toEqual({ tipo: "cancelou" });
  });

  it("propaga falha da geração", () => {
    expect(
      decidirAcaoAposPollGeracaoVideoDavincerebrothers({
        status: "falhou",
        erro: "ffmpeg ausente",
        versaoAtualId: "v0001",
        versaoQuandoGeracaoComecou: "v0001",
      }),
    ).toEqual({ tipo: "falhou", erro: "ffmpeg ausente" });
  });
});

describe("montarMensagemToastAposGeracaoVideoDavincerebrothers", () => {
  it("avisa que o download começou após sucesso", () => {
    expect(montarMensagemToastAposGeracaoVideoDavincerebrothers({ tipo: "sucesso" })).toEqual({
      message: "Vídeo gerado. O download do MP4 e das legendas começou.",
      variant: "success",
    });
  });
});

describe("listarAncorasDownloadExportacaoAposGeracaoDavincerebrothers", () => {
  it("inclui MP4 e VTT da versão atual", () => {
    expect(listarAncorasDownloadExportacaoAposGeracaoDavincerebrothers("proj-1")).toEqual([
      {
        href: montarUrlExportacaoVideoProjetoDavincerebrothers("proj-1"),
        nomeArquivo: "video.mp4",
      },
      {
        href: montarUrlExportacaoLegendasProjetoDavincerebrothers("proj-1"),
        nomeArquivo: "legendas.vtt",
      },
    ]);
  });
});

describe("dispararDownloadsExportacaoAposGeracaoDavincerebrothers", () => {
  it("dispara clique nas duas âncoras na ordem vídeo depois legendas", () => {
    const clicar = vi.fn();
    dispararDownloadsExportacaoAposGeracaoDavincerebrothers("proj-9", clicar);
    expect(clicar.mock.calls).toEqual([
      [montarUrlExportacaoVideoProjetoDavincerebrothers("proj-9"), "video.mp4"],
      [montarUrlExportacaoLegendasProjetoDavincerebrothers("proj-9"), "legendas.vtt"],
    ]);
  });
});
