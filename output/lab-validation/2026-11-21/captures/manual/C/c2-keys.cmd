for K in "$KEY_ALICE" "$KEY_BOB" "$KEY_ALICE,$KEY_BOB" "wrong"; do
  curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/v1/chat/completions -H "Authorization: Bearer $K" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"hi"}],"max_tokens":4}'
done
