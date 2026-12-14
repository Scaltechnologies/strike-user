#!/usr/bin/env bash
# Runs on the server, called over SSH by .github/workflows/deploy.yml.
#
#   remote.sh activate <sha>   switch to a new release and check it (with DEPLOY_API=true,
#                              also install, back up and migrate the API first)
#   remote.sh rollback <sha>   switch back to an earlier release that is still on disk
#
# Layout (see README "Deployment"):
#   $APP_DIR/releases/<sha>/{dist,server}   one folder per deployed commit
#   $APP_DIR/current -> releases/<sha>      what nginx and systemd use
#   $APP_DIR/shared/.env                    API settings, DATA_DIR points into shared/
#   $APP_DIR/shared/data, shared/backups    database, uploads, pre-migration backups

set -euo pipefail

APP_DIR="${APP_DIR:-/srv/strike}"
SERVICE="${SERVICE:-strike-api}"
API_PORT="${API_PORT:-8787}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
KEEP_BACKUPS="${KEEP_BACKUPS:-20}"
# "true" also deploys and restarts the API; otherwise only the website (dist/) goes live.
DEPLOY_API="${DEPLOY_API:-false}"

# Node install to use instead of the system one, e.g. /opt/node-24.
if [[ -n "${NODE_DIR:-}" ]]; then
  export PATH="$NODE_DIR/bin:$PATH"
fi

action="${1:-}"
sha="${2:-}"
if [[ -z "$action" || ! "$sha" =~ ^[0-9a-f]{7,40}$ ]]; then
  echo "usage: remote.sh activate|rollback <commit-sha>" >&2
  exit 2
fi

release="$APP_DIR/releases/$sha"
current="$APP_DIR/current"

log() { echo "[deploy] $*"; }

healthy() {
  if [[ "$DEPLOY_API" != "true" ]]; then
    [[ -f "$current/dist/index.html" ]]
    return
  fi
  for _ in $(seq 1 20); do
    if curl -fsS "http://127.0.0.1:$API_PORT/api/health" >/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}

# Atomic switch: rename a new symlink over the old one, then restart the API.
switch_to() {
  ln -sfn "$1" "$APP_DIR/current.tmp"
  mv -Tf "$APP_DIR/current.tmp" "$current"
  if [[ "$DEPLOY_API" == "true" ]]; then
    sudo -n systemctl restart "$SERVICE"
  fi
}

if [[ ! -d "$release" ]]; then
  echo "release $release not found on the server" >&2
  exit 1
fi
previous="$(readlink -f "$current" 2>/dev/null || true)"

case "$action" in
  activate)
    test -f "$release/dist/index.html" || { echo "release has no dist/index.html" >&2; exit 1; }

    if [[ "$DEPLOY_API" == "true" ]]; then
      test -f "$APP_DIR/shared/.env" || { echo "missing $APP_DIR/shared/.env" >&2; exit 1; }
      ln -sfn "$APP_DIR/shared/.env" "$release/server/.env"

      log "installing API dependencies"
      (cd "$release/server" && npm ci --omit=dev --no-audit --no-fund)

      log "backing up the database"
      (cd "$release/server" && npm run --silent backup -- \
        "$APP_DIR/shared/backups/pre-${sha:0:12}-$(date -u +%Y%m%dT%H%M%SZ).db")

      log "applying migrations"
      (cd "$release/server" && npm run --silent migrate)
    fi

    log "switching to $sha"
    switch_to "$release"
    if ! healthy; then
      echo "health check failed for $sha" >&2
      if [[ -n "$previous" && "$previous" != "$release" ]]; then
        echo "rolling back to $previous" >&2
        switch_to "$previous"
      fi
      exit 1
    fi

    log "pruning old releases and backups"
    active="$(readlink -f "$current")"
    { ls -1dt "$APP_DIR"/releases/*/ || true; } | tail -n +"$((KEEP_RELEASES + 1))" | while read -r dir; do
      [[ "$(readlink -f "$dir")" == "$active" ]] || rm -rf -- "$dir"
    done
    { ls -1t "$APP_DIR"/shared/backups/*.db 2>/dev/null || true; } | tail -n +"$((KEEP_BACKUPS + 1))" | xargs -r rm -f --
    ;;

  rollback)
    log "rolling back to $sha"
    switch_to "$release"
    healthy || { echo "health check failed after rollback" >&2; exit 1; }
    ;;

  *)
    echo "unknown action: $action" >&2
    exit 2
    ;;
esac

log "done: $(readlink -f "$current")"
