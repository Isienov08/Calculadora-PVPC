@echo off
rem Arranca la Calculadora PVPC y la abre en el navegador.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No se encuentra Node.js. Instalalo desde https://nodejs.org y vuelve a intentarlo.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
echo Para cerrar la calculadora, cierra esta ventana.
node server.js
pause
