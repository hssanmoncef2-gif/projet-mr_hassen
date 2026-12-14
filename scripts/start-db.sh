#!/usr/bin/env bash
# Start the user-managed PostgreSQL 18 cluster for Carevia local development.
# Data dir: ~/.local/share/carevia-pgdata  Port: 5433  User/DB: carevia
set -euo pipefail
PGDATA="$HOME/.local/share/carevia-pgdata"
PGBIN="/usr/lib/postgresql/18/bin"
PORT=5433

if [ ! -x "$PGBIN/pg_ctl" ]; then
  echo "ERROR: PostgreSQL 18 binaries not found at $PGBIN" >&2
  exit 1
fi

if "$PGBIN/pg_ctl" -D "$PGDATA" status >/dev/null 2>&1; then
  echo "Carevia PG cluster already running (port $PORT)."
  exit 0
fi

if [ ! -d "$PGDATA" ]; then
  echo "ERROR: cluster not initialized at $PGDATA" >&2
  echo "Run scripts/init-db.sh first (one-time setup)." >&2
  exit 1
fi

"$PGBIN/pg_ctl" -D "$PGDATA" -l "$PGDATA/server.log" \
  -o "-p $PORT -c listen_addresses=127.0.0.1 -k $PGDATA" -w start
echo "Carevia PG cluster started on port $PORT."