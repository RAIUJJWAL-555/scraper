@echo off
setlocal

set PORT=8000

echo 🔍 Checking environment...

:: 1. Check & Create Virtual Environment if missing
if not exist ".venv\Scripts\python.exe" (
    echo 📦 Creating virtual environment .venv...
    python -m venv .venv
    if errorlevel 1 (
        echo ❌ Failed to create virtual environment. Ensure Python 3.10+ is installed and in PATH.
        exit /b 1
    )
    echo ✅ Virtual environment created.
)

set VENV_PYTHON=.venv\Scripts\python.exe

:: 2. Install Dependencies directly inside .venv
if not exist ".venv\.installed" (
    echo 📦 Installing backend dependencies inside virtual environment...
    "%VENV_PYTHON%" -m pip install --upgrade pip
    "%VENV_PYTHON%" -m pip install -r backend\requirements.txt
    if errorlevel 1 (
        echo ❌ Failed to install dependencies.
        exit /b 1
    )
    type nul > .venv\.installed
    echo ✅ Dependencies installed successfully.
)

:: 3. Check & Initialize .env files if missing
if not exist "backend\.env" (
    if exist "backend\.env.example" (
        echo ⚙️ Initializing backend\.env from template...
        copy "backend\.env.example" "backend\.env" >nul
    )
)

:: 4. Clean up any process already occupying port 8000
for /f "tokens=5" %%a in ('netstat -a -n -o ^| findstr :%PORT% ^| findstr LISTENING') do (
    echo 🧹 Cleaning up existing process on port %PORT% (PID: %%a)...
    taskkill /F /PID %%a >nul 2>&1
)

:: 5. Start the Uvicorn server
echo 🚀 Starting JobSpy Backend on http://127.0.0.1:%PORT% ...
echo ℹ️  Keep this terminal window open while using the Chrome extension.
"%VENV_PYTHON%" -m uvicorn backend.app.main:app  --host 127.0.0.1 --port %PORT%

endlocal