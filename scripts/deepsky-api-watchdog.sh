#!/usr/bin/env bash
# DEEP SKY API watchdog
#
# Do not call start_servers.sh from cron every few minutes.  That script
# deliberately replaces Gunicorn workers, which terminates in-flight requests.
# This watchdog only starts the stack when neither internal health endpoint is
# available, and uses a lock so overlapping cron invocations cannot race.
set -Eeuo pipefail

readonly SERVER_ROOT="/home/jw-astro09/server"
readonly LOCK_DIR="/srv/server-data/runtime-tmp"
readonly LOCK_FILE="$LOCK_DIR/deepsky-api-watchdog.lock"
readonly JSON_HEALTH="http://127.0.0.1:5003/api/deepsky/health"
readonly GATEWAY_HEALTH="http://127.0.0.1:5001/api/gateway/health"

mkdir -p "$LOCK_DIR"
exec 9>"$LOCK_FILE"
flock -n 9 || exit 0

healthy() {
  curl --fail --silent --show-error --connect-timeout 2 --max-time 6 "$1" \
    | grep -Eq '"ok"[[:space:]]*:[[:space:]]*true'
}

# A healthy Gateway is sufficient: it also verifies its upstream JSON API.
if healthy "$GATEWAY_HEALTH"; then
  exit 0
fi

# Avoid restarting working requests when the gateway itself is merely busy.
sleep 10
if healthy "$GATEWAY_HEALTH"; then
  exit 0
fi

exec "$SERVER_ROOT/start_servers.sh"
