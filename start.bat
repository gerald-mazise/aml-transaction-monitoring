@echo off
setlocal
cd /d "%~dp0"

echo ================================================
echo   AML ProtoType - AI Transaction Monitoring
echo ================================================
echo.

REM --- Build the frontend if it has not been built yet ---
if not exist "frontend\dist\index.html" (
    echo [1/3] Building React frontend ^(first run only^)...
    pushd frontend
    if not exist "node_modules" (
        echo       Installing dependencies...
        call npm install
    )
    call npm run build
    popd
) else (
    echo [1/3] Frontend build found.
)

REM --- Start the FastAPI backend in its own window ---
echo [2/3] Starting FastAPI backend...
start "AML Backend" /D "%~dp0backend" cmd /k "python -m uvicorn main:app --host 127.0.0.1 --port 8000"

echo [3/3] Opening dashboard in your browser...
timeout /t 6 /nobreak >nul
start "" "http://127.0.0.1:8000"

echo.
echo Dashboard: http://127.0.0.1:8000
echo The backend runs in the "AML Backend" window - close it to stop.
echo.
timeout /t 4 /nobreak >nul
endlocal
