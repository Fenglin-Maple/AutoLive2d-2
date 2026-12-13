@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20+ required & pause & exit /b 1)
if not exist node_modules\ws\package.json call npm ci --no-fund
if errorlevel 1 goto fail
node scripts\models.mjs
if errorlevel 1 goto fail
node scripts\launch.mjs
if errorlevel 1 goto fail
exit /b
:fail
pause
