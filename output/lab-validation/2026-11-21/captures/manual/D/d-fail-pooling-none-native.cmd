curl -s -w "\nstatus %{http_code}\n" http://127.0.0.1:8081/embedding -H 'Content-Type: application/json' -d '{"content": "search_query: hello"}' | head -c 300
