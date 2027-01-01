#!/usr/bin/env bash
# Builds and starts everything. Stop it with ./stop-all.sh
set -e
cd "$(dirname "$0")"

for tool in docker java mvn npm curl openssl; do
  command -v "$tool" > /dev/null || { echo "Please install $tool first."; exit 1; }
done
docker info > /dev/null 2>&1 || { echo "Please start Docker first."; exit 1; }

# The key that signs logins. It is made once, stays on this computer and is not in Git.
grep -qs '^JWT_SECRET=' .env || echo "JWT_SECRET=$(openssl rand -base64 48 | tr -d '\n')" >> .env

wait_for() { # name, address
  printf 'Waiting for %s ' "$1"
  for _ in $(seq 90); do
    curl -fs -o /dev/null "$2" && { echo "- ready"; return; }
    printf '.'; sleep 1
  done
  echo "- it did not start. See logs-$1.log"; exit 1
}

start() { # name, jar
  java -Xms128m -Xmx256m -jar "$2/target/$2-1.0.0.jar" > "logs-$1.log" 2>&1 &
  echo $! > ".$1.pid"
}

./stop-all.sh > /dev/null
echo "Starting PostgreSQL (port 5433) ..."
docker compose up -d --wait postgres

echo "Building the services ..."
mvn -q -B package -DskipTests

start eureka eureka-server
wait_for eureka http://localhost:9761/
start wallet wallet-service
start user user-service
start transaction transaction-service
start gateway api-gateway
wait_for user http://localhost:9080/api/users/count
wait_for wallet http://localhost:9080/api/ledger/count
wait_for transaction http://localhost:9080/api/transactions/count

echo "Building the website ..."
(cd frontend && npm ci --no-fund --no-audit --loglevel=error && npm run build > ../logs-frontend.log 2>&1) || { echo "The website was not built. See logs-frontend.log"; exit 1; }
(cd frontend && exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 9000) > logs-frontend.log 2>&1 &
echo $! > .frontend.pid
wait_for frontend http://localhost:9000/

echo
echo "RupeePay is running:  http://localhost:9000"
echo "  API gateway         http://localhost:9080"
echo "  Eureka              http://localhost:9761"
echo "  API documentation   http://localhost:9081/swagger-ui/index.html (also 9082 and 9083)"
