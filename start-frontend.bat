@echo off
title GoIELTS frontend (http://localhost:5173)
REM GoIELTS: runs the React app on http://localhost:5173 (it forwards /api to the backend on 8080)
cd /d "%~dp0frontend"
if not exist ..\logs mkdir ..\logs
if not exist node_modules (
  echo Installing frontend packages, first run only...
  call npm install > ..\logs\npm-install.log 2>&1
  type ..\logs\npm-install.log
)
REM Stop an older copy of the dev server if one is still holding port 5173
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":5173 " ^| findstr LISTENING') do taskkill /PID %%p /F >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command "npm run dev 2>&1 | Tee-Object -FilePath ..\logs\frontend.log"
echo.
echo Frontend stopped. Scroll up (or open logs\frontend.log) to see why.
pause
