curl -s -w '\nstatus %{http_code}\n' http://127.0.0.1:8090/v1/chat/completions \
  -H "Authorization: Bearer $KEY_ALICE" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"Write a 600-word story about a lighthouse keeper."}],"max_tokens":500,"temperature":0}'
