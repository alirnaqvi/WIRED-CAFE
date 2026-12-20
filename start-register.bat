@echo off
cd /d "%~dp0"
echo Leave this window open. The Wi-Fi dongle has to stay connected.
echo In Edge or Chrome, open http://127.0.0.1:4471
call npm start
pause
