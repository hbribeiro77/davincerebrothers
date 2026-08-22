# Design: Davincerebrothers — editor de vídeo por cues

Data: 2026-08-22  
Status: rascunho para revisão

## Problema

O Transcribrothers já tem um editor de vídeo narrado maduro (cues, janelas de fonte, remux ffmpeg, versões, biblioteca de mídias). Ele só existe como pós-processo de um job de tutorial: depende de Markdown, STT, `steps_json` e, no fluxo completo, LiteLLM/TTS.

Queremos um app **só de edição**, nesta pasta, que reaproveite aquele modelo mental e o motor de montagem, sem essas amarras. O Transcribrothers **não é dependência de runtime**: pode estar desligado. Código útil será **copiado e adaptado** uma vez para este repo.

## Decisões confirmadas

| Tema | Escolha |
|------|---------|
| Produto (MVP) | Editor de screencast/tutorial por **cues**, não NLE de várias faixas |
| Áudio no MVP | Original da fonte, ou cue em silêncio. **Sem gerar TTS** |
| Modelo de dados | Pronto para TTS (`audio: original \| tts \| silencio`, campos de voz vazios) |
| Retarget | Presente no **motor** desde o início; **UI do MVP em 1:1** (janela = slot = WAV) |
| Nascimento do projeto | Importar 1+ vídeos → cada arquivo vira uma cue do clipe inteiro. Pasta vazia + «Adicionar cue» também existe |
| Texto da cue | Legenda editável, overlay no player, export VTT. Não gera fala no MVP |
| App | Web local: Vite/React + FastAPI + ffmpeg. Editor é **página**, não modal |
| Persistência | Pasta no disco = projeto. `projeto.json` é a fonte da verdade. VTT é export |
| Implementação | Casca nova + motor conhecido (copiar/adaptar ffmpeg, player, cues, fontes, versões) |
| Fora do MVP | TTS/LiteLLM, faixas extras, transições, vinheta/separador, fatiar por silêncio/cena |
| Portas | UI **3070**, API **5070**. Vite faz proxy de `/api` → `127.0.0.1:5070` |
| Transcribrothers | Não editar aquele repo. Não chamar a API dele |

## Público e sucesso

Persona: a mesma pessoa que usa o Transcribrothers para documentar telas, agora quer montar um vídeo a partir de gravações **sem** passar por transcrição.

O MVP é sucesso quando dá para: criar projeto → importar vídeos → editar legendas e recortes → salvar → gerar MP4 + VTT → baixar → reabrir o projeto outro dia.

## Arquitetura

Dois processos locais, uma pessoa, sem autenticação.

```text
Navegador (3070)
    │  /api  (proxy Vite)
    ▼
FastAPI (5070)  ── ffmpeg / ffprobe
    │
    ▼
DAVINCEREBROTHERS_DATA_DIR/projetos/{id}/
```

- Sem Redis, Celery ou LiteLLM no MVP.
- Sem SQLite no MVP: a home **varre** `projetos/*/projeto.json`.
- Índice «recentes» em banco fica para depois, se a lista ficar lenta.

### Layout no disco

```text
{DAVINCEREBROTHERS_DATA_DIR}/
  projetos/
    {id}/
      projeto.json
      fontes/
        manifesto.json
        {id_fonte}{ext}
      audio/
        cue_{id-da-cue}.wav
      cache/
        segmentos_retarget/
      versoes/
        manifesto.json
        v0001/
          meta.json
          thumbnail.jpg
          projeto.json
          video.mp4
          legendas.vtt
          audio/
      exportacoes/
        video.mp4
        legendas.vtt
```

`id` do projeto: UUID (pasta estável). O nome amigável fica em `projeto.json.titulo`.

`DAVINCEREBROTHERS_DATA_DIR` padrão em desenvolvimento: `{repo}/dados_locais_davincerebrothers` (fora do git). Sobrescreve por variável de ambiente / `.env` do backend.

### `projeto.json` (fonte da verdade)

```json
{
  "versao_schema": 1,
  "id": "uuid",
  "titulo": "Tutorial do portal",
  "criado_em": "2026-08-22T18:00:00Z",
  "atualizado_em": "2026-08-22T18:10:00Z",
  "encode": { "largura": 1920, "altura": 1080, "fps": 30 },
  "cues": [
    {
      "id": "uuid-da-cue",
      "texto": "nome-do-arquivo.mp4",
      "inicio_timeline_segundos": 0,
      "fim_timeline_segundos": 42.5,
      "inicio_video_segundos": 0,
      "fim_video_segundos": 42.5,
      "id_fonte_video": "m1a2b3c4",
      "audio": "original",
      "voz_tts": "",
      "texto_tts": "",
      "sem_narracao": false
    }
  ]
}
```

Regras do MVP:

