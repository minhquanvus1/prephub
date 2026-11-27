@echo off
REM GoIELTS: one click to run everything locally. Opens two windows (backend, frontend) and your browser.
cd /d "%~dp0"
call start-deps.bat
if errorlevel 1 exit /b 1
start "GoIELTS backend" cmd /k "%~dp0start-backend.bat"
start "GoIELTS frontend" cmd /k "%~dp0start-frontend.bat"
echo.
echo Backend and frontend are starting in their own windows.
echo The first start takes several minutes (downloads). When the backend window shows "Started PrepHubApplication",
echo open http://localhost:5173  (admin login: admin@goielts.local / admin12345)
timeout /t 10 >nul
