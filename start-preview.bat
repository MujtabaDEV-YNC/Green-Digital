@echo off
REM Green Digital - local preview server on http://localhost:5173
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:5173
  python -m http.server 5173
  goto :eof
)
where npx >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:5173
  npx --yes serve -l 5173 .
  goto :eof
)
echo Neither Python nor Node.js was found. Opening index.html directly instead.
start "" index.html
