@echo off
setlocal
cd /d "%~dp0"
echo Jeevaniti 1.5.10 - Android preview
echo This will install dependencies and submit this project to Expo EAS.
echo Linked project: @chat785gpt/jeevaniti-mobile
where node >nul || goto failed
where git >nul || goto failed
call "%~dp0..\Prepare-India-Locations.cmd" --build
if errorlevel 1 goto failed
call npm ci --no-audit --no-fund
if errorlevel 1 goto failed
call npm install --save-exact react-native-razorpay@3.0.0 @shopify/checkout-sheet-kit@3.9.0 --no-audit --no-fund
if errorlevel 1 goto failed
if not exist .git (
 git init
 if errorlevel 1 goto failed
 git add -- .gitignore *.js *.cjs *.json assets README.md Build-APK.cmd
 if errorlevel 1 goto failed
 git -c user.name="Jeevaniti" -c user.email="build@jeevaniti.invalid" commit -m "Jeevaniti Android preview 1.5.10"
 if errorlevel 1 goto failed
)
call npx --yes eas-cli@28.3.1 build --platform android --profile preview
if errorlevel 1 goto failed
echo Open the NEW Expo build link on your phone. Choose Update if asked.
pause
exit /b 0
:failed
echo Build command stopped. Check the first error above before retrying.
pause
exit /b 1
