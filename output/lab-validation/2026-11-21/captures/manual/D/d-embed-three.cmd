curl -s http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' \
  -d '{"model": "nomic", "input": "search_query: How many weeks of paid parental leave?"}' > q.json
curl -s http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' \
  -d '{"model": "nomic", "input": "search_document: Parental leave: 16 weeks"}' > d1.json
curl -s http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' \
  -d '{"model": "nomic", "input": "search_document: Expense limit: 60 per day"}' > d2.json
head -c 150 q.json
