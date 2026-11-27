@echo off
REM GoIELTS: checks what is installed. Writes the results to check-result.txt next to this file.
cd /d "%~dp0"
set OUT=%~dp0check-result.txt
echo ==== GoIELTS setup check %DATE% %TIME% ==== > "%OUT%"
echo --- java (on PATH) --- >> "%OUT%"
where java >> "%OUT%" 2>&1
java -version >> "%OUT%" 2>&1
echo JAVA_HOME=%JAVA_HOME% >> "%OUT%"
echo --- JDKs on disk --- >> "%OUT%"
dir /b "%USERPROFILE%\.jdks" >> "%OUT%" 2>&1
dir /b "C:\Program Files\Java" >> "%OUT%" 2>&1
dir /b "C:\Program Files\Eclipse Adoptium" >> "%OUT%" 2>&1
dir /b "C:\Program Files\Microsoft" >> "%OUT%" 2>&1
dir /b "C:\Program Files\Amazon Corretto" >> "%OUT%" 2>&1
echo --- node / npm / pnpm --- >> "%OUT%"
where node >> "%OUT%" 2>&1
node -v >> "%OUT%" 2>&1
call npm -v >> "%OUT%" 2>&1
call pnpm -v >> "%OUT%" 2>&1
echo --- docker --- >> "%OUT%"
where docker >> "%OUT%" 2>&1
docker version --format "client {{.Client.Version}} server {{.Server.Version}}" >> "%OUT%" 2>&1
docker compose version >> "%OUT%" 2>&1
dir /b "C:\Program Files\Docker" >> "%OUT%" 2>&1
echo --- local postgres / redis --- >> "%OUT%"
where psql >> "%OUT%" 2>&1
dir /b "C:\Program Files\PostgreSQL" >> "%OUT%" 2>&1
sc query state= all | findstr /i "postgres redis" >> "%OUT%" 2>&1
echo --- ports in use (5432 6379 8080 5173 3000 9000) --- >> "%OUT%"
netstat -ano | findstr /r ":5432 :6379 :8080 :5173 :3000 :9000 " | findstr LISTENING >> "%OUT%" 2>&1
echo ==== done ==== >> "%OUT%"
echo Check finished. You can close this window.
timeout /t 5 >nul