- `audio` é `original` ou `silencio`. `tts` só é válido depois do TTS; a UI não oferece essa opção.
- `voz_tts` e `texto_tts` existem vazios para não quebrar o schema quando o TTS chegar.
- Em 1:1: `(fim_timeline - inicio_timeline) == (fim_video - inicio_video)` (tolerância 50 ms). Recortar origem ou partir cue atualiza os três lados (janela, slot, WAV).
- `sem_narracao: true` equivale a `audio: "silencio"` no MVP (persistir os dois alinhados).
- WAV em `audio/cue_{id-da-cue}.wav` (id estável; reordenar não renomeia).
- Cues na timeline **sem gaps e sem sobreposição**. Empacotar após reordenar/partir/excluir.
- **Adicionar cue** (sem upload): só habilitado se já existir fonte. Usa a fonte da cue selecionada (ou a primeira). Janela provisória de 3 s a partir de 0, limitada à duração da fonte; o usuário recorta na Origem.
- VTT de `exportacoes/legendas.vtt` é **derivado** das cues (tempos da timeline + `texto`). Não é o arquivo que o editor edita.

### Manifesto de fontes

`fontes/manifesto.json`: lista `{ id, nome_arquivo, nome_original, criado_em, tamanho_bytes, duracao_segundos }`.  
`id` no formato `m` + hex (como a biblioteca do Transcribrothers). Não existe «vídeo de entrada» especial: toda tela vem da biblioteca.

## Telas

### Home (`http://localhost:3070`)

- Lista projetos (título, data, duração se já houver export).
- **Novo**: pede título, cria pasta + `projeto.json` (cues vazias), abre o editor.
- Abrir / apagar (apagar pede confirmação e remove a pasta).

### Editor (rota `/projetos/{id}`)

Página cheia, arranjo do modal narrado do Transcribrothers:

| Região | Conteúdo |
|--------|----------|
| Esquerda | Player + faixa de cues + overlay de legenda (toggle) |
| Direita | Cartões (texto, tempos, fonte). Arrastar, adicionar, partir, excluir |
| Rodapé | Salvar projeto, Gerar vídeo, Baixar (MP4 / VTT), versões |
| Diálogo | **Origem**: recorte no vídeo-fonte; no MVP o recorte move janela, slot e WAV juntos |

Fora desta tela no MVP: controles TTS, vinheta/separador, faixas extras, transições, «caber em Xs».

Texto inicial da cue importada = nome original do arquivo (editável).

## Jornada

1. Home → Novo projeto.
2. Importar um ou mais vídeos → cada um vira cue do clipe inteiro + WAV extraído da trilha original (ou `silencio` se não houver áudio).
3. Editar legendas, recortar na Origem, partir, reordenar, importar mais fontes.
4. **Salvar** grava `projeto.json` e VTT derivado. **Gerar vídeo** salva se estiver sujo e só então monta o MP4.
5. Snapshot em `versoes/vNNNN`; cópia atual em `exportacoes/`.
6. Reabrir o projeto depois: lê `projeto.json` + arquivos; não depende do Transcribrothers.

## Componentes e APIs

### Frontend (novo)

- Home de projetos.
- Página do editor.
- Player + faixa (adaptados da cópia do Transcribrothers; `jobId` vira `projetoId`).
- Lista/cartão sortable de cues.
- Modal Origem.
- Rodapé de ações + seletor de versões.

### Backend

| Método | Rota | Função |
|--------|------|--------|
| GET | `/api/projetos` | Lista ao varrer pastas |
| POST | `/api/projetos` | Cria `{ titulo }` |
| GET | `/api/projetos/{id}` | Lê `projeto.json` + URLs de mídia |
| PATCH | `/api/projetos/{id}` | Salva corpo do projeto (cues, título, encode) |
| DELETE | `/api/projetos/{id}` | Remove a pasta |
| POST | `/api/projetos/{id}/fontes` | Upload → `fontes/` + cue nova (clipe inteiro) |
| GET | `/api/projetos/{id}/fontes/{id_fonte}` | Serve o arquivo |
| POST | `/api/projetos/{id}/gerar-video` | Salva se sujo no servidor a partir do body; monta MP4; cria versão |
| GET | `/api/projetos/{id}/exportacoes/video` | MP4 atual |
| GET | `/api/projetos/{id}/exportacoes/legendas` | VTT atual |
| GET | `/api/projetos/{id}/versoes` | Lista |
| POST | `/api/projetos/{id}/versoes/{vid}/tornar-atual` | Restaura snapshot |

Gerar é tarefa asyncio no mesmo processo (como o Transcribrothers). Cancelamento por flag no projeto. Falha não substitui `exportacoes/` boas.

### O que copiar do Transcribrothers (e adaptar)

Copiar **arquivos para este repo** e renomear (`transcribrothers` → `davincerebrothers`; `job` → `projeto`). Não criar pacote compartilhado no MVP.

- Montagem ffmpeg: corte de janela + WAV + retarget + concat + cache de segmentos.
- Utilitários de cue: reordenar empacotando, clamp da janela, calcular janela após trocar fonte.
- Player e faixa da timeline.
- Biblioteca de fontes (manifesto + ids `m…`).
- Snapshots `vNNNN` + `meta.json` + thumbnail.

