#!/usr/bin/env bash
set -euo pipefail

QUOTE_ID="${1:-kp-sever}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PNG="$ROOT/public/quotes/${QUOTE_ID}.png"
MODEL="${INKLING_MODEL:-thinkingmachines/Inkling-2-Mini:peft:65536:free}"
BASE_URL="${TINKER_BASE_URL:-https://tinker.thinkingmachines.dev/services/tinker-prod/oai/api/v1}"

if [[ -z "${TINKER_API_KEY:-}" ]]; then
  echo "Set TINKER_API_KEY first" >&2
  exit 1
fi

if [[ ! -f "$PNG" ]]; then
  echo "Missing $PNG — run: bun run generate-scans" >&2
  exit 1
fi

B64="$(base64 -w0 "$PNG")"

curl -sS "${BASE_URL}/chat/completions" \
  -H "Authorization: Bearer ${TINKER_API_KEY}" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "${MODEL}",
  "max_completion_tokens": 4096,
  "reasoning_effort": "low",
  "messages": [
    {
      "role": "system",
      "content": "Ты извлекаешь табличную часть коммерческого предложения. Отвечай только валидным JSON."
    },
    {
      "role": "user",
      "content": [
        {
          "type": "image_url",
          "image_url": { "url": "data:image/png;base64,${B64}" }
        },
        {
          "type": "text",
          "text": "Извлеки позиции КП в JSON со строками lines (lineNo, itemName, unit, volume, unitPriceRub, amountRub). quoteId: ${QUOTE_ID}"
        }
      ]
    }
  ]
}
EOF
echo