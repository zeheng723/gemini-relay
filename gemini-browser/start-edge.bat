@echo off
setlocal
set "EDGE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
start "" "%EDGE%" --remote-debugging-port=9222 --user-data-dir="%~dp0data\edge-profile" --no-first-run --no-default-browser-check --disable-blink-features=AutomationControlled https://gemini.google.com/app
echo.
echo Edge 已经启动，请在那个窗口里登录 Google 账号。
