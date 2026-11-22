#!/bin/sh
curl -s -o /dev/null -w '%{time_total} %{http_code}\n' \
  http://127.0.0.1:47367/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"local-7b","messages":[{"role":"user","content":"Count from one to forty in words."}],"max_tokens":64}'
