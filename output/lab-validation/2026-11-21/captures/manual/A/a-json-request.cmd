curl --silent --show-error http://127.0.0.1:8080/v1/chat/completions \
  -H "Content-Type: application/json" -o reply.json \
  -d '{"model":"/models/qwen2.5-coder-7b-instruct-q4_k_m.gguf","messages":[{"role":"user","content":"Return only this JSON: {\"sessions\":3,\"totalMinutes\":75}"}],"max_tokens":40,"temperature":0}'
