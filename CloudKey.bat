@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if exist ".local\node-v24.19.0-win-x64\node.exe" set "PATH=%CD%\.local\node-v24.19.0-win-x64;%PATH%"
node configure.cjs && node cloud-key.cjs
pause
