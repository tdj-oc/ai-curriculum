curl -s -w '\nstatus %{http_code}\n' http://127.0.0.1:8090/v1/chat/completions \
  -H "Authorization: Bearer $KEY_ALICE" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"What is the refund window?"}],"max_tokens":500}'
