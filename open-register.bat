@echo off
set "SITE=https://wired-cafe-imk8.vercel.app"
set "CHROME="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if "%CHROME%"=="" (
  echo Install Google Chrome, then run this file again.
  pause
  exit /b 1
)
tasklist /FI "IMAGENAME eq chrome.exe" | find /I "chrome.exe" >nul
if not errorlevel 1 (
  echo Chrome is still open. Close every Chrome window, then run this file again.
  echo Print receipt can skip the print window only when Chrome is started from this file.
  pause
  exit /b 1
)
echo The Black Copper BC-87AC must be the Windows default printer, with an 80 mm roll and margins set to none.
start "" "%CHROME%" --kiosk-printing "%SITE%"
