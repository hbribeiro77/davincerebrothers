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

## Um processo (VPS)

Na VPS o Vite não sobe. A API serve o build de `frontend/dist` na **mesma porta 5070**.

```bash
export DAVINCEREBROTHERS_SENHA_ACESSO='uma-senha-sua'
# opcional: DAVINCEREBROTHERS_DATA_DIR=/var/lib/davincerebrothers
# opcional: DAVINCEREBROTHERS_COOKIE_SECURE=1   # só atrás de HTTPS
# opcional: DAVINCEREBROTHERS_BIND_HOST=0.0.0.0
# opcional: DAVINCEREBROTHERS_PORTA=5070
# opcional: DAVINCEREBROTHERS_REBUILD_UI=1      # força npm run build
chmod +x subir_aplicacao_um_processo_ui_e_api_5070_davincerebrothers.sh
./subir_aplicacao_um_processo_ui_e_api_5070_davincerebrothers.sh
```

Abra `http://IP:5070`, informe a senha e use o editor. Sem `DAVINCEREBROTHERS_SENHA_ACESSO` o app fica aberto (igual ao PC).

### Docker (VPS)

Na pasta do clone, com Docker e Compose instalados:

```bash
cp exemplo_variaveis_ambiente_docker_davincerebrothers.env .env
# edite .env e coloque DAVINCEREBROTHERS_SENHA_ACESSO
docker compose up --build -d
```

Isso faz o **build da UI dentro da imagem**, instala o backend e o ffmpeg, e sobe um container na porta **5070**. Os projetos ficam no volume `davincerebrothers_dados`.

```bash
docker compose logs -f
docker compose down
```

Não commite a senha. Exemplo de unit systemd (não é instalado pelo script):

```
ExecStart=/usr/bin/bash /opt/davincerebrothers/subir_aplicacao_um_processo_ui_e_api_5070_davincerebrothers.sh
Environment=DAVINCEREBROTHERS_SENHA_ACESSO=troque
```

## Dados locais

Por padrão os projetos ficam em `dados_locais_davincerebrothers/` na raiz do repositório. Para outro caminho, defina `DAVINCEREBROTHERS_DATA_DIR`.

Cada projeto tem `exportacoes/` (MP4 + VTT atuais), `versoes/vNNNN/` (snapshots após **Gerar vídeo**) e `cache/segmentos_retarget/` (reencode por cue). A pasta `cache/` pode ser apagada a qualquer momento: o próximo generate recria os segmentos, só fica mais lento.

**Gerar vídeo** salva o projeto, monta o MP4 em `exportacoes/video.mp4.tmp` e só então substitui o export atual (falha ou **Cancelar** não clobbera um MP4 bom). **Cancelar** marca flag no `estado_geracao.json`. O seletor de versões restaura um snapshot (`tornar-atual`); se a cópia falhar, o atual permanece.

## Testes

```powershell
Set-Location backend
python -m pytest -v
```

```powershell
Set-Location frontend
npm test
```
