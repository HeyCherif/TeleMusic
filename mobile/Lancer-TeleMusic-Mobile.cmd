@echo off
setlocal
cd /d "%~dp0"
if not exist "preview\TeleMusic-Mobile.exe" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Build-Preview.ps1"
  if errorlevel 1 (pause & exit /b 1)
)
if not exist "www\index.html" (
  call npm.cmd run build
  if errorlevel 1 (pause & exit /b 1)
)
start "" "%~dp0preview\TeleMusic-Mobile.exe"