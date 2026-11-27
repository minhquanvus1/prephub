@echo off
REM GoIELTS: stops the Docker services. Close the backend and frontend windows yourself (or press Ctrl+C in them).
cd /d "%~dp0"
docker compose stop
echo Stopped database, cache and file storage. Your data is kept for next time.
timeout /t 5 >nul
