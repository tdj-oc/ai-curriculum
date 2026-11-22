#!/usr/bin/env bash
# Added probe: status code of each route. PROBE_KEY (optional) is sent as a bearer token. Arg 1: port (default 8080).
port="${1:-8080}"; H=()
[ -n "${PROBE_KEY:-}" ] && H=(-H "Authorization: Bearer $PROBE_KEY")
for r in /health /v1/health /v1/models /models /props /slots /metrics /api/tags /; do
  printf 'GET %s %s\n' "$r" "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" "http://127.0.0.1:$port$r")"
done
printf 'POST /tokenize %s\n' "$(curl -s -o /dev/null -w '%{http_code}' -X POST "${H[@]}" -H 'Content-Type: application/json' -d '{"content":"hi"}' "http://127.0.0.1:$port/tokenize")"
printf 'POST /v1/chat/completions %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" -H 'Content-Type: application/json' -d '{"messages":[{"role":"user","content":"hi"}],"max_tokens":4}' "http://127.0.0.1:$port/v1/chat/completions")"
