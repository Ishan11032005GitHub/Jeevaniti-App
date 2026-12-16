@echo off
setlocal
cd /d "%~dp0"
if /i "%~1"=="--build" goto build
if not "%~1"=="" goto manual
node Jeevaniti\prepare-places.cjs --check
if not errorlevel 1 goto done
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Prepare-India-Locations.ps1"
goto result
:manual
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Prepare-India-Locations.ps1" -ZipPath "%~1"
goto result
:build
node Jeevaniti\prepare-places.cjs --check
if not errorlevel 1 exit /b 0
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Prepare-India-Locations.ps1"
exit /b %errorlevel%
:result
if errorlevel 1 goto failed
:done
pause
exit /b 0
:failed
pause
exit /b 1
