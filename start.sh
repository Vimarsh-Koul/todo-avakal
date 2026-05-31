#!/usr/bin/env bash
# todo-avakal — start/stop/restart the full stack.
#
# Usage:
#   bash start.sh           # start
#   bash start.sh stop      # stop
#   bash start.sh restart   # stop + start

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
DSN="${DATABASE_URL:-postgres://avakal:avakal@localhost:5432/todo_avakal?sslmode=disable}"
LOG=/tmp/todo-avakal

cyan()  { printf "\033[36m%s\033[0m\n" "$1"; }
green() { printf "\033[32m%s\033[0m\n" "$1"; }
red()   { printf "\033[31m%s\033[0m\n" "$1" >&2; }

stop_all() {
  cyan "==> stopping todo-avakal"
  pkill -f "node $BACKEND/server.js" 2>/dev/null || true
  green "✓ stopped"
}

start_all() {
  mkdir -p "$LOG"

  # 1. deps
  cyan "==> checking dependencies"
  for dep in node npm psql; do
    command -v "$dep" >/dev/null 2>&1 || { red "missing dependency: $dep"; exit 1; }
  done
  green "✓ deps ok"

  # 2. database
  cyan "==> ensuring postgres database"
  if ! psql "$DSN" -c '\q' >/dev/null 2>&1; then
    createdb todo_avakal 2>/dev/null || true
    psql -d postgres -c "CREATE USER avakal WITH PASSWORD 'avakal';" 2>/dev/null || true
    psql -d postgres -c "GRANT ALL PRIVILEGES ON DATABASE todo_avakal TO avakal;" 2>/dev/null || true
    psql -d postgres -c "ALTER DATABASE todo_avakal OWNER TO avakal;" 2>/dev/null || true
  fi
  green "✓ database ready"

  # 3. backend deps
  cyan "==> installing backend deps"
  cd "$BACKEND"
  if [[ ! -d node_modules ]] || [[ package.json -nt node_modules/.timestamp ]]; then
    npm install --silent && touch node_modules/.timestamp
  fi
  green "✓ backend deps installed"

  # 4. frontend deps
  cyan "==> installing frontend deps"
  cd "$FRONTEND"
  if [[ ! -d node_modules ]] || [[ package.json -nt node_modules/.timestamp ]]; then
    npm install --silent && touch node_modules/.timestamp
  fi
  green "✓ frontend deps installed"

  # 5. build frontend bundle → backend/public/
  cyan "==> building frontend"
  cd "$FRONTEND"
  npx webpack --mode=development 2>&1 | tail -3
  green "✓ frontend built"

  # 6. start backend (serves API + static React app)
  cyan "==> starting backend"
  cd "$BACKEND"
  nohup env \
    DATABASE_URL="$DSN" \
    REDIS_URL="${REDIS_URL:-redis://localhost:6379}" \
    PORT="${PORT:-4000}" \
    node server.js > "$LOG/backend.log" 2>&1 &
  echo "  ✓ backend (pid $!)"

  sleep 2

  # 7. healthcheck
  echo
  if curl -sS -o /dev/null --max-time 2 -w "%{http_code}" http://localhost:4000/api/todos 2>&1 | grep -q "200"; then
    green "✓ api healthy"
  else
    red "✗ backend not responding — check $LOG/backend.log"
  fi

  echo
  cyan "==> ready"
  echo "  app:  http://localhost:4000"
  echo "  logs: $LOG/backend.log"
}

case "${1:-start}" in
  start)   start_all ;;
  stop)    stop_all ;;
  restart) stop_all; start_all ;;
  *) red "usage: bash start.sh [start|stop|restart]"; exit 1 ;;
esac
