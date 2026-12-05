@echo off
cd /d "%~dp0"
if not exist paper.jar (
  echo Paper is missing. Run setup.bat first.
  pause
  exit /b 1
)
if not exist eula.txt (
  echo eula=false>eula.txt
)
findstr /i /c:"eula=true" eula.txt >nul
if errorlevel 1 (
  echo You must read and accept the Minecraft EULA in eula.txt first.
  pause
  exit /b 1
)
if not exist plugins mkdir plugins
java -Xms2G -Xmx4G -jar paper.jar --nogui
pause
