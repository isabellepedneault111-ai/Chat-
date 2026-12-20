@echo off
rem Le pont ASIO de Diapason : double-clic pour le lancer. La premiere fois, il installe ce qu'il faut (une minute).
cd /d "%~dp0"
rem Prend toujours la derniere version du pont (Windows 10 et 11 ont curl).
curl -s -f -o pont-asio.py https://diapason-labo.netlify.app/pont/pont-asio.py
if not exist pont-asio.py (
  echo Je n'arrive pas a telecharger le pont. Verifie Internet, ou mets pont-asio.py a cote de ce fichier.
  pause
  exit /b
)
where py >nul 2>nul
if errorlevel 1 (
  echo Python n'est pas installe. Installe-le depuis https://www.python.org/downloads/ ^(coche "Add python.exe to PATH"^), puis relance ce fichier.
  pause
  exit /b
)
py -m pip install --user --quiet --upgrade "sounddevice>=0.5.1" websockets
echo.
echo Les entrees que le pont voit :
py pont-asio.py --liste
echo.
py pont-asio.py %*
pause
