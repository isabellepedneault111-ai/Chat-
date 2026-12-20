@echo off
rem Le pont ASIO de Diapason : double-clic pour le lancer.
rem La premiere fois, il installe tout seul ce qu'il faut (Python et deux modules). Ca prend quelques minutes.
rem Le pont vit dans son propre dossier (jamais bloque en ecriture, contrairement aux Telechargements ou a OneDrive).
set "DOSSIER=%LOCALAPPDATA%\DiapasonPont"
if not exist "%DOSSIER%" mkdir "%DOSSIER%"
cd /d "%DOSSIER%"
title Le pont ASIO de Diapason

rem 1. Prendre la derniere version du pont (Windows 10 et 11 ont curl).
del /q pont-asio.py >nul 2>nul
curl -s -f -H "Cache-Control: no-cache" -o pont-asio.py "https://diapason-labo.netlify.app/pont/pont-asio.py?v=%RANDOM%"
if not exist pont-asio.py if exist "%~dp0pont-asio.py" copy /y "%~dp0pont-asio.py" pont-asio.py >nul
if not exist pont-asio.py goto pas_de_pont

rem 2. Trouver Python (le vrai, pas le raccourci du Microsoft Store qui ne fait rien).
set "PY="
py --version >nul 2>nul && set "PY=py"
if defined PY goto python_ok
python --version >nul 2>nul && set "PY=python"
if defined PY goto python_ok
if exist "%LOCALAPPDATA%\Programs\Python\Launcher\py.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Launcher\py.exe"
if defined PY goto python_ok

rem 3. Pas de Python : on l'installe avec l'outil de Windows (winget).
echo.
echo  Python n'est pas installe sur cet ordinateur. Je l'installe maintenant.
echo  Si Windows demande "Voulez-vous autoriser cette application a apporter des modifications", reponds OUI.
echo.
winget install -e --id Python.Python.3.12 --scope user --accept-package-agreements --accept-source-agreements
if exist "%LOCALAPPDATA%\Programs\Python\Launcher\py.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Launcher\py.exe"
if not defined PY if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not defined PY if exist "%WINDIR%\py.exe" set "PY=%WINDIR%\py.exe"
if not defined PY goto installer_a_la_main

:python_ok
echo.
echo  Python est pret. J'installe les deux modules du pont (une minute la premiere fois)...
"%PY%" -m pip install --user --quiet --disable-pip-version-check --upgrade "sounddevice>=0.5.1" websockets
echo.
echo  ===== Les entrees que le pont voit =====
"%PY%" pont-asio.py --liste
echo.
echo  ===== Le pont s'ouvre. Laisse cette fenetre ouverte pendant que vous jouez. =====
echo  (Tu n'as rien a ecrire ici : cette fenetre sert seulement a montrer ce que fait le pont.)
echo  Dans Diapason : Mon studio, puis "Brancher le pont".
echo.
"%PY%" pont-asio.py %*
pause
exit /b

:pas_de_pont
echo.
echo  Je n'arrive pas a telecharger le pont. Verifie la connexion Internet, puis relance ce fichier.
pause
exit /b

:installer_a_la_main
echo.
echo  Je n'ai pas pu installer Python tout seul. A la main, c'est 4 clics :
echo    1. Le bon fichier se telecharge tout seul (Python 3.12, 64 bits). Ne prends pas une autre version.
echo    2. Ouvre le fichier telecharge.
echo    3. TRES IMPORTANT : en bas de la premiere fenetre, coche "Add python.exe to PATH".
echo    4. Clique "Install Now", attends la fin, puis relance ce fichier.
start https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe
pause
exit /b
