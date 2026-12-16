@echo off
setlocal
cd /d "%~dp0Jeevaniti"
echo App-only preview. Uses current connection.json without checking the server.
echo Bundled content, navigation and booking layout preview work without an admin server.
echo Live accounts, native booking, reviews and in-app checkout need a reachable server.
call Build-APK.cmd
exit /b %errorlevel%
