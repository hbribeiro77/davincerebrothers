# Um processo UI+API e senha VPS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Servir a UI buildada e a API num único uvicorn na 5070, com senha opcional por env para VPS.

**Architecture:** FastAPI ganha middleware de cookie HMAC, rotas `/api/sessao` e fallback SPA de `frontend/dist`. Sem a env `DAVINCEREBROTHERS_SENHA_ACESSO` o app local continua aberto. Script Linux sobe bind `0.0.0.0`.

**Tech Stack:** FastAPI, Starlette TestClient, pytest, React Router, Vite build, bash.

## Global Constraints

- Nomes de arquivo longos + sufixo `_davincerebrothers`
- Sem TTS / sem editar Transcribrothers
- CORS localhost:3070 permanece; sem `allow_origins=["*"]`
- Cookie `davincerebrothers_sessao`, HttpOnly, SameSite=Lax, Secure só se `DAVINCEREBROTHERS_COOKIE_SECURE=1`
- TDD no backend (pytest) e no mapeamento de `/api/saude` no frontend
- Dev Windows em dois processos (3070+5070) não some

---

### Task 1: Sessão, middleware e `/api/saude`

**Files:**
- Create: `backend/davincerebrothers_backend/modulo_sessao_senha_compartilhada_davincerebrothers.py`
- Create: `backend/tests/test_sessao_senha_e_spa_estatica_davincerebrothers.py`
- Modify: `backend/davincerebrothers_backend/main.py`
- Modify: `backend/davincerebrothers_backend/modulo_configuracao_diretorio_dados_davincerebrothers.py`
- Modify: `backend/tests/test_api_saude_davincerebrothers.py`

**Interfaces:**
- `senha_acesso_esta_exigida_davincerebrothers() -> bool`
- `senha_bate_com_configurada_davincerebrothers(senha: str) -> bool`
- `emitir_valor_cookie_sessao_davincerebrothers() -> str`
- `valor_cookie_sessao_e_valido_davincerebrothers(valor: str | None) -> bool`
- `NOME_COOKIE_SESSAO_DAVINCEREBROTHERS = "davincerebrothers_sessao"`
- `obter_diretorio_frontend_dist_davincerebrothers() -> Path`

- [x] Testes de senha, sessão, bloqueio e SPA
- [x] Implementação mínima
- [x] pytest verde

### Task 2: UI Entrar / Sair e cliente HTTP

**Files:**
- Create: `frontend/src/componente_pagina_entrar_senha_acesso_davincerebrothers.tsx`
- Create: `frontend/src/componente_botao_sair_sessao_davincerebrothers.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/modulo_api_projetos_editor_video_davincerebrothers.ts`
- Modify: `frontend/src/modulo_api_projetos_editor_video_davincerebrothers.test.ts`
- Modify: home e editor headers + CSS

- [x] Teste `senhaExigida` no cliente de saúde
- [x] Página `/entrar`, Sair, rotas

### Task 3: Script VPS e README

**Files:**
- Create: `subir_aplicacao_um_processo_ui_e_api_5070_davincerebrothers.sh`
- Modify: `README.md`

- [x] Script build + uvicorn 0.0.0.0:5070
- [x] Documentar env e modo local
