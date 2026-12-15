@echo off
setlocal
cd /d "%~dp0"

if not exist "%~dp0server.js" (
  echo CHYBA: Ve slozce chybi server.js.
  echo Nejprve klikni pravym tlacitkem na ZIP a zvol Extrahovat vse...
  echo Nespoustej BAT primo z okna ZIP archivu.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo CHYBA: Node.js neni nainstalovany.
  echo Nainstaluj LTS verzi z https://nodejs.org/ a spust BAT znovu.
  pause
  exit /b 1
)

echo Spoustim Dobyvatel lobby server...
start "Dobyvatel Lobby Server" /D "%~dp0" cmd /k node server.js

echo Cekam na spusteni serveru...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$url='http://127.0.0.1:3000/api/health'; for($i=0; $i -lt 40; $i++){ try { $r=Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 1; if($r.StatusCode -eq 200){ Start-Process 'http://localhost:3000'; exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; Write-Host 'Server nenabehl. Posli mi obsah okna Dobyvatel Lobby Server.'; exit 1"
if errorlevel 1 (
  echo.
  pause
  exit /b 1
)
echo Hra byla otevrena v prohlizeci.
echo Okno Dobyvatel Lobby Server nech otevrene.
pause
