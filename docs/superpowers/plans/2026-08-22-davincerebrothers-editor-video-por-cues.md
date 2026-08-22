# Davincerebrothers editor de vídeo por cues — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web local independente que cria projetos em pasta no disco, importa vídeos como cues, edita legendas/recorte 1:1 e gera MP4+VTT com o motor de remux do Transcribrothers copiado para este repo.

**Architecture:** FastAPI na porta 5070 persiste `projetos/{uuid}/projeto.json` (fonte da verdade) e monta MP4 com ffmpeg (janela + WAV). Vite/React na 3070 faz proxy de `/api`. O Transcribrothers não roda e não é importado; arquivos úteis são copiados e renomeados uma vez.

**Tech Stack:** Python 3.12, FastAPI, pytest, ffmpeg/ffprobe. Frontend: Vite 5, React 18, TypeScript, react-router-dom, @dnd-kit, Vitest. Sem LiteLLM, sem SQLite.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-22-davincerebrothers-editor-video-por-cues-design.md`
- UI e commits em pt-BR / mensagens de commit em inglês curto no estilo do repo
- Portas fixas: UI **3070**, API **5070**. Vite proxy `/api` → `http://127.0.0.1:5070`. Nunca cair para 3000, 5000, 5173, 5183 ou 8000
- `DAVINCEREBROTHERS_DATA_DIR` padrão: `{repo}/dados_locais_davincerebrothers` (gitignored)
- `projeto.json` é a fonte da verdade; VTT é export derivado
- MVP sem TTS: `audio` só `original` ou `silencio`; campos `voz_tts`/`texto_tts` vazios
- UI 1:1: duração da timeline = duração da janela (tolerância 50 ms)
- Não editar `d:\claude\defensoria\transcribrothers`
- Nomes de arquivo longos e descritivos; sufixo `_davincerebrothers`
- Rodar o teste da tarefa depois de criá-lo e depois de implementar
- Windows PowerShell; comandos abaixo assumem `D:\claude\defensoria\davincerebrothers`

---

## File structure

```text
.gitignore
README.md
backend/pyproject.toml
backend/davincerebrothers_backend/
  __init__.py
  main.py
  modulo_configuracao_diretorio_dados_davincerebrothers.py
  modulo_modelo_projeto_json_davincerebrothers.py
  modulo_persistencia_projeto_pasta_disco_davincerebrothers.py
  modulo_persistencia_fontes_midia_projeto_davincerebrothers.py
  modulo_extrair_wav_janela_fonte_cue_davincerebrothers.py
  modulo_gerar_vtt_derivado_cues_projeto_davincerebrothers.py
  modulo_partir_e_empacotar_cues_timeline_projeto_davincerebrothers.py
  modulo_resolver_executavel_ffmpeg_ffprobe_davincerebrothers.py
  modulo_obter_duracao_midia_segundos_via_ffprobe_davincerebrothers.py
  modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers.py
  modulo_preferencias_encode_video_davincerebrothers.py
  modulo_ffmpeg_montar_video_por_segmentos_retarget_audio_davincerebrothers.py
  modulo_estado_geracao_video_projeto_davincerebrothers.py
  modulo_pipeline_gerar_video_projeto_davincerebrothers.py
  modulo_persistencia_versoes_video_projeto_davincerebrothers.py
backend/tests/
  conftest.py
  helper_criar_mp4_fixture_ffmpeg_davincerebrothers.py
  test_api_saude_davincerebrothers.py
  test_persistencia_criar_listar_apagar_projeto_davincerebrothers.py
  test_importar_fonte_video_criar_cue_e_wav_davincerebrothers.py
  test_salvar_projeto_e_vtt_derivado_davincerebrothers.py
  test_partir_e_empacotar_cues_timeline_davincerebrothers.py
  test_pipeline_gerar_video_e_versoes_davincerebrothers.py
frontend/
  package.json
  tsconfig.json
  vite.config.ts
  index.html
  src/main.tsx
  src/App.tsx
  src/tipos_projeto_editor_video_davincerebrothers.ts
  src/modulo_api_projetos_editor_video_davincerebrothers.ts
  src/modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts
  src/modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.test.ts
  src/modulo_util_projeto_sujo_editor_video_davincerebrothers.ts
  src/modulo_util_projeto_sujo_editor_video_davincerebrothers.test.ts
  src/modulo_util_serializar_cues_para_webvtt_davincerebrothers.ts
  src/componente_pagina_home_lista_projetos_davincerebrothers.tsx
  src/componente_pagina_editor_projeto_video_cues_davincerebrothers.tsx
  src/componente_player_video_controles_e_faixa_cues_davincerebrothers.tsx
  src/componente_lista_cartoes_cues_sortable_davincerebrothers.tsx
  src/componente_modal_origem_recorte_janela_fonte_davincerebrothers.tsx
```

Copiar (só na tarefa que pede) a partir de `d:\claude\defensoria\transcribrothers`, depois renomear símbolos `transcribrothers`→`davincerebrothers` e `job`→`projeto`. Não commitar o original sem adaptação.

---

### Task 1: Scaffold API + UI nas portas 3070/5070

**Files:**
- Create: `.gitignore`, `README.md`
- Create: `backend/pyproject.toml`, `backend/davincerebrothers_backend/__init__.py`, `backend/davincerebrothers_backend/main.py`, `backend/davincerebrothers_backend/modulo_configuracao_diretorio_dados_davincerebrothers.py`
- Create: `backend/tests/conftest.py`, `backend/tests/test_api_saude_davincerebrothers.py`
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts`, `frontend/index.html`, `frontend/src/main.tsx`, `frontend/src/App.tsx`

**Interfaces:**
- Consumes: nothing
- Produces: `app` FastAPI; `GET /api/saude` → `{"ok": true, "ffmpeg": bool}`; `obter_diretorio_dados_davincerebrothers() -> Path`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_api_saude_davincerebrothers.py`:

```python
from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app


def test_api_saude_retorna_ok() -> None:
    cliente = TestClient(app)
    r = cliente.get("/api/saude")
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["ok"] is True
    assert "ffmpeg" in corpo
```

- [ ] **Step 2: Run test to verify it fails**

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\backend
python -m pip install -e ".[dev]"
python -m pytest tests\test_api_saude_davincerebrothers.py -v
```

Expected: FAIL (package/app missing) until `pyproject.toml` + `main.py` exist. If you write `pyproject.toml` first so pip install works, the fail must be `ModuleNotFoundError: davincerebrothers_backend` or 404 on `/api/saude`.

`backend/pyproject.toml`:

```toml
[build-system]
requires = ["setuptools>=69", "wheel"]
build-backend = "setuptools.build_meta"

[project]
name = "davincerebrothers-backend"
version = "0.1.0"
requires-python = ">=3.10"
dependencies = [
  "fastapi>=0.115.0",
  "uvicorn[standard]>=0.32.0",
  "python-multipart>=0.0.12",
  "pydantic-settings>=2.6.0",
]

[project.optional-dependencies]
dev = ["pytest>=8.3.0", "pytest-asyncio>=0.24.0", "httpx>=0.27.0"]

[tool.setuptools.packages.find]
where = ["."]
include = ["davincerebrothers_backend*"]
exclude = ["tests*"]

