# Davincerebrothers

Editor de vídeo por cues — app web local (FastAPI + Vite/React).

## Requisitos

- Python 3.10+
- Node.js 18+
- `ffmpeg` e `ffprobe` no PATH

## Subir localmente

### API (porta 5070)

```powershell
Set-Location backend
python -m pip install -e ".[dev]"
uvicorn davincerebrothers_backend.main:app --host 127.0.0.1 --port 5070 --reload
```

### UI (porta 3070)

Em outro terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

A UI fica em `http://localhost:3070` e faz proxy de `/api` para `http://127.0.0.1:5070`.

## Dados locais

Por padrão os projetos ficam em `dados_locais_davincerebrothers/` na raiz do repositório. Para outro caminho, defina `DAVINCEREBROTHERS_DATA_DIR`.

## Testes

```powershell
Set-Location backend
python -m pytest -v
```

```powershell
Set-Location frontend
npm test
```