### O que não copiar

Pipelines de tutorial/STT, LiteLLM, Markdown, `steps_json`, GitLab, anotação de PNG, catálogo de agentes, modal «voltar ao documento», «Gerar nova narração».

## Fluxo de dados

```text
Importar vídeo
  → copia para fontes/ + item no manifesto
  → cue (janela = 0…duração)
  → extrai WAV da janela para audio/cue_{id-da-cue}.wav
    (sem trilha de áudio → audio: silencio, sem WAV)

Editar no browser
  → estado em memória (projeto sujo)

Salvar
  → projeto.json + exportacoes/legendas.vtt (derivado)

Gerar
  → persiste o body se sujo
  → reextrai WAV se a janela mudou
  → ffmpeg (janela + WAV) → segmentos em cache/ → concat
  → exportacoes/video.mp4
  → copia snapshot para versoes/vNNNN (projeto.json, mp4, vtt, audio/)
```

Partir cue: duas cues, mesma `id_fonte_video`, janelas adjacentes; dois WAVs.  
Excluir cue: empacota a timeline; remove o WAV órfão no próximo salvar.  
Trocar fonte: utilitário de janela; reextrai WAV.

No MVP o retarget do ffmpeg quase sempre é identidade (durações iguais). O motor continua aceitando slot ≠ janela para o TTS futuro.

## Erros

- ffmpeg/ffprobe ausentes: importar/gerar devolvem erro explícito; a home avisa.
- Import inválido (extensão, corrompido, acima do teto): 400 + toast; não deixa arquivo órfão (apaga o parcial).
- Teto de upload: **2 GiB** por arquivo. Extensões: `mp4`, `webm`, `mkv`, `mov`.
- Gerar com zero cues, fonte faltando ou WAV inconsistente com a janela: valida e aborta antes de escrever o MP4 final.
- Generate em andamento: UI trava ações destrutivas; **Cancelar** marca flag; não publica exportação incompleta.
- Sair do editor com estado sujo: diálogo de confirmação.
- Restaurar versão: se a cópia falhar, o atual permanece.

Toasts para sucesso e erro. Sem fila multi-usuário.

## Testes

Rodar o teste após criá-lo e após mudar arquivo coberto.

**Backend (pytest):**

- Criar projeto gera pasta + `projeto.json`.
- Importar um MP4 de fixture → 1 cue + item em `fontes/` + WAV (ou `silencio`).
- Salvar persistiu cues e VTT derivado.
- Partir cue: duas janelas adjacentes, soma = duração original, timeline sem gap.
- Gerar MP4 1:1 produz arquivo em `exportacoes/` e `versoes/v0001`.
- Cancelar generate não substitui exportação anterior.
- Import sem áudio → `audio: "silencio"`.

**Frontend (Vitest):**

- Reordenar empacota a timeline.
- Partir e clamp da janela.
- Detectar projeto sujo vs salvo.

Sem testes de TTS/LiteLLM no MVP.

## Encode

Padrão: **1920×1080 @ 30 fps** (o mesmo espírito do Transcribrothers). Gravado em `projeto.json.encode`. UI de preferência global fica para depois; o MVP usa esse padrão em todo generate.

## Fora de escopo (explícito)

- Editar ou acoplar o repositório Transcribrothers.
- TTS, vozes, prévia de fala, LiteLLM.
- Arrastar duração da cue na timeline independentemente da janela («caber em Xs»).
- Várias faixas de vídeo/áudio, transições, vinhetas.
- Fatiar automático por silêncio ou cena.
- Conta de usuário, multi-tenant, deploy SaaS.
- SQLite como fonte da verdade da edição.

## Riscos

| Risco | Mitigação |
|-------|-----------|
| Copiar código traz `job_id` / `steps_json` | Adaptar na hora da cópia; API e disco só falam `projeto` |
| MP4 1:1 ainda assim lento | Reusar cache de segmentos; generate assíncrono com progresso |
| Fixture de vídeo nos testes | MP4 curto gerado por ffmpeg no setup do teste |
| Porta 3070/5070 ocupada | Documentar no README; falhar com mensagem, não cair em 3000/5000/5173 |

## Verificação manual do MVP

1. Subir API na 5070 e UI na 3070 (Transcribrothers pode estar fechado).
2. Novo projeto → importar dois vídeos → duas cues na faixa.
3. Editar texto → overlay e VTT refletem o texto.
4. Origem: recortar → duração da cue na timeline encolhe; play da cue mostra o recorte.
5. Partir e reordenar → timeline contínua, sem gap.
6. Salvar, fechar, reabrir → estado igual.
7. Gerar vídeo → baixa MP4 cuja ordem/durações batem com as cues; existe `v0001`.
8. Apagar `cache/` e gerar de novo → funciona, só mais lento.
