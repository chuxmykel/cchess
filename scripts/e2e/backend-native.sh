#!/bin/sh
# cchess-be run directly, without Docker, for the e2e suite where there's
# none (CI's macOS runner): against the Postgres already running (PGHOST
# and the rest, as libpq reads them), on a database made afresh each time.
#
#   scripts/e2e/backend-native.sh up     build, migrate, seed, start, wait
#   scripts/e2e/backend-native.sh down   stop it, and drop its database
#
# From $CCHESS_BE_DIR (../cchess-be), on 127.0.0.1:$E2E_API_PORT (3100),
# logging to $E2E_LOG_DIR/backend.log.
set -eu
cd "$(dirname "$0")/../.."
ROOT=$(pwd)
# shellcheck source=lib.sh
. scripts/e2e/lib.sh

BE="${CCHESS_BE_DIR:-$ROOT/../cchess-be}"
PORT="${E2E_API_PORT:-3100}"
LOG_DIR="${E2E_LOG_DIR:-$ROOT/.e2e-logs}"
DB="${E2E_DB_NAME:-cchess_e2e}"
PID_FILE="$LOG_DIR/backend.pid"
mkdir -p "$LOG_DIR"

# Every setting the api reads, so a .env in the checkout changes nothing
# (dotenv never overwrites). Its sign-in limits would soon refuse a run's
# one address; no email leaves.
export DB_HOST="${PGHOST:-127.0.0.1}" DB_PORT="${PGPORT:-5432}"
export DB_USERNAME="${PGUSER:-$(whoami)}" DB_PASSWORD="${PGPASSWORD:-trusted}" # any, on a Postgres trusting local connections
export DB_NAME="$DB" PORT
export JWT_ACCESS_SECRET=e2e-only-access JWT_REFRESH_SECRET=e2e-only-refresh
export NODE_ENV=test SEED_E2E=1 CLUSTER_WORKERS=1 GAME_START_FEN=''
export AUTH_RATE_LIMITS=false RESEND_API_KEY=''
export LICHESS_TOKEN='' LICHESS_EXPLORER_URL=http://127.0.0.1:9 EXPLORER_MAINTENANCE=false

api_pid() {
  [ -f "$PID_FILE" ] && cat "$PID_FILE"
}

api_answers() {
  curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1
}

api_exited() {
  ! kill -0 "$1" 2>/dev/null
}

build_and_seed() {
  cd "$BE"
  [ -d node_modules ] || npm ci
  npm run build >/dev/null
  node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js >/dev/null
  node node_modules/typeorm-extension/bin/cli.mjs seed run -d dist/database/data-source.js >/dev/null
}

up() {
  dropdb --if-exists "$DB"
  createdb "$DB"
  (build_and_seed)
  (cd "$BE" && exec node dist/main.js) >"$LOG_DIR/backend.log" 2>&1 &
  echo $! >"$PID_FILE"
  if ! wait_until 60 1 "$(api_pid)" api_answers; then
    echo "the api never answered:" >&2
    tail -30 "$LOG_DIR/backend.log" >&2
    exit 1
  fi
  echo "e2e api on http://127.0.0.1:$PORT"
}

down() {
  pid=$(api_pid || true)
  if [ -n "$pid" ]; then
    stop_process "$pid"
    wait_until 10 1 "" api_exited "$pid" || true
    rm -f "$PID_FILE"
  fi
  dropdb --if-exists "$DB"
}

case "${1:-}" in
  up) up ;;
  down) down ;;
  *)
    echo "usage: $0 up|down" >&2
    exit 2
    ;;
esac
