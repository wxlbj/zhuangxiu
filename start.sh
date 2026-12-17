#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f dist/index.html ]]; then
  echo "[错误] 未找到 dist/index.html，请先执行：pnpm install && pnpm build" >&2
  exit 1
fi

export NODE_ENV=production
export PORT="${PORT:-3000}"
exec node --env-file-if-exists=.env server/index.js --prod
