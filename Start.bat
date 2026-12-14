@echo off
setlocal
cd /d "%~dp0" || goto fail
chcp 65001 >nul
if not exist ".local" mkdir ".local"
set "TEMP=%CD%\.local"
set "TMP=%TEMP%"
set "NODE=%CD%\.local\node-v24.19.0-win-x64"
set "ARCHIVE=%CD%\tools\node24.zip"
if exist "%NODE%\node.exe" if exist "%NODE%\node_modules\npm\bin\npm-cli.js" goto ready
echo [1/4] Подготовка Node.js...
if not exist "%ARCHIVE%" set "ARCHIVE=%CD%\.local\node24.zip"
if not exist "%ARCHIVE%" (
  curl.exe -fL --retry 3 "https://nodejs.org/dist/v24.19.0/node-v24.19.0-win-x64.zip" -o "%ARCHIVE%.part" || goto fail
  move /Y "%ARCHIVE%.part" "%ARCHIVE%" >nul || goto fail
)
powershell.exe -NoProfile -Command "if ((Get-FileHash -LiteralPath $env:ARCHIVE -Algorithm SHA256).Hash -ne '57F71AB3652E797D84ACDDC79C81CC9FF1C6DDB2A1974CDB83F00FEE9BFF4C73') { Write-Error 'Invalid Node.js archive'; exit 1 }" || goto fail
tar.exe -xf "%ARCHIVE%" -C ".local" || goto fail
:ready
set "PATH=%NODE%;%PATH%"
"%NODE%\node.exe" launch.cjs
if errorlevel 1 goto fail
exit /b 0
:fail
echo.
echo Не удалось запустить прокат. Проверьте подключение к интернету и сообщение выше.
pause
exit /b 1
