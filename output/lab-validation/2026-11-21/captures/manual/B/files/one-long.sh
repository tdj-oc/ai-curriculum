#!/bin/sh
curl -s -o /dev/null -w '%{time_total} %{http_code}\n' http://127.0.0.1:8080/v1/chat/completions -H "Content-Type: application/json" -d @long.json
