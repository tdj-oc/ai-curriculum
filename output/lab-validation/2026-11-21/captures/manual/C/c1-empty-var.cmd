EMPTY=""
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/v1/chat/completions -H "Authorization: Bearer $EMPTY" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"hi"}],"max_tokens":8}'
