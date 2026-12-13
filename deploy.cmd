@echo off
setlocal
powershell.exe -NoProfile -NonInteractive -File "%~dp0scripts\deploy.ps1" %*
exit /b %errorlevel%
