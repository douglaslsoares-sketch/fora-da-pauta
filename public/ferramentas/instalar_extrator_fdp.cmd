@echo off
setlocal
title Fora da Pauta - Instalador do extrator
set "DIR=%LOCALAPPDATA%\ForaDaPauta\Extrator"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
echo Feche qualquer janela antiga do extrator antes de continuar.
pause
where py >nul 2>&1
if errorlevel 1 (
 echo Python nao encontrado. Instale o Python para Windows e tente novamente.
 goto :falha
)
if not exist "%DIR%" mkdir "%DIR%"
if errorlevel 1 goto :falha
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; Invoke-WebRequest -UseBasicParsing -Uri 'https://www.foradapauta.org/ferramentas/extrator_local_fdp.py' -OutFile (Join-Path $env:DIR 'extrator_local_fdp.py')"
if errorlevel 1 goto :falha
if not exist "%DIR%\venv\Scripts\python.exe" py -m venv "%DIR%\venv"
if errorlevel 1 goto :falha
"%DIR%\venv\Scripts\python.exe" -m pip install --upgrade youtube-transcript-api
if errorlevel 1 goto :falha
if not exist "%STARTUP%" mkdir "%STARTUP%"
if errorlevel 1 goto :falha
> "%STARTUP%\ForaDaPauta-Extrator.cmd" echo @echo off
>> "%STARTUP%\ForaDaPauta-Extrator.cmd" echo start "Fora da Pauta - Extrator" /min "%DIR%\venv\Scripts\python.exe" "%DIR%\extrator_local_fdp.py"
if errorlevel 1 goto :falha
echo Instalacao concluida. O extrator iniciara ao entrar no Windows.
echo Copie o codigo da janela do extrator na primeira conexao.
start "Fora da Pauta - Extrator" "%DIR%\venv\Scripts\python.exe" "%DIR%\extrator_local_fdp.py"
pause
exit /b 0
:falha
echo Instalacao nao concluida. Confira a mensagem acima.
pause
exit /b 1
