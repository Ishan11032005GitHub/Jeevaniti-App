@echo off
setlocal
cd /d "%~dp0"
echo Stop ALL old and new admin servers with Ctrl+C before continuing.
echo Enter the OLD server\data folder path, not the ZIP or the server folder.
set /p "SOURCE=Old data folder path (without quotes): "
if not defined SOURCE goto done
node data-tools.cjs import "%SOURCE%"
:done
pause
