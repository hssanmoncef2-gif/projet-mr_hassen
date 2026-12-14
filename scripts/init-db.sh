#!/usr/bin/env bash
# One-time setup: initialize the user-managed PostgreSQL cluster + databases.
# Safe to re-run: skips init if the data dir exists.
set -euo pipefail
PGDATA="$HOME/.local/share/carevia-pgdata"
PGBIN="/usr/lib/postgresql/18/bin"
PORT=5433
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

mkdir -p "$HOME/.local/share"

if [ ! -d "$PGDATA" ]; then
  PGPASS="$(openssl rand -hex 24)"
  mkdir -p "$ROOT/scripts"
  printf "%s\n" "$PGPASS" > "$ROOT/scripts/.pg-dev-password"
  chmod 600 "$ROOT/scripts/.pg-dev-password"
  printf "%s\n" "$PGPASS" > "$(mktemp)"
  PWFILE="$(ls -t /tmp/tmp.* 2>/dev/null | head -1)"
  "$PGBIN/initdb" -D "$PGDATA" -U carevia \
    --auth-local=trust --auth-host=scram-sha-256 --pwfile="$PWFILE"
  rm -f "$PWFILE"
  echo "Cluster initialized at $PGDATA (user: carevia, port: $PORT)."
else
  echo "Cluster already initialized at $PGDATA."
fi

"$ROOT/scripts/start-db.sh"

export PGPASSWORD="$(cat "$ROOT/scripts/.pg-dev-password")"
PSQL="$PGBIN/psql -h 127.0.0.1 -p $PORT -U carevia"
for db in carevia_dev carevia_test; do
  $($PSQL -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1) \
    || $PSQL -d postgres -qc "CREATE DATABASE $db"
done
echo "Databases ready: carevia_dev, carevia_test."
echo "Password file: scripts/.pg-dev-password (gitignored)."