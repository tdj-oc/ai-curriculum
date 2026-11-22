curl -s -o /dev/null -w %{http_code} --max-time 3 http://127.0.0.1:8080/health 
