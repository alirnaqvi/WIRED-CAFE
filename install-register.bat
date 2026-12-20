@echo off
cd /d "%~dp0"
where npm >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 20 first from https://nodejs.org, then run this file again.
  pause
  exit /b 1
)
if not exist .env (
  echo Create a file named .env in this folder before installing.
  echo Put the Neon connection string on one line:
  echo DATABASE_URL=postgresql://...
  pause
  exit /b 1
)
findstr /b /c:"DATABASE_URL=postgresql://" .env >nul
if errorlevel 1 (
  echo The .env file needs a line that starts with DATABASE_URL=postgresql://
  pause
  exit /b 1
)
echo Installing WIRED Cafe. The Wi-Fi dongle has to stay connected.
call npm install
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
echo.
echo Ready. Leave this window open.
echo In Edge or Chrome, open http://127.0.0.1:4471
call npm start
goto end
:fail
echo.
echo That step failed. Check the Wi-Fi dongle and the Neon line in .env, then run this file again.
:end
pause
