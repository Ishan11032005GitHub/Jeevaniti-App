@echo off
setlocal
cd /d "%~dp0"
set "JEEVANITI_URL=https://jeevaniti-backend-test-7cvf.onrender.com"
echo Connecting to Jeevaniti online TEST backend...
echo Please wait while the free Render service wakes up.
node configure.cjs
if errorlevel 1 goto stop
cd Jeevaniti
call Build-APK.cmd
exit /b
:stop
echo Could not connect to online test server. Open https://jeevaniti-backend-test-7cvf.onrender.com/health in your browser, wait for a response, then retry.
pause
exit /b 1
