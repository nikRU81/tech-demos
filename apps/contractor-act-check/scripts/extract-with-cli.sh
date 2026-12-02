#!/usr/bin/env bash
# Пример live-извлечения таблицы КС-2 через Moonshot/Kimi Vision API (OpenAI-compatible).
# Docs: https://platform.kimi.ai/docs/guide/use-kimi-vision-model
set -euo pipefail

ACT_IMAGE="${1:-public/acts/act-2026-03.png}"
ACT_ID="${2:-act-2026-03}"
MODEL="${KIMI_MODEL:-kimi-k3.1-pro}"
BASE_URL="${MOONSHOT_BASE_URL:-https://api.moonshot.ai/v1}"

if [[ -z "${MOONSHOT_API_KEY:-}" ]]; then
  echo "Задайте MOONSHOT_API_KEY" >&2
  exit 1
fi

if [[ ! -f "${ACT_IMAGE}" ]]; then
  echo "Файл не найден: ${ACT_IMAGE}" >&2
  exit 1
fi

MIME="image/png"
case "${ACT_IMAGE,,}" in
  *.jpg|*.jpeg) MIME="image/jpeg" ;;
  *.webp) MIME="image/webp" ;;
esac

B64="$(base64 -w0 "${ACT_IMAGE}" 2>/dev/null || base64 "${ACT_IMAGE}" | tr -d '\n')"
DATA_URL="data:${MIME};base64,${B64}"

PROMPT="Извлеки табличную часть акта КС-2. Верни только JSON. actId=${ACT_ID}."

curl -sS "${BASE_URL%/}/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${MOONSHOT_API_KEY}" \
  -d "$(jq -n \
    --arg model "${MODEL}" \
    --arg prompt "${PROMPT}" \
    --arg url "${DATA_URL}" \
    '{
      model: $model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Отвечай только валидным JSON." },
        {
          role: "user",
          content: [
            { type: "image_url", image_url: { url: $url } },
            { type: "text", text: $prompt }
          ]
        }
      ]
    }')" \
  | jq -r '.choices[0].message.content'