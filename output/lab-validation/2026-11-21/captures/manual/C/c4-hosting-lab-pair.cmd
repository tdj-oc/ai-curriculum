curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/v1/models
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/v1/models -H "Authorization: Bearer $LLAMA_API_KEY"
