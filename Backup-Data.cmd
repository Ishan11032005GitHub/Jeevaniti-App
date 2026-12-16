@echo off
setlocal
cd /d "%~dp0"
echo Stop ALL admin servers with Ctrl+C before continuing.
echo Select a private backup parent folder. Backups contain customer data and secrets.
set /p "DEST=Backup folder path (without quotes): "
if not defined DEST goto done
node data-tools.cjs backup "%DEST%"
:done
pause
