curl --silent --show-error http://127.0.0.1:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -w "\nstatus %{http_code}, total %{time_total}s\n" \
  -d '{"model":"/models/qwen2.5-coder-7b-instruct-q4_k_m.gguf","messages":[{"role":"user","content":"Reply with only: ok"}],"max_tokens":8}'
