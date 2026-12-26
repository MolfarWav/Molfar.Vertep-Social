@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $s=Get-Content -Raw -LiteralPath '.\.city-preview.lock' | ConvertFrom-Json; $h=Invoke-RestMethod 'http://127.0.0.1:18847/health' -TimeoutSec 4; if(!$s.instance -or $s.instance -ne $h.instance -or $s.url -ne 'http://127.0.0.1:18847' -or (Get-Process -Id $s.pid).ProcessName -ne 'bun'){throw 'Not the preview instance'}; Stop-Process -Id $s.pid; Remove-Item -LiteralPath '.\.city-preview.lock' -ErrorAction SilentlyContinue"
if errorlevel 1 echo Preview is not running or its identity could not be verified.
