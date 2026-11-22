export LOCAL_API_KEY="$(cat keys.txt)"
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/v1/chat/completions \
  -H "Authorization: Bearer $LOCAL_API_KEY" -H "Content-Type: application/json" \
  -d '{"model":"local-7b","messages":[{"role":"user","content":"Reply with one word: ready"}],"max_tokens":8}'
curl -s http://127.0.0.1:8080/v1/chat/completions -H "Content-Type: application/json" \
  -d '{"model":"local-7b","messages":[{"role":"user","content":"hi"}],"max_tokens":8}'