[tool.pytest.ini_options]
asyncio_mode = "auto"
testpaths = ["tests"]
```

- [ ] **Step 3: Write minimal implementation**

`.gitignore`:

```gitignore
dados_locais_davincerebrothers/
backend/.venv/
backend/**/__pycache__/
backend/*.egg-info/
frontend/node_modules/
frontend/dist/
.env
```

`backend/davincerebrothers_backend/modulo_configuracao_diretorio_dados_davincerebrothers.py`:

```python
from __future__ import annotations

import os
import shutil
from pathlib import Path

def obter_diretorio_raiz_repositorio_davincerebrothers() -> Path:
    return Path(__file__).resolve().parents[2]


def obter_diretorio_dados_davincerebrothers() -> Path:
    bruto = (os.environ.get("DAVINCEREBROTHERS_DATA_DIR") or "").strip()
    if bruto:
        return Path(bruto)
    return obter_diretorio_raiz_repositorio_davincerebrothers() / "dados_locais_davincerebrothers"


def ffmpeg_esta_disponivel_davincerebrothers() -> bool:
    return shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None
```

`backend/davincerebrothers_backend/main.py`:

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    ffmpeg_esta_disponivel_davincerebrothers,
)

app = FastAPI(title="Davincerebrothers")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3070", "http://127.0.0.1:3070"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/saude")
def api_saude_davincerebrothers() -> dict:
    return {"ok": True, "ffmpeg": ffmpeg_esta_disponivel_davincerebrothers()}
```

`backend/tests/conftest.py`:

```python
import pytest


@pytest.fixture
def data_dir_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv("DAVINCEREBROTHERS_DATA_DIR", str(tmp_path))
    return tmp_path
```

`frontend/vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3070,
    strictPort: true,
    proxy: { "/api": { target: "http://127.0.0.1:5070", changeOrigin: true } },
  },
});
```

`frontend/package.json` scripts: `"dev": "vite"`, `"test": "vitest run"`. Dependencies: `react`, `react-dom`, `react-router-dom`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`. Dev: `@vitejs/plugin-react`, `typescript`, `vite`, `vitest`, `@types/react`, `@types/react-dom`.

`frontend/src/App.tsx` por enquanto: `<p>Davincerebrothers</p>` e rotas `/` e `/projetos/:id` (página do editor vazia).

`README.md`: como subir (`uvicorn davincerebrothers_backend.main:app --host 127.0.0.1 --port 5070 --reload` a partir de `backend/`; `npm run dev` em `frontend/`); portas 3070/5070; exige ffmpeg no PATH.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\backend
python -m pytest tests\test_api_saude_davincerebrothers.py -v
```

Expected: PASS

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\frontend
npm install
```

- [ ] **Step 5: Commit**

```powershell
git add .gitignore README.md backend frontend
git commit -m "Scaffold local web app on ports 3070 and 5070."
```

---

### Task 2: Criar, listar, obter e apagar projeto no disco

**Files:**
- Create: `backend/davincerebrothers_backend/modulo_modelo_projeto_json_davincerebrothers.py`
- Create: `backend/davincerebrothers_backend/modulo_persistencia_projeto_pasta_disco_davincerebrothers.py`
- Create: `backend/tests/test_persistencia_criar_listar_apagar_projeto_davincerebrothers.py`
- Modify: `backend/davincerebrothers_backend/main.py`

**Interfaces:**
- Consumes: `obter_diretorio_dados_davincerebrothers()`
- Produces:
  - `CueProjetoDavincerebrothers` dataclass (campos do spec)
  - `EncodeProjetoDavincerebrothers(largura=1920, altura=1080, fps=30)`
  - `ProjetoDavincerebrothers`
  - `criar_projeto_vazio_davincerebrothers(*, data_dir: Path, titulo: str) -> ProjetoDavincerebrothers`
  - `ler_projeto_json_davincerebrothers(data_dir: Path, projeto_id: str) -> ProjetoDavincerebrothers`
  - `listar_projetos_davincerebrothers(data_dir: Path) -> list[ProjetoDavincerebrothers]`
  - `apagar_projeto_davincerebrothers(data_dir: Path, projeto_id: str) -> None`
  - `projeto_para_dict_davincerebrothers` / `projeto_de_dict_davincerebrothers`
  - `POST /api/projetos` body `{"titulo": str}`
  - `GET /api/projetos`, `GET /api/projetos/{id}`, `DELETE /api/projetos/{id}`

- [ ] **Step 1: Write the failing test**

```python
import json

from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_dados_davincerebrothers,
)


def test_criar_projeto_grava_pasta_e_projeto_json(data_dir_tmp) -> None:
    cliente = TestClient(app)
    r = cliente.post("/api/projetos", json={"titulo": "Tutorial do portal"})
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["titulo"] == "Tutorial do portal"
    assert corpo["versao_schema"] == 1
    assert corpo["cues"] == []
    assert corpo["encode"] == {"largura": 1920, "altura": 1080, "fps": 30}
    pasta = obter_diretorio_dados_davincerebrothers() / "projetos" / corpo["id"]
    assert (pasta / "projeto.json").is_file()
    gravado = json.loads((pasta / "projeto.json").read_text(encoding="utf-8"))
    assert gravado["id"] == corpo["id"]


def test_listar_obter_e_apagar_projeto(data_dir_tmp) -> None:
    cliente = TestClient(app)
    criado = cliente.post("/api/projetos", json={"titulo": "A"}).json()
    lista = cliente.get("/api/projetos").json()
    assert any(p["id"] == criado["id"] for p in lista["projetos"])
    um = cliente.get(f"/api/projetos/{criado['id']}")
    assert um.status_code == 200
    assert um.json()["titulo"] == "A"
    apagado = cliente.delete(f"/api/projetos/{criado['id']}")
    assert apagado.status_code == 200
    assert cliente.get(f"/api/projetos/{criado['id']}").status_code == 404
```

- [ ] **Step 2: Run test to verify it fails**

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\backend
python -m pytest tests\test_persistencia_criar_listar_apagar_projeto_davincerebrothers.py -v
```

Expected: FAIL (404 ou import ausente)

- [ ] **Step 3: Write minimal implementation**

`CueProjetoDavincerebrothers` campos exatamente: `id: str`, `texto: str`, `inicio_timeline_segundos: float`, `fim_timeline_segundos: float`, `inicio_video_segundos: float`, `fim_video_segundos: float`, `id_fonte_video: str`, `audio: str` (`original` | `tts` | `silencio`), `voz_tts: str = ""`, `texto_tts: str = ""`, `sem_narracao: bool = False`.

`criar_projeto_vazio_davincerebrothers`: `uuid4()`, timestamps UTC ISO, `cues=[]`, cria `projetos/{id}/`, `fontes/`, `audio/`, `cache/`, `versoes/`, `exportacoes/` e grava `projeto.json`.

`titulo` vazio → `HTTP 400` `{"detail": "Título obrigatório."}`. Id inválido / pasta sem json → `404`.

`GET /api/projetos` → `{"projetos": [...]}` ordenado por `atualizado_em` desc.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
python -m pytest tests\test_persistencia_criar_listar_apagar_projeto_davincerebrothers.py tests\test_api_saude_davincerebrothers.py -v
```

Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add backend
git commit -m "Persist video projects as folders with projeto.json."
```

---

### Task 3: Importar fonte, criar cue do clipe e extrair WAV

**Files:**
- Create: `backend/davincerebrothers_backend/modulo_persistencia_fontes_midia_projeto_davincerebrothers.py`
- Create: `backend/davincerebrothers_backend/modulo_resolver_executavel_ffmpeg_ffprobe_davincerebrothers.py` (copiar de `transcribrothers_backend/modulo_resolver_executavel_ffmpeg_ffprobe_transcribrothers.py`; resolver só via `shutil.which` + env `FFMPEG_PATH` / `FFPROBE_PATH`, sem pydantic do outro projeto)
- Create: `backend/davincerebrothers_backend/modulo_obter_duracao_midia_segundos_via_ffprobe_davincerebrothers.py` (copiar `modulo_obter_duracao_midia_segundos_via_ffprobe.py`)
- Create: `backend/davincerebrothers_backend/modulo_ffmpeg_executar_e_extrair_audio_davincerebrothers.py` (copiar de `modulo_ffmpeg_extrair_audio_e_capturar_frames_por_timestamps.py` só `executar_ffmpeg_com_argumentos`, `extrair_audio_wav_de_video_para_caminho`, `extrair_trecho_wav_de_arquivo_wav_por_inicio_e_duracao_segundos_para_caminho`; jogar fora captura de frames)
- Create: `backend/davincerebrothers_backend/modulo_extrair_wav_janela_fonte_cue_davincerebrothers.py`
- Create: `backend/tests/helper_criar_mp4_fixture_ffmpeg_davincerebrothers.py`
- Create: `backend/tests/test_importar_fonte_video_criar_cue_e_wav_davincerebrothers.py`
- Modify: `backend/davincerebrothers_backend/main.py`

**Interfaces:**
- Consumes: `ler_projeto_json_davincerebrothers`, `gravar` implícito ao atualizar projeto
- Produces:
  - `ItemFonteMidiaDavincerebrothers(id, nome_arquivo, nome_original, criado_em, tamanho_bytes, duracao_segundos)`
  - `alocar_destino_nova_fonte_davincerebrothers(*, pasta_fontes: Path, nome_original: str, extensao_com_ponto: str) -> tuple[ItemFonteMidiaDavincerebrothers, Path]` — id `m` + 12 hex
  - `caminho_wav_da_cue_davincerebrothers(pasta_projeto: Path, cue_id: str) -> Path` = `audio/cue_{cue_id}.wav`
  - `extrair_wav_da_janela_fonte_davincerebrothers(*, caminho_video: Path, inicio: float, fim: float, caminho_wav: Path) -> None`
  - `POST /api/projetos/{id}/fontes` multipart campo `arquivo`
  - `GET /api/projetos/{id}/fontes/{id_fonte}` FileResponse
  - Extensões: `mp4`, `webm`, `mkv`, `mov`. Teto **2 GiB**. Sem ffmpeg → 400 `"ffmpeg/ffprobe não encontrados no PATH."`

- [ ] **Step 1: Write helper + failing tests**

`helper_criar_mp4_fixture_ffmpeg_davincerebrothers.py`:

```python
import shutil
import subprocess
from pathlib import Path


def criar_mp4_colorido_com_audio_seno_davincerebrothers(destino: Path, *, duracao=2.0) -> Path:
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg ausente")
    destino.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-f", "lavfi", "-i", f"testsrc=duration={duracao}:size=320x240:rate=10",
            "-f", "lavfi", "-i", f"sine=frequency=440:duration={duracao}",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest",
            str(destino),
        ],
        check=True,
        capture_output=True,
    )
    return destino


def criar_mp4_sem_audio_davincerebrothers(destino: Path, *, duracao=1.0) -> Path:
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-f", "lavfi", "-i", f"testsrc=duration={duracao}:size=320x240:rate=10",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an",
            str(destino),
        ],
        check=True,
        capture_output=True,
    )
    return destino
```

Testes (pular com `pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg")`):

1. `POST /api/projetos` + `POST .../fontes` com o MP4 com áudio → 1 cue, `audio=="original"`, `sem_narracao is False`, `texto` = nome original, janela `0…duracao`, timeline 1:1, arquivo em `fontes/m….mp4`, WAV em `audio/cue_{id}.wav`, item no `fontes/manifesto.json`.
2. Import do MP4 mudo → `audio=="silencio"`, `sem_narracao is True`, sem WAV.
3. Extensão `.txt` → 400, pasta `fontes/` sem arquivo órfão.
4. `GET .../fontes/{id}` → 200 e `Content-Type` de vídeo.

- [ ] **Step 2: Run test to verify it fails**

```powershell
python -m pytest tests\test_importar_fonte_video_criar_cue_e_wav_davincerebrothers.py -v
```

Expected: FAIL (rota ausente)

- [ ] **Step 3: Write minimal implementation**

Fluxo do POST fontes:

1. Validar extensão e tamanho (`<= 2 * 1024**3`).
2. Se não há ffmpeg/ffprobe: 400 com a mensagem do spec.
3. `alocar_destino` → gravar upload no Path; se falhar depois, `unlink` o parcial.
4. `duracao = obter_duracao_video_segundos_via_ffprobe(caminho)`.
5. Confirmar item no `fontes/manifesto.json` (`versao: 1`, `itens: []`).
6. Nova cue UUID; tempos 0…duracao; `id_fonte_video = item.id`.
7. Tentar extrair WAV da janela inteira. Se ffmpeg falhar por não haver áudio (stderr contém `does not contain any stream` / `-an` / `Output file does not contain any stream`): marcar silencio e não deixar WAV. Qualquer outro erro: apagar a fonte nova, 400.
8. Append cue, gravar `projeto.json`, devolver o projeto atualizado + `fontes`.

`GET /api/projetos/{id}` passa a incluir `fontes: list[dict]` e `ffmpeg_disponivel: bool`.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
python -m pytest tests\test_importar_fonte_video_criar_cue_e_wav_davincerebrothers.py tests\test_persistencia_criar_listar_apagar_projeto_davincerebrothers.py -v
```

Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add backend
git commit -m "Import source videos as full-clip cues with extracted audio."
```

---

### Task 4: Salvar projeto, VTT derivado, partir e empacotar cues

**Files:**
- Create: `backend/davincerebrothers_backend/modulo_gerar_vtt_derivado_cues_projeto_davincerebrothers.py`
- Create: `backend/davincerebrothers_backend/modulo_partir_e_empacotar_cues_timeline_projeto_davincerebrothers.py`
- Create: `backend/tests/test_salvar_projeto_e_vtt_derivado_davincerebrothers.py`
- Create: `backend/tests/test_partir_e_empacotar_cues_timeline_davincerebrothers.py`
- Modify: `main.py` (`PATCH /api/projetos/{id}`)

**Interfaces:**
- Consumes: `ProjetoDavincerebrothers`, `CueProjetoDavincerebrothers`
- Produces:
  - `empacotar_cues_timeline_sem_gaps_davincerebrothers(cues: list[CueProjetoDavincerebrothers]) -> list[CueProjetoDavincerebrothers]`
  - `partir_cue_projeto_no_meio_davincerebrothers(cues, indice: int) -> list[CueProjetoDavincerebrothers]`
  - `gerar_conteudo_webvtt_das_cues_davincerebrothers(cues) -> str`
  - `gravar_vtt_derivado_exportacao_davincerebrothers(pasta_projeto: Path, cues) -> Path` → `exportacoes/legendas.vtt`
  - `PATCH /api/projetos/{id}` body = dict do projeto (titulo, encode, cues). Recalcula timeline empacotada, alinha `sem_narracao`↔`audio`, apaga WAV órfão, grava json + VTT
  - `GET /api/projetos/{id}/exportacoes/legendas`

- [ ] **Step 1: Write the failing tests**

Empacotar: duas cues com timelines 10–15 e 0–4 → após empacotar, primeira 0–5, segunda 5–9 (preserva durações, ordem da lista).

Partir: uma cue janela 0–10, timeline 0–10 → duas cues mesma `id_fonte_video`, janelas 0–5 e 5–10, timelines 0–5 e 5–10, ids diferentes, soma das janelas = 10, sem gap.

PATCH: criar + importar (ou montar cue na mão no json de teste sem ffmpeg usando só persistência) + PATCH mudando `texto` → `exportacoes/legendas.vtt` contém `WEBVTT` e o texto novo.

PATCH com `audio: "silencio"` força `sem_narracao True`.

- [ ] **Step 2: Run test to verify it fails**

```powershell
python -m pytest tests\test_partir_e_empacotar_cues_timeline_davincerebrothers.py tests\test_salvar_projeto_e_vtt_derivado_davincerebrothers.py -v
```

Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

`empacotar`: `t = 0`; para cada cue `dur = fim_video - inicio_video`; set `inicio_timeline = t`, `fim_timeline = t + dur`; `t += dur`.

`partir`: ponto médio da janela; cue A fica com fim no meio; cue B é cópia com novo `uuid4()`, janela do meio até o fim; depois empacotar.

VTT: `WEBVTT` + cues com texto não vazio; timestamp `HH:MM:SS.mmm` (copiar a lógica de `formatarSegundosComoTimestampWebVttCompletoUiTranscribrothers`).

No PATCH, se `audio == "silencio"`: `sem_narracao = True` e apagar WAV da cue se existir. Se `audio == "original"`: `sem_narracao = False`. Recusar `audio == "tts"` no MVP com 400 `"TTS ainda não está no MVP."`.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
python -m pytest tests\test_partir_e_empacotar_cues_timeline_davincerebrothers.py tests\test_salvar_projeto_e_vtt_derivado_davincerebrothers.py -v
```

Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add backend
git commit -m "Save project state and derive packed cues plus VTT."
```

---

### Task 5: Utilitários de cue e “projeto sujo” no frontend (Vitest)

**Files:**
- Create: `frontend/src/tipos_projeto_editor_video_davincerebrothers.ts`
- Create: `frontend/src/modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts`
- Create: `frontend/src/modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.test.ts`
- Create: `frontend/src/modulo_util_projeto_sujo_editor_video_davincerebrothers.ts`
- Create: `frontend/src/modulo_util_projeto_sujo_editor_video_davincerebrothers.test.ts`
- Create: `frontend/src/modulo_util_serializar_cues_para_webvtt_davincerebrothers.ts`
- Modify: `frontend/vite.config.ts` (adicionar `test: { environment: "node" }` se preciso) e `package.json` script `test`

**Interfaces:**
- Consumes: shape de `CueProjetoDavincerebrothers` (camelCase na UI)
- Produces:
  - `type CueProjetoUiDavincerebrothers` com `id`, `texto`, `inicioTimelineSegundos`, `fimTimelineSegundos`, `inicioVideoSegundos`, `fimVideoSegundos`, `idFonteVideo`, `audio`, `vozTts`, `textoTts`, `semNarracao`
  - `empacotarCuesTimelineSemGapsDavincerebrothers(cues) -> cues`
  - `partirCueProjetoNoMeioDavincerebrothers(cues, indice) -> cues` (novo id via `crypto.randomUUID()`)
  - `reordenarCuesEmpacotandoTimelineDavincerebrothers(cues, de, para) -> cues`
  - `adicionarCueProvisoriaDavincerebrothers(cues, idFonte, duracaoFonteSegundos, indiceSelecionado) -> cues` — 3 s a partir de 0, clamp na duração, depois empacota
  - `clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers(inicio, fim, duracaoFonte)` — mesma regra do Transcribrothers (`FOLGA_MIN = 0.05`)
  - `projetoEstaSujoDavincerebrothers(atual: ProjetoUi, salvo: ProjetoUi) -> boolean` compara titulo + cues (JSON estável)
  - `serializarCuesParaConteudoWebVttDavincerebrothers(cues) -> string`

- [ ] **Step 1: Write the failing tests**

Casos:

- Empacotar duas cues de 4 s e 2 s → timelines 0–4 e 4–6.
- Reordenar `[A,B,C]` de 0 para 2 → ordem C,A,B empacotada sem gap.
- Partir cue 0–10 → duas janelas 0–5 e 5–10.
- Clamp janela 8–12 em fonte de 6 s → `alterou: true`, `0…min(4,6)`.
- `projetoEstaSujo`: mesmo objeto → false; mudar `texto` → true.
- VTT contém `WEBVTT` e o texto da cue.

- [ ] **Step 2: Run test to verify it fails**

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\frontend
npx vitest run src/modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.test.ts src/modulo_util_projeto_sujo_editor_video_davincerebrothers.test.ts
```

Expected: FAIL (módulos ausentes)

- [ ] **Step 3: Write minimal implementation**

Portar a lógica de `clampJanelaVideoCueDentroDaDuracaoFonteUiTranscribrothers` e o empacotar/reordenar do plano acima (lista única de cues, sem array paralelo de janelas — a janela mora na própria cue).

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
npx vitest run
```

Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add frontend
git commit -m "Add cue timeline helpers and dirty-state checks."
```

---

### Task 6: Cliente HTTP + home de projetos

**Files:**
- Create: `frontend/src/modulo_api_projetos_editor_video_davincerebrothers.ts`
- Create: `frontend/src/componente_pagina_home_lista_projetos_davincerebrothers.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/main.tsx` (`BrowserRouter`)

**Interfaces:**
- Consumes: rotas da Task 2
- Produces:
  - `listarProjetosApiDavincerebrothers(): Promise<ProjetoUi[]>`
  - `criarProjetoApiDavincerebrothers(titulo: string): Promise<ProjetoUi>`
  - `obterProjetoApiDavincerebrothers(id: string): Promise<ProjetoDetalheUi>`
  - `apagarProjetoApiDavincerebrothers(id: string): Promise<void>`
  - `ProjetoDetalheUi` = projeto + `fontes` + `ffmpegDisponivel`

- [ ] **Step 1: Write a failing contract test (fetch mock)**

Em `frontend/src/modulo_api_projetos_editor_video_davincerebrothers.test.ts`: mock `global.fetch` para `GET /api/projetos` retornando `{"projetos":[{"id":"x","titulo":"A",...}]}` e afirmar que `listarProjetosApiDavincerebrothers()` devolve um item com `titulo === "A"`. Sem o módulo, o teste falha.

- [ ] **Step 2: Run test to verify it fails**

```powershell
npx vitest run src/modulo_api_projetos_editor_video_davincerebrothers.test.ts
```

Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

Cliente: `fetch` relativo (`/api/projetos`). Home: título “Davincerebrothers”, campo + botão **Novo** (POST e `navigate(/projetos/{id})`), lista com Abrir (`Link`) e Apagar (`confirm` nativo nesta tarefa; o editor usará diálogo próprio depois), aviso se `GET /api/saude` tiver `ffmpeg: false`.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
npx vitest run
```

Expected: PASS. Verificação manual: API 5070 + UI 3070 → criar projeto abre `/projetos/{id}`.

- [ ] **Step 5: Commit**

```powershell
git add frontend
git commit -m "Add project home and HTTP client."
```

---

### Task 7: Página do editor — importar, editar, salvar, partir, reordenar

**Files:**
- Create: `frontend/src/componente_pagina_editor_projeto_video_cues_davincerebrothers.tsx`
- Create: `frontend/src/componente_lista_cartoes_cues_sortable_davincerebrothers.tsx`
- Modify: `frontend/src/modulo_api_projetos_editor_video_davincerebrothers.ts` (`salvarProjetoApi`, `importarFonteApi`)
- Modify: `App.tsx` rota

**Interfaces:**
- Consumes: utils da Task 5, APIs das Tasks 2–4
- Produces: editor usável sem player caprichado ( `<video>` nativo nesta tarefa)
  - `salvarProjetoApiDavincerebrothers(id, projeto) -> ProjetoDetalheUi`
  - `importarFonteApiDavincerebrothers(id, file: File) -> ProjetoDetalheUi`
  - Estado: `projeto`, `salvo`, `sujo = projetoEstaSujoDavincerebrothers(projeto, salvo)`
  - `beforeunload` + botão Voltar: se sujo, `confirm("Sair sem salvar?")`

- [ ] **Step 1: Write failing test for API wrappers**

Teste: `salvarProjetoApiDavincerebrothers` manda `PATCH /api/projetos/{id}` com JSON camel→snake (`inicioTimelineSegundos` → `inicio_timeline_segundos`). Mock fetch e assert no `Request`. Sem o mapper, falha.

Funções de mapeamento no mesmo módulo:

- `cueUiParaApiDavincerebrothers(cue: CueProjetoUiDavincerebrothers)`
- `cueApiParaUiDavincerebrothers(raw: Record<string, unknown>)`

- [ ] **Step 2: Run test to verify it fails**

```powershell
npx vitest run src/modulo_api_projetos_editor_video_davincerebrothers.test.ts
```

Expected: FAIL no PATCH

- [ ] **Step 3: Write minimal implementation**

Layout: coluna esquerda `<video src={url da primeira fonte ou exportacao}>` + overlay do texto da cue ativa (tempo do vídeo mapeado 1:1 na timeline). Coluna direita: input file **Importar vídeos** (vários), **Adicionar cue** (disabled sem fontes), **Partir**, lista sortable (@dnd-kit) com textarea da legenda e botão excluir. Rodapé: **Salvar projeto** (badge se sujo), **Gerar vídeo** disabled (`title="Em breve"`), **Baixar** disabled.

Adicionar cue chama `adicionarCueProvisoriaDavincerebrothers`. Partir chama `partirCueProjetoNoMeioDavincerebrothers`. Excluir remove e empacota. Drag end chama `reordenarCuesEmpacotandoTimelineDavincerebrothers`.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
npx vitest run
```

Expected: PASS. Manual: importar 2 fixtures → 2 cues; editar texto; salvar; F5 → texto permanece.

- [ ] **Step 5: Commit**

```powershell
git add frontend
git commit -m "Add editor page for cues, import, and save."
```

---

### Task 8: Player com faixa de cues e overlay

**Files:**
- Create: `frontend/src/componente_player_video_controles_e_faixa_cues_davincerebrothers.tsx` + CSS correspondente
- Modify: página do editor para usar o player
- Fonte para copiar: `d:\claude\defensoria\transcribrothers\frontend\src\componente_player_video_job_controles_customizados_e_modal_ampliar_tela_maior_transcribrothers.tsx` e o CSS irmão

**Interfaces:**
- Consumes: `CueProjetoUiDavincerebrothers[]`
- Produces: player com play/pause, barra, volume, velocidade; `faixaCuesTimeline`; `timelineVirtualUi: { tempoAtualSegundos, duracaoSegundos, aoAlterarTempoPelaBarra }`; `overlaySobreVideo`; **sem** botão tela maior e **sem** capturar frame
  - Props: `urlVideoSrc`, `videoRef`, `cues`, `indiceCueAtiva`, `aoClicarCue`, `legendasLigadas`

- [ ] **Step 1: Write a failing unit test for duration mapping**

Create `frontend/src/modulo_util_duracao_timeline_cues_davincerebrothers.ts` + test: soma `(fimTimeline - inicioTimeline)` de duas cues 0–4 e 4–6 → `6`. O player usa essa duração na barra virtual (não a duração do arquivo-fonte).

- [ ] **Step 2: Run test to verify it fails**

```powershell
npx vitest run src/modulo_util_duracao_timeline_cues_davincerebrothers.test.ts
```

Expected: FAIL

- [ ] **Step 3: Write helper + adapt player**

Copiar o player, remover `jobId` obrigatório, `tela maior`, capturar frame. Seek da barra: tempo da **timeline** (soma das cues). Clique no segmento seleciona a cue. Overlay = `texto` da cue cujo intervalo contém `tempoAtual`. Toggle **Legendas no vídeo**.

No MVP 1:1, se ainda não há MP4 exportado, o `src` do `<video>` é a fonte da cue ativa (`/api/projetos/{id}/fontes/{id_fonte}`) e o currentTime do elemento é `inicioVideo + (tempoTimeline - inicioTimeline)`.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
npx vitest run
```

Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add frontend
git commit -m "Add custom player with cue strip and caption overlay."
```

---

### Task 9: Modal Origem — recorte 1:1

**Files:**
- Create: `frontend/src/componente_modal_origem_recorte_janela_fonte_davincerebrothers.tsx` + CSS
- Fonte: `componente_modal_trecho_cue_no_video_original_entrada_job_transcribrothers.tsx` (só recorte; sem play da narração TTS)
- Modify: editor (botão **Origem** no cartão)

**Interfaces:**
- Consumes: `clampJanelaVideoCueDentroDaDuracaoFonteDavincerebrothers`
- Produces: `onAplicar(inicioVideo, fimVideo)` → editor atualiza janela **e** duração da timeline daquela cue (1:1), depois `empacotarCuesTimelineSemGapsDavincerebrothers`. Não chama generate.

- [ ] **Step 1: Write failing test**

`aplicarRecorteOrigemUmParaUmDavincerebrothers(cues, indice, novoInicio, novoFim)` em `modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.ts`: cue 0–10 vira janela 2–6 e, após empacotar, timeline da cue tem duração 4; vizinhas reempacotam.

- [ ] **Step 2: Run test to verify it fails**

```powershell
npx vitest run src/modulo_util_empacotar_partir_e_clamp_cues_timeline_davincerebrothers.test.ts
```

Expected: FAIL no novo caso

- [ ] **Step 3: Write function + modal**

Player da fonte, marca início/fim (botões ou arraste simples: “marcar início / marcar fim” no tempo atual, como o Transcribrothers). Aplicar só fecha o modal e suja o projeto. WAV só é refeito no **Salvar** ou **Gerar** (backend já reextrai se a janela mudou — Task 10). Nesta tarefa o PATCH da Task 4 deve, se a janela mudou e `audio==original`, reextrair WAV (fazer isso no PATCH agora): comparar janela salva vs nova; se diferir, `extrair_wav_da_janela_fonte_davincerebrothers`.

Acrescente teste de backend: PATCH encolhendo janela de fixture → WAV novo existe e duração ≈ nova janela (ffprobe ou `wave` module).

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\frontend; npx vitest run
Set-Location D:\claude\defensoria\davincerebrothers\backend; python -m pytest tests\test_salvar_projeto_e_vtt_derivado_davincerebrothers.py -v
```

Expected: PASS

- [ ] **Step 5: Commit**

```powershell
git add frontend backend
git commit -m "Add 1:1 source-window trim that updates timeline and WAV."
```

---

### Task 10: Gerar MP4, versões, cancelar, downloads

**Files:**
- Create: `backend/davincerebrothers_backend/modulo_preferencias_encode_video_davincerebrothers.py` (copiar `modulo_preferencias_encode_video_narrado_transcribrothers.py`, default 1920×1080@30)
- Create: `backend/davincerebrothers_backend/modulo_ffmpeg_montar_video_por_segmentos_retarget_audio_davincerebrothers.py` (copiar `modulo_ffmpeg_montar_video_narrado_por_segmentos_retarget_audio_transcribrothers.py`; default de saída `video.mp4`; pasta cache `cache/segmentos_retarget`)
- Create: `backend/davincerebrothers_backend/modulo_estado_geracao_video_projeto_davincerebrothers.py`
- Create: `backend/davincerebrothers_backend/modulo_persistencia_versoes_video_projeto_davincerebrothers.py` (adaptar `modulo_persistencia_versoes_video_narrado_job_transcribrothers.py`: snapshot = `projeto.json` + `exportacoes/video.mp4` + `legendas.vtt` + pasta `audio/` + `meta.json` + `thumbnail.jpg`)
- Create: `backend/davincerebrothers_backend/modulo_pipeline_gerar_video_projeto_davincerebrothers.py`
- Create: `backend/tests/test_pipeline_gerar_video_e_versoes_davincerebrothers.py`
- Modify: `main.py` rotas generate / export / versões / cancelar
- Modify: editor — habilitar **Gerar vídeo**, **Baixar**, seletor de versões, **Cancelar**

**Interfaces:**
- Consumes: cues + fontes + WAVs; montador copiado
- Produces:
  - `estado_geracao.json` no pasta do projeto: `{ "status": "ocioso"|"gerando"|"falhou", "erro": null, "cancelar": false }`
  - `ler_estado_geracao_davincerebrothers` / `gravar_estado_geracao_davincerebrothers` / `pedir_cancelamento_geracao_davincerebrothers`
  - `gerar_video_projeto_davincerebrothers(*, data_dir, projeto_id, projeto: ProjetoDavincerebrothers) -> None` (async)
  - `POST /api/projetos/{id}/gerar-video` body = projeto (salva igual PATCH, depois `asyncio.create_task`)
  - `POST /api/projetos/{id}/gerar-video/cancelar`
  - `GET /api/projetos/{id}/exportacoes/video`
  - `GET /api/projetos/{id}/versoes` → `{ "atual_id": "v0001", "versoes": [...] }`
  - `POST /api/projetos/{id}/versoes/{vid}/tornar-atual` — se a cópia falhar, não mexe no atual
  - Segmento: `SegmentoVideoRetargetDavincerebrothers(caminho_wav, inicio_video, fim_video, caminho_video_fonte)`
  - Zero cues / fonte faltando / WAV inconsistente (original sem arquivo) → 400 **antes** de escrever MP4 final (escrever em `exportacoes/video.mp4.tmp` e só então replace)
  - Falha: não substitui `exportacoes/video.mp4` existente

- [ ] **Step 1: Write the failing tests**

```python
def test_gerar_mp4_um_para_um_cria_exportacao_e_v0001(data_dir_tmp):
    # criar projeto, importar fixture 2s, POST gerar-video, poll GET até status ocioso
    # assert exportacoes/video.mp4 size > 100
    # assert versoes/v0001/meta.json e video.mp4
    # assert GET exportacoes/video 200

def test_cancelar_nao_substitui_exportacao_anterior(data_dir_tmp):
    # gerar uma vez (export existe)
    # marcar estado_geracao cancelar=true no meio: chamar cancelar imediatamente após segundo POST
    # ou: gravar video.mp4 sentinela, simular falha do pipeline se cancelar=True no início
    # assert mtime/size do video.mp4 sentinela inalterado se o generate abortou

def test_gerar_sem_cues_retorna_400(data_dir_tmp):
    ...
```

Para cancelar de forma determinística no teste: `gerar_video_projeto_davincerebrothers` consulta `estado_geracao.cancelar` **antes** do replace final; o teste grava `{"status":"gerando","cancelar":true}` e chama a função direto (não só HTTP).

- [ ] **Step 2: Run test to verify it fails**

```powershell
python -m pytest tests\test_pipeline_gerar_video_e_versoes_davincerebrothers.py -v
```

Expected: FAIL

- [ ] **Step 3: Write pipeline**

1. PATCH-equivalente (empacota, VTT, reextrai WAVs).
2. Validar cues, fontes, WAVs.
3. Montar lista de `SegmentoVideoRetargetDavincerebrothers` (cue silencio: gerar WAV de silêncio PCM do tamanho da janela — copiar `gravar_wav_silencio_pcm16_mono_segundos` de `modulo_util_montar_segmentos_retarget_respeitando_timeline_vtt_cues_editadas_transcribrothers.py`).
4. Chamar montador com `diretorio_trabalho = pasta/cache`, saída tmp, encode do `projeto.encode`.
5. Se `cancelar`: apagar tmp, status ocioso, return.
6. Replace `exportacoes/video.mp4`; snapshot `vNNNN`; status ocioso.

GET projeto inclui `geracao` e `versao_atual_id`.

UI: Gerar chama POST e faz poll em `GET projeto` a cada 1 s; botões destrutivos disabled enquanto `gerando`; Cancelar → POST cancelar. Baixar abre as URLs de export. Select de versões → tornar-atual e recarrega.

- [ ] **Step 4: Run the tests and make sure they pass**

```powershell
Set-Location D:\claude\defensoria\davincerebrothers\backend
python -m pytest -v
Set-Location D:\claude\defensoria\davincerebrothers\frontend
npx vitest run
```

Expected: PASS em ambos

- [ ] **Step 5: Commit**

```powershell
git add backend frontend README.md docs/superpowers/specs/2026-08-22-davincerebrothers-editor-video-por-cues-design.md
```

Atualizar spec `Status: aprovado` (implementação em andamento só se terminar o checklist manual). README: cancelar, versões, cache apagável.

```powershell
git commit -m "Generate MP4 exports with version snapshots and cancel."
```

---

## Verificação manual (depois da Task 10)

Seguir a seção «Verificação manual do MVP» da spec. Transcribrothers pode estar fechado. Portas 3070 e 5070.

---

## Self-review (autor do plano)

1. **Spec coverage:** CRUD pasta, import+WAV/silencio, salvar+VTT, partir/empacotar, home, editor, overlay/VTT, origem 1:1, generate+versões+cancelar, ffmpeg ausente, teto 2 GiB, ports, sem TTS, cópia sem runtime do Transcribrothers — cada item tem tarefa. Fora: faixas, transições, vinheta, LiteLLM.
2. **Placeholders:** nenhum TBD. Cópias grandes apontam o arquivo-fonte e a assinatura pública nova.
3. **Tipos:** `CueProjetoDavincerebrothers` / `CueProjetoUiDavincerebrothers` e os nomes de função acima são os canônicos em todas as tarefas.
