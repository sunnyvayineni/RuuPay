@echo off
echo =======================================================
echo Starting RupeePay Ecosystem on Windows
echo =======================================================

cd /d "%~dp0"

REM The key that signs logins. It is made once, stays on this computer and is not in Git.
if not exist .env (
    powershell -NoProfile -Command "$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), 'JWT_SECRET=' + [Convert]::ToBase64String($b))"
)

REM 1. Check Docker PostgreSQL
echo Starting PostgreSQL Container...
docker compose up -d --wait postgres

REM 2. Compile projects
echo Compiling Maven Projects...
call mvn -q package -DskipTests
if errorlevel 1 exit /b 1

REM 3. Start Eureka Server (Port 9761)
echo Starting Eureka Server (Port 9761)...
start "Eureka-Server" cmd /c "java -jar eureka-server\target\eureka-server-1.0.0.jar"
timeout /t 6 /nobreak >nul

REM 4. Start Wallet Service (Port 9082)
echo Starting Wallet Service (Port 9082)...
start "Wallet-Service" cmd /c "java -jar wallet-service\target\wallet-service-1.0.0.jar"
timeout /t 3 /nobreak >nul

REM 5. Start User Service (Port 9081)
echo Starting User Service (Port 9081)...
start "User-Service" cmd /c "java -jar user-service\target\user-service-1.0.0.jar"
timeout /t 3 /nobreak >nul

REM 6. Start Transaction Service (Port 9083)
echo Starting Transaction Service (Port 9083)...
start "Transaction-Service" cmd /c "java -jar transaction-service\target\transaction-service-1.0.0.jar"
timeout /t 3 /nobreak >nul

REM 7. Start API Gateway (Port 9080)
echo Starting API Gateway (Port 9080)...
start "API-Gateway" cmd /c "java -jar api-gateway\target\api-gateway-1.0.0.jar"
timeout /t 3 /nobreak >nul

REM 8. Start Frontend (Port 9000)
echo Starting the website (Port 9000). The first start takes a minute...
start "RupeePay-Website" cmd /c "cd frontend && npm ci && npm run build && npm start"

echo =======================================================
echo All services launched!
echo - Frontend:    http://localhost:9000
echo - API Gateway: http://localhost:9080
echo - Eureka:      http://localhost:9761
echo =======================================================
