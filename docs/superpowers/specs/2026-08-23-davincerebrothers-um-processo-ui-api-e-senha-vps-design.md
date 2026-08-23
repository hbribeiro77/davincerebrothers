# Design: um processo (UI + API) e senha para VPS

Data: 2026-08-23  
Status: aprovado em conversa; aguardando review deste arquivo

## Problema

O Davincerebrothers hoje sobe em **dois processos** pensados para o PC: Vite na **3070** e FastAPI em **127.0.0.1:5070**, com CORS só para localhost. Isso não serve para abrir o app no IP/domínio de uma VPS, e obriga a manter dois terminais.

Queremos: **um processo só** na VPS, acessível no navegador, com **senha compartilhada** por variável de ambiente. O fluxo local de dois processos (hot reload) permanece.

## Decisões confirmadas

| Tema | Escolha |
|------|---------|
| Empacotamento | FastAPI serve o build estático do Vite (`frontend/dist`) e o `/api` na **mesma origem** |
| Porta padrão do processo único | **5070** |
| Bind na VPS | `0.0.0.0` (via script/env, não hardcoded no app) |
| Dev no Windows | O `.bat` atual (3070 + 5070) **não some** |
| Autenticação | Uma senha em `DAVINCEREBROTHERS_SENHA_ACESSO`. Sem a variável (ou vazia): **sem login** (PC de hoje) |
| Modelo de usuário | Nenhum. Só a senha compartilhada |
| Cookie | HttpOnly, SameSite=Lax, path `/`. `Secure` só se `DAVINCEREBROTHERS_COOKIE_SECURE=1` (HTTP no IP da VPS precisa `Secure` desligado) |
| Dados | Sem mudança: `DAVINCEREBROTHERS_DATA_DIR` ou `dados_locais_davincerebrothers/` |
| Fora de escopo | HTTPS, nginx/Caddy, Docker, contas, OAuth, rate limit, multi-worker |

## Arquitetura

```text
Navegador  ──►  uvicorn :5070
                  ├── /api/*          FastAPI (já existe)
                  ├── /entrar         tela de senha (só se a env estiver setada)
                  └── /*              SPA em frontend/dist (index.html + assets)

Disco: {DAVINCEREBROTHERS_DATA_DIR}/projetos/{id}/   (igual ao MVP)
ffmpeg / ffprobe no PATH
```

Na VPS o Vite **não roda**. O proxy `/api` do `vite.config.ts` continua só para o modo dev.

### Como achar o `dist`

O backend resolve `frontend/dist` a partir da raiz do repositório (mesmo critério de `obter_diretorio_raiz_repositorio_davincerebrothers`). Se a pasta não existir, `/api` funciona e as rotas de página respondem **503** com texto pedindo `npm run build` no `frontend/`.

### SPA

`/`, `/projetos/{id}` e `/entrar` são rotas do React. Qualquer GET que não seja `/api` nem arquivo estático existente devolve `index.html` (fallback).

## Autenticação

### Variável

- `DAVINCEREBROTHERS_SENHA_ACESSO`: se ausente ou só espaços → middleware de senha **desligado**.
- Comparação com `hmac.compare_digest` (tempo constante).

### Rotas de sessão

- `POST /api/sessao` corpo `{ "senha": "..." }` → 204 + cookie `davincerebrothers_sessao` se a senha bater; 401 se não.
- `DELETE /api/sessao` → 204 e apaga o cookie.
- `GET /api/saude` permanece **público** (probe da VPS / script de subida).
- `POST /api/sessao` é público quando a senha está configurada (é o login).

O cookie é um valor assinado (HMAC) com chave derivada da própria senha. Validade: **7 dias**. Trocar a senha na env invalida cookies antigos (a chave muda).

### O que o middleware bloqueia (só se a senha estiver setada)

| Pedido | Sem cookie válido |
|--------|-------------------|
| `/api/saude`, `POST /api/sessao` | passa |
| demais `/api/*` | **401** |
| `/entrar` e assets estáticos (`/assets/*`, favicon) | passam (a tela de login precisa carregar) |
| demais páginas HTML (`/`, `/projetos/...`) | **redirect 302** para `/entrar` |

