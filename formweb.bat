@echo off
setlocal
cd /d "%~dp0"
if /i "%~1 %~2"=="run mcp" shift
set "FORMWEB_COMMAND=%~1"
if "%FORMWEB_COMMAND%"=="" set "FORMWEB_COMMAND=boot"
if /i "%FORMWEB_COMMAND%"=="install" goto install
if /i "%FORMWEB_COMMAND%"=="install-core" goto core
if /i "%FORMWEB_COMMAND%"=="install-backend" goto backend_install
if /i "%FORMWEB_COMMAND%"=="install-frontend" goto frontend_install
if /i "%FORMWEB_COMMAND%"=="build" goto build
if /i "%FORMWEB_COMMAND%"=="boot" goto boot
if /i "%FORMWEB_COMMAND%"=="dev" goto boot
if /i "%FORMWEB_COMMAND%"=="backend" goto backend
if /i "%FORMWEB_COMMAND%"=="frontend" goto frontend
if /i "%FORMWEB_COMMAND%"=="serve" goto serve
if /i "%FORMWEB_COMMAND%"=="mcp" goto mcp
if /i "%FORMWEB_COMMAND%"=="agents" goto agents
if /i "%FORMWEB_COMMAND%"=="comparisons" goto comparisons
if /i "%FORMWEB_COMMAND%"=="run" goto run
if /i "%FORMWEB_COMMAND%"=="library" goto library
if /i "%FORMWEB_COMMAND%"=="render" goto render
if /i "%FORMWEB_COMMAND%"=="desktop" goto desktop
if /i "%FORMWEB_COMMAND%"=="doctor" goto doctor
if /i "%FORMWEB_COMMAND%"=="test" goto test
if /i "%FORMWEB_COMMAND%"=="help" goto help
if /i "%FORMWEB_COMMAND%"=="--help" goto help
echo [formweb] unknown command: %FORMWEB_COMMAND%
exit /b 2
:install
call setup\install.bat
exit /b %errorlevel%
:core
call setup\install_core.bat
exit /b %errorlevel%
:backend_install
call setup\install_backend.bat
exit /b %errorlevel%
:frontend_install
call setup\install_frontend.bat
exit /b %errorlevel%
:build
call setup\build.bat
exit /b %errorlevel%
:boot
call setup\boot.bat
exit /b %errorlevel%
:backend
call setup\boot_backend.bat
exit /b %errorlevel%
:frontend
call setup\boot_frontend.bat
exit /b %errorlevel%
:serve
call setup\serve.bat
exit /b %errorlevel%
:mcp
backend\venv\Scripts\python.exe setup\mcp_stdio.py %2
exit /b %errorlevel%
:agents
backend\venv\Scripts\python.exe setup\agents.py %2 %3 %4 %5
exit /b %errorlevel%
:comparisons
backend\venv\Scripts\python.exe setup\comparisons.py %2 %3 %4 %5
exit /b %errorlevel%
:run
backend\venv\Scripts\python.exe setup\run.py %2 %3 %4 %5 %6 %7 %8 %9
exit /b %errorlevel%
:library
backend\venv\Scripts\python.exe setup\library_tool.py %2 %3 %4 %5 %6 %7 %8 %9
exit /b %errorlevel%
:render
if not exist native\crates\formweb-render\target\release\formweb-render.exe cargo build --release --manifest-path native\crates\formweb-render\Cargo.toml
native\crates\formweb-render\target\release\formweb-render.exe %2 %3 %4 %5 %6 %7 %8 %9
exit /b %errorlevel%
:desktop
if not exist frontend\dist\index.html (echo [formweb] run formweb.bat build first & exit /b 1)
set FORMWEB_ROOT=%CD%
cargo run --manifest-path src-tauri\Cargo.toml
exit /b %errorlevel%
:doctor
call setup\doctor.bat
exit /b %errorlevel%
:test
call setup\test.bat %2 %3 %4 %5 %6 %7 %8 %9
exit /b %errorlevel%
:help
echo formweb: install, install-core, install-backend, install-frontend, boot, backend, frontend, build, serve, run mcp, mcp, agents sync, agents install, comparisons status, comparisons build, comparisons embed, run, library check/build/list/insert/preset/starter, render, desktop, doctor, test [unit^|engine^|native]
exit /b 0
