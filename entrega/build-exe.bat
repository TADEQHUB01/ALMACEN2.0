@echo off
cd /d "%~dp0"

call npm install
if errorlevel 1 (
    echo Error: npm install falló.
    pause
    exit /b 1
)

call npm run electron:build
if errorlevel 1 (
    echo Error: la generación del EXE falló.
    pause
    exit /b 1
)

echo.
echo EXE generado en la carpeta release\
echo.
pause
