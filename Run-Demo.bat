@echo off
setlocal
cd /d "%~dp0"
title RetroPlayForge Local Demo
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is required. Install the LTS version from https://nodejs.org/ then reopen this script.
    pause
    exit /b 1
)
echo Rebuilding the local game pages...
node scripts\build-seo.mjs
if errorlevel 1 (
    echo Build failed. Review the error above and try again.
    pause
    exit /b 1
)
echo Starting demo server. Keep this window open while playing.
node scripts\demo-server.mjs
if errorlevel 1 pause
