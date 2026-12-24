@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  set "PATH=C:\Users\SKU11-1\.gemini\antigravity\bin;%PATH%"
)
echo Starting Math2Lab dev server...
echo Close this window to stop the server.
echo.
call npm.cmd run dev -- --open
pause
