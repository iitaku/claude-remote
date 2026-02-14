#!/bin/bash
BRIDGE_URL="${CLAUDE_BRIDGE_URL:-http://localhost:3939}"
INPUT=$(cat)
HOOK_TYPE="${CLAUDE_HOOK_EVENT:-unknown}"
PROJECT=$(basename "${CLAUDE_PROJECT_DIR:-$(pwd)}")

# バックグラウンドでHTTP POST — TUIを一切ブロックしない
(curl -s -X POST "${BRIDGE_URL}/hook" \
  -H "Content-Type: application/json" \
  -d "{
    \"hook_type\": \"${HOOK_TYPE}\",
    \"project\": \"${PROJECT}\",
    \"data\": ${INPUT}
  }" \
  --connect-timeout 2 \
  --max-time 10 &>/dev/null || true) &

exit 0
