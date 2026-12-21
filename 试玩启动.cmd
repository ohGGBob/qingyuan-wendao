@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Install Node.js and try again.
  pause
  exit /b 1
)
set "QY_NO_BROWSER=1"
node.exe "%~dp0app\launch-release.cjs"
if errorlevel 1 pause
