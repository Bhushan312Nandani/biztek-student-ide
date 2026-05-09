@echo off
TITLE BizTek Unified Server Setup

echo ==================================================
echo    BIZTEK CHALLENGE - ONE CLICK SETUP
echo ==================================================

:: 1. Check Admin for Firewall
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [INFO] Admin privileges confirmed. Setting up Firewall...
    :: Clean up old rule if exists to prevent duplicates
    netsh advfirewall firewall delete rule name="BizTek Server" >nul 2>&1
    netsh advfirewall firewall add rule name="BizTek Server" dir=in action=allow protocol=TCP localport=8080 profile=private,public,domain
    echo [OK] Firewall Port 8080 Opened.
) else (
    echo [WARNING] Not running as Admin. Firewall rules might fail.
    echo Please right-click this file and select "Run as Administrator" if students cannot connect.
)

:: 2. Start Docker Containers
echo.
echo [INFO] Starting Docker Language Runners...
docker-compose up -d
if %errorLevel% neq 0 (
    echo [ERROR] Docker failed to start. 
    echo 1. Make sure Docker Desktop is installed and running.
    echo 2. Make sure 'docker-compose.yml' is in this folder.
    pause
    exit /b
)
echo [OK] Docker Containers Running.

:: 3. Install Dependencies
echo.
echo [INFO] Installing Node.js Dependencies...
if not exist node_modules (
    call npm install
) else (
    echo [INFO] node_modules found, skipping install.
)

:: 4. Build Frontend
echo.
echo [INFO] Building Frontend (React -> Static)...
call npm run build
if %errorLevel% neq 0 (
    echo [ERROR] Build failed. Check logs.
    pause
    exit /b
)

:: 5. Start Unified Server
echo.
echo ==================================================
echo    SERVER STARTING...
echo ==================================================
echo.
echo 1. Admin Dashboard: http://localhost:8080
echo 2. Share the IP address shown below with students.
echo.

node server.js

pause