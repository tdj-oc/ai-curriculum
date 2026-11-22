curl --silent --show-error http://127.0.0.1:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -w "\nstatus %{http_code}\n" \
  -d '{"model":"/models/qwen2.5-coder-7b-instruct-q4_k_m.gguf","messages":[{"role":"user","content":"Count from 1 to 50, separated by commas."}],"max_tokens":8}'
