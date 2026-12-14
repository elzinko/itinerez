#!/bin/sh
# Lancé par Vercel à chaque déploiement : écrit app/version.json (commit, branche, environnement).
# L'appli le lit pour afficher sa version et la joindre aux signalements de bugs.
set -e
cat > app/version.json <<JSON
{"commit":"${VERCEL_GIT_COMMIT_SHA:-local}","branche":"${VERCEL_GIT_COMMIT_REF:-local}","env":"${VERCEL_ENV:-local}","message":$(printf '%s' "${VERCEL_GIT_COMMIT_MESSAGE:-}" | head -n1 | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()[:200]))' 2>/dev/null || echo '""'),"deploiement":"${VERCEL_URL:-}","le":"$(date -u +%Y-%m-%dT%H:%M:%SZ)"}
JSON
cat app/version.json
