@echo off
echo Stopping all RupeePay services on Windows...

taskkill /F /FI "WINDOWTITLE eq Eureka-Server*" /T >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq Wallet-Service*" /T >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq User-Service*" /T >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq Transaction-Service*" /T >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq API-Gateway*" /T >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq RupeePay-Website*" /T >nul 2>&1

echo Services stopped.
