@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  Davincerebrothers — um processo (UI build + API) na porta 5070
echo  Pasta: %CD%
echo.

if "%DAVINCEREBROTHERS_BIND_HOST%"=="" set "DAVINCEREBROTHERS_BIND_HOST=127.0.0.1"
if "%DAVINCEREBROTHERS_PORTA%"=="" set "DAVINCEREBROTHERS_PORTA=5070"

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

where npm >nul 2>&1
if errorlevel 1 (
  echo [erro] npm nao encontrado no PATH.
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

echo [1/3] Conferindo dependencias da API...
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

echo [2/3] Build da UI...
pushd "%~dp0frontend"
if not exist "node_modules\" (
  echo        Instalando frontend ^(npm install^)...
  call npm install
  if errorlevel 1 (
    popd
    echo [erro] Falha ao instalar o frontend.
    goto :fim_erro
  )
)
if /I "%DAVINCEREBROTHERS_SKIP_UI_BUILD%"=="1" (
  if not exist "dist\index.html" (
    echo [erro] frontend/dist ausente. Rode sem DAVINCEREBROTHERS_SKIP_UI_BUILD.
    popd
    goto :fim_erro
  )
  echo        Pulando build ^(DAVINCEREBROTHERS_SKIP_UI_BUILD=1^).
  goto :depois_build_ui
)
echo        npm run build...
call npm run build
if errorlevel 1 (
  popd
  echo [erro] Falha no build da UI.
  goto :fim_erro
)

:depois_build_ui
popd

netstat -ano | findstr ":%DAVINCEREBROTHERS_PORTA%" | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo [erro] Porta %DAVINCEREBROTHERS_PORTA% ja esta em uso.
  goto :fim_erro
)

echo [3/3] uvicorn em http://%DAVINCEREBROTHERS_BIND_HOST%:%DAVINCEREBROTHERS_PORTA%
if "%DAVINCEREBROTHERS_SENHA_ACESSO%"=="" (
  echo        Sem DAVINCEREBROTHERS_SENHA_ACESSO — app aberto, sem tela de senha.
)
echo        Feche esta janela para parar.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul & start http://127.0.0.1:%DAVINCEREBROTHERS_PORTA%/"

pushd "%~dp0backend"
python -m uvicorn davincerebrothers_backend.main:app --host "%DAVINCEREBROTHERS_BIND_HOST%" --port "%DAVINCEREBROTHERS_PORTA%"
set "_codigo=%ERRORLEVEL%"
popd
exit /b %_codigo%

:fim_erro
echo.
pause
exit /b 1
