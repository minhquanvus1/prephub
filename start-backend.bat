@echo off
title GoIELTS backend (http://localhost:8080)
REM GoIELTS: runs the Spring Boot API on http://localhost:8080 (first run downloads Gradle, JDK 21 and libraries: 5-10 minutes)
cd /d "%~dp0backend"
if not exist ..\logs mkdir ..\logs
set DB_URL=jdbc:postgresql://localhost:5433/prephub
set REDIS_HOST=localhost
set MEDIA_BASE_URL=http://localhost:9000/prephub-media
REM Spring also writes its own log file, so errors are kept even if this window is closed
set LOGGING_FILE_NAME=..\logs\app.log
REM Optional: real AI feedback and chat. Remove "REM" below and paste your Anthropic API key.
REM set ANTHROPIC_API_KEY=sk-ant-...
REM Payments: save your bank app's QR code image as frontend\public\payment-qr.png (no other setup needed).
REM Stop an older copy of the backend if one is still holding port 8080, so double-clicking this file always restarts it
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8080 " ^| findstr LISTENING') do taskkill /PID %%p /F >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command "& .\gradlew.bat bootRun --console=plain 2>&1 | Tee-Object -FilePath ..\logs\backend.log"
echo.
echo Backend stopped. Scroll up (or open logs\backend.log) to see why.
pause
