@echo off
cd /d "%~dp0"
node --test server/test.js server/shop-orders.test.js
pause
