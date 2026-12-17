@echo off
setlocal
cd /d "%~dp0"

set "NODE_EXE=%~dp0runtime\node\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

if not exist "dist\index.html" (
  echo [ERROR] dist\index.html not found. Please run: pnpm install ^&^& pnpm build
  pause
  exit /b 1
)

if "%PORT%"=="" set "PORT=3000"
set "NODE_ENV=production"

echo.
echo Starting JINGZHU website ...
echo Open http://127.0.0.1:%PORT% after the service is ready.
echo.
"%NODE_EXE%" --env-file-if-exists=.env "%~dp0server\index.js" --prod

if errorlevel 1 (
  echo.
  echo Server exited with an error. Please check the log above.
  pause
)
endlocal
