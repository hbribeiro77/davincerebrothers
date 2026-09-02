#!/usr/bin/env bash
set -euo pipefail

raiz="$(cd "$(dirname "$0")" && pwd)"
cd "$raiz"

echo
echo " Davincerebrothers — um processo (UI build + API) na porta 5070"
echo " Pasta: $raiz"
echo

if ! command -v python3 >/dev/null 2>&1 && ! command -v python >/dev/null 2>&1; then
  echo "[erro] Python 3.10+ não encontrado no PATH." >&2
  exit 1
fi
if command -v python3 >/dev/null 2>&1; then
  py=python3
else
  py=python
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[erro] Node.js 18+ não encontrado no PATH." >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "[erro] npm não encontrado no PATH." >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "[aviso] ffmpeg não está no PATH. A home abre, mas importar/gerar vídeo vai falhar."
fi
if ! command -v ffprobe >/dev/null 2>&1; then
  echo "[aviso] ffprobe não está no PATH. A home abre, mas importar/gerar vídeo vai falhar."
fi

echo "[1/3] Dependências da API..."
(
  cd "$raiz/backend"
  "$py" -m pip install -e ".[dev]"
)

echo "[2/3] Build da UI..."
(
  cd "$raiz/frontend"
  if [ ! -d node_modules ]; then
    npm install
  fi
  if [ "${DAVINCEREBROTHERS_SKIP_UI_BUILD:-}" = "1" ]; then
    if [ ! -f dist/index.html ]; then
      echo "[erro] frontend/dist ausente. Rode sem DAVINCEREBROTHERS_SKIP_UI_BUILD." >&2
      exit 1
    fi
    echo "       Pulando build (DAVINCEREBROTHERS_SKIP_UI_BUILD=1)."
  else
    npm run build
  fi
)

bind="${DAVINCEREBROTHERS_BIND_HOST:-0.0.0.0}"
porta="${DAVINCEREBROTHERS_PORTA:-5070}"

echo "[3/3] uvicorn em http://${bind}:${porta}"
if [ -z "${DAVINCEREBROTHERS_SENHA_ACESSO:-}" ]; then
  echo "[aviso] DAVINCEREBROTHERS_SENHA_ACESSO vazia — o app fica aberto na rede."
fi

cd "$raiz/backend"
exec "$py" -m uvicorn davincerebrothers_backend.main:app --host "$bind" --port "$porta"
