curl --silent --show-error http://127.0.0.1:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -w "\nstatus %{http_code}\n" \
  -d '{"model":"no-such-model","messages":[{"role":"user","content":"Reply with only: ok"}],"max_tokens":8}'
