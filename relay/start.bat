@echo off
chcp 65001 >nul
cd /d "%~dp0"

rem ==========================================================
rem  DO NOT COMMIT YOUR OWN KEYS
rem  Put your key below, or set these as environment variables.
rem ==========================================================

set GEMINI_KEY=PASTE_YOUR_KEY_HERE
set RELAY_TOKEN=change-me-to-a-long-random-string
set GEMINI_MODEL=gemini-3.6-flash

rem Point these at your local proxy if you need one.
set HTTPS_PROXY=http://127.0.0.1:7890
set HTTP_PROXY=http://127.0.0.1:7890
set NODE_USE_ENV_PROXY=1

set PORT=8787

node server.js >> "%~dp0relay.log" 2>&1
