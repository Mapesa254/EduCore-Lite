@echo off
setlocal enabledelayedexpansion

REM ============================================================================
REM EduCore Lite - Startup Script
REM ============================================================================

echo.
echo ============================================================================
echo  EduCore Lite — College Management System
echo ============================================================================
echo.

REM ─── Check for Python ───────────────────────────────────────────────────────
echo Checking Python Installation...
set "PYTHON_CMD=python"
where py >nul 2>&1 && set "PYTHON_CMD=py"
where python >nul 2>&1 || where python3 >nul 2>&1 || (
    echo [ERROR] Python not found in PATH. Please install Python 3.8+
    exit /b 1
)
echo [OK] Python found: %PYTHON_CMD%
echo.

REM ─── Check for Node.js ──────────────────────────────────────────────────────
echo Checking Node.js Installation...
where node >nul 2>&1 || (
    echo [ERROR] Node.js not found in PATH. Please install Node.js 16+
    exit /b 1
)
where npm >nul 2>&1 || (
    echo [ERROR] npm not found in PATH. Please install Node.js with npm.
    exit /b 1
)
echo [OK] Node.js and npm found
echo.

REM ─── Setup Backend ──────────────────────────────────────────────────────────
echo Setting up Backend...
cd /d "%~dp0backend" || (
    echo [ERROR] Failed to navigate to backend directory
    exit /b 1
)

if not exist .venv (
    echo Creating virtual environment...
    %PYTHON_CMD% -m venv .venv
    if errorlevel 1 (
        echo [ERROR] Failed to create virtual environment
        exit /b 1
    )
)

echo Activating virtual environment...
call .venv\Scripts\activate.bat
if errorlevel 1 (
    echo [ERROR] Failed to activate virtual environment
    exit /b 1
)

echo Installing/Updating Python dependencies...
pip install -r requirements.txt
if errorlevel 1 (
    echo [ERROR] Failed to install Python dependencies
    exit /b 1
)
echo [OK] Backend dependencies installed
echo.

REM ─── Setup Frontend ─────────────────────────────────────────────────────────
echo Setting up Frontend...
cd /d "%~dp0electron" || (
    echo [ERROR] Failed to navigate to electron directory
    exit /b 1
)

REM Check if node_modules exists but might be corrupted
if exist node_modules (
    echo Cleaning up node_modules...
    rmdir /s /q node_modules >nul 2>&1
    if exist package-lock.json del package-lock.json
)

echo Installing npm dependencies...
call npm install --no-audit
if errorlevel 1 (
    echo [ERROR] Failed to install npm dependencies
    exit /b 1
)

REM Verify electron is installed
if not exist node_modules\electron (
    echo [ERROR] Electron was not installed properly
    exit /b 1
)

echo [OK] Frontend dependencies installed
echo.

REM ─── Start Application ──────────────────────────────────────────────────────
echo.
echo ============================================================================
echo Starting EduCore Lite...
echo ============================================================================
echo.

call npm start
if errorlevel 1 (
    echo [ERROR] Failed to start application
    exit /b 1
)

endlocal
exit /b 0


