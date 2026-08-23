@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  Davincerebrothers — subir UI 3070 + API 5070
echo  Pasta: %CD%
echo.

where python >nul 2>&1
if errorlevel 1 (
  echo [erro] Python nao encontrado no PATH. Instale Python 3.10+ e tente de novo.
  goto :fim_erro
)

where node >nul 2>&1
if errorlevel 1 (
  echo [erro] Node.js nao encontrado no PATH. Instale Node 18+ e tente de novo.
  goto :fim_erro
)

where ffmpeg >nul 2>&1
if errorlevel 1 (
  echo [aviso] ffmpeg nao esta no PATH. A home abre, mas importar/gerar video vai falhar.
  echo.
)
where ffprobe >nul 2>&1
if errorlevel 1 (
  echo [aviso] ffprobe nao esta no PATH. A home abre, mas importar/gerar video vai falhar.
  echo.
)

echo [1/4] Conferindo dependencias da API...
pushd "%~dp0backend"
python -c "import davincerebrothers_backend, fastapi, uvicorn" >nul 2>&1
if errorlevel 1 (
  echo        Instalando backend ^(pip install -e ".[dev]"^)...
  python -m pip install -e ".[dev]"
  if errorlevel 1 (
    popd
    echo [erro] Falha ao instalar o backend.
    goto :fim_erro
  )
) else (
  echo        Backend ja instalado.
)
popd

echo [2/4] Conferindo dependencias da UI...
pushd "%~dp0frontend"
if not exist "node_modules\" (
  echo        Instalando frontend ^(npm install^)...
  call npm install
  if errorlevel 1 (
    popd
    echo [erro] Falha ao instalar o frontend.
    goto :fim_erro
  )
) else (
  echo        Frontend ja instalado.
)
popd

echo [3/4] Subindo processos...

netstat -ano | findstr ":5070" | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
  echo        API em http://127.0.0.1:5070  ^(janela nova^)
  start "Davincerebrothers API 5070" /D "%~dp0backend" cmd /k "python -m uvicorn davincerebrothers_backend.main:app --host 127.0.0.1 --port 5070 --reload"
) else (
  echo        Porta 5070 ja esta em uso — nao abri outra API.
)

netstat -ano | findstr ":3070" | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
  echo        UI em  http://localhost:3070  ^(janela nova^)
  start "Davincerebrothers UI 3070" /D "%~dp0frontend" cmd /k "npm run dev"
) else (
  echo        Porta 3070 ja esta em uso — nao abri outra UI.
)

echo [4/4] Esperando a UI responder e abrindo o navegador...
set "_tentativa=0"
:esperar_ui
set /a _tentativa+=1
if %_tentativa% GTR 40 goto :abrir_mesmo_assim
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 'http://127.0.0.1:3070/'; if ($r.StatusCode -ge 200) { exit 0 } } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  timeout /t 1 /nobreak >nul
  goto :esperar_ui
)

:abrir_mesmo_assim
start "" "http://localhost:3070"
echo.
echo  Pronto. Feche as janelas "API 5070" e "UI 3070" para parar.
echo  Se a porta estiver ocupada, o Vite recusa cair para outra ^(strictPort^).
echo.
exit /b 0

:fim_erro
echo.
pause
exit /b 1
