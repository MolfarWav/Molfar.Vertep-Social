@echo off
setlocal
cd /d "%~dp0"
title Social City - local preview - 18847
echo Social (city branch) - local preview on mock data
echo http://127.0.0.1:18847
echo No engine, no real chats or profiles. Press Ctrl+C here to stop.
where bun >nul 2>&1 || (echo Bun is required. & pause & exit /b 1)
if not exist node_modules (
  echo First run: installing dependencies...
  bun install || (pause & exit /b 1)
)
bun run preview-city.ts
if errorlevel 1 pause