Com cookie válido, o app se comporta como hoje.

### UI de login

Página `/entrar`: campo senha + botão. Sucesso → `POST /api/sessao` → navega para `/`. Sem a env de senha, `/entrar` redireciona para `/` (não há o que autenticar).

Não há tela de “usuário”. Logout: chama `DELETE /api/sessao` e volta para `/entrar` (um controle discreto no header, só visível quando a senha está ativa — o `GET /api/saude` ou um campo em `/api/saude` tipo `"senha_exigida": true` informa a UI).

`GET /api/saude` passa a incluir `"senha_exigida": bool` para a UI saber se mostra Sair.

## Scripts e env

### Local (sem mudança obrigatória)

```text
UI 3070  +  API 127.0.0.1:5070     (bat atual)
```

Opcional: depois do build, `uvicorn` sozinho na 5070 também funciona no PC (útil para testar o modo VPS).

### VPS (Linux)

Script novo na raiz, nome longo + `_davincerebrothers`:

1. Confere `python`, `node`, `ffmpeg`, `ffprobe`.
2. `pip install -e .` no `backend/`.
3. `npm install` + `npm run build` no `frontend/` se `dist` estiver ausente ou se pedido.
4. Sobe `uvicorn davincerebrothers_backend.main:app --host 0.0.0.0 --port 5070` **sem** `--reload`.

Env documentadas no README e no script:

| Variável | Padrão | Uso |
|----------|--------|-----|
| `DAVINCEREBROTHERS_SENHA_ACESSO` | (vazio) | liga o login |
| `DAVINCEREBROTHERS_DATA_DIR` | `dados_locais_davincerebrothers/` na raiz | já existe |
| `DAVINCEREBROTHERS_COOKIE_SECURE` | desligado | ligar atrás de HTTPS |
| `DAVINCEREBROTHERS_BIND_HOST` | script VPS: `0.0.0.0` | argumento do uvicorn |
| `DAVINCEREBROTHERS_PORTA` | `5070` | argumento do uvicorn |

Não commitar senha. Exemplo: `export DAVINCEREBROTHERS_SENHA_ACESSO='...'` no shell da VPS ou num `.env` **fora do git** (já ignorado se cair em `dados_locais` / `.gitignore`).

## CORS e bind

Com a UI e a API na mesma origem, o navegador na VPS **não depende** do CORS do Vite.

O CORS atual (`localhost:3070`) permanece para o modo dev de dois processos. Não abrir `allow_origins=["*"]`.

O processo único **não** precisa de CORS extra: o browser fala com o mesmo host.

## Segurança (o que isto não é)

- Não é multi-tenant. Quem tiver a senha vê **todos** os projetos do disco.
- Sem HTTPS nativo: tráfego em HTTP no IP da VPS viaja em claro (incluindo a senha no POST). Quem quiser TLS põe um proxy depois (`COOKIE_SECURE=1`).
- Sem limite de tentativas de login.
- Upload continua até 2 GiB; a senha só impede o anônimo de chegar na API.

## Testes

Backend (pytest, `TestClient`):

- Sem env de senha: `GET /api/saude` e uma rota de projetos se comportam como hoje.
- Com senha: rota de projetos sem cookie → 401; `POST /api/sessao` senha errada → 401; senha certa → cookie; com cookie → 200.
- `GET /api/saude` inclui `senha_exigida` correto.

Frontend: testes atuais dos módulos de API **não mudam de contrato** (continuam falando `/api`). Página de login sem teste e2e neste recorte.

## Fora deste recorte

- Trocar portas 3070/5070 do modo dev.
- Nginx, certificado, systemd unit (pode documentar um exemplo mínimo de `ExecStart` no README, sem instalar nada).
- Docker.
- Qualquer feature de edição de vídeo.

## Sucesso

Na VPS: clonar o repo, instalar Python 3.10+ / Node 18+ / ffmpeg, definir a senha, rodar o script → abrir `http://IP:5070` → senha → home e editor iguais ao local.

No PC: o `.bat` de dois processos continua subindo a home em `http://localhost:3070` sem pedir senha.
