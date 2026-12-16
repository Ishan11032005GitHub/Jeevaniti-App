@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
if exist server\data\jeevaniti.db goto start
if exist server\data goto incomplete
echo No existing database found in this folder.
echo To keep old users, reviews and settings, close this window and run Import-Data.cmd FIRST.
choice /C YN /M "Create a NEW empty database instead"
if errorlevel 2 goto done
:start
if exist server\data\jeevaniti.db if not exist server\data\owner-key.txt goto incomplete
cd server
set "HOST=0.0.0.0"
set "PORT=4317"
set "OPEN_ADMIN=1"
echo Private Wi-Fi test only. Use dummy data. Never share your admin key.
node server.js
goto done
:missing
echo Install Node.js 24 LTS first.
goto done
:incomplete
echo Existing data folder incomplete. Do not overwrite. Check your backup.
:done
pause
