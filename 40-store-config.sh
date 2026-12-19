#!/bin/sh
# Builds nginx.conf + runtime-config.js from environment variables at container start.
#   API_UPSTREAM   base URL of the bot server, e.g. https://my-bot.up.railway.app   (enables live mode)
#   PORT           port to listen on (Railway sets it); default 80
set -e
PORT="${PORT:-80}"
TEMPLATE=/etc/nginx/store.conf.template
OUT=/etc/nginx/conf.d/default.conf
RT=/usr/share/nginx/html/assets/js/runtime-config.js

if [ -n "$API_UPSTREAM" ]; then
  UP="${API_UPSTREAM%/}"
  HOST="$(printf '%s' "$UP" | sed -E 's#^https?://([^/]+).*#\1#')"
  PROXY="    location /api/ {
        proxy_pass ${UP}/api/;
        proxy_http_version 1.1;
        proxy_ssl_server_name on;
        proxy_set_header Host ${HOST};
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Authorization \$http_authorization;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
        proxy_request_buffering on;
    }"
  printf 'window.STORE_RUNTIME = { apiBaseUrl: "/api" };\n' > "$RT"
else
  PROXY="    # API_UPSTREAM not set: demo mode (no backend)"
  printf 'window.STORE_RUNTIME = {};\n' > "$RT"
fi

# build the final config (awk keeps the multi-line proxy block intact)
awk -v port="$PORT" -v proxy="$PROXY" '{ gsub(/__PORT__/, port); if ($0 == "__API_PROXY__") print proxy; else print }' "$TEMPLATE" > "$OUT"
echo "[store] listening on :$PORT, api upstream: ${API_UPSTREAM:-<none, demo mode>}"
