#!/usr/bin/env bash
# Stops what ./start-all.sh started. The database keeps its data.
cd "$(dirname "$0")"

for name in frontend gateway transaction user wallet eureka; do
  [ -f ".$name.pid" ] || continue
  pid="$(cat ".$name.pid")"
  # Only stop it if this number still belongs to our program
  if ps -p "$pid" -o command= 2> /dev/null | grep -Eq '(-service|eureka-server|api-gateway)-1\.0\.0\.jar|vite'; then
    echo "Stopping $name"
    kill "$pid"
    for _ in $(seq 20); do kill -0 "$pid" 2> /dev/null || break; sleep 0.5; done
  fi
  rm -f ".$name.pid"
done

[ "$1" = "--database" ] && docker compose stop postgres
echo "Stopped."
