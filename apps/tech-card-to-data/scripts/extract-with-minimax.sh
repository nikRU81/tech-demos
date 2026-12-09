#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${MINIMAX_API_KEY:-}" ]]; then
  echo "Задайте MINIMAX_API_KEY" >&2
  exit 1
fi
CARD_ID="${1:-ok-flange-005}"
curl -sS -X POST "http://localhost:3000/api/extract" \
  -H "Content-Type: application/json" \
  -d "{\"cardId\":\"$CARD_ID\"}" | bun -e 'const j=await Bun.stdin.json(); console.log(JSON.stringify(j,null,2))'