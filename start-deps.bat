@echo off
REM GoIELTS: starts PostgreSQL (port 5433) and Redis (6379) in Docker. (MinIO for listening audio: run "docker compose up -d minio" when you need it.)
cd /d "%~dp0"
if not exist logs mkdir logs
echo Waiting for Docker Desktop to be ready...
set /a tries=0
:waitdocker
docker info >nul 2>&1
if %errorlevel%==0 goto dockerok
set /a tries+=1
if %tries% gtr 60 (
  echo Docker Desktop is not running. Open Docker Desktop, wait until it says "Engine running", then run this again.
  echo DOCKER_NOT_READY > logs\deps.log
  pause
  exit /b 1
)
timeout /t 5 >nul
goto waitdocker
:dockerok
echo Starting database and cache...
docker compose up -d postgres redis > logs\deps.log 2>&1
type logs\deps.log
docker compose ps >> logs\deps.log 2>&1
echo DEPS_DONE >> logs\deps.log
echo Done.
