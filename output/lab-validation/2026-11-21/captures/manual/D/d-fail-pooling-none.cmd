curl -s -w "\nstatus %{http_code}\n" http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' -d '{"model": "nomic", "input": "search_query: hello"}'
