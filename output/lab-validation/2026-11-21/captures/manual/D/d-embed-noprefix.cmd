curl -s http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' \
  -d '{"model": "nomic", "input": "How many weeks of paid parental leave?"}' > qn.json
curl -s http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' \
  -d '{"model": "nomic", "input": "Parental leave: 16 weeks"}' > d1n.json
curl -s http://127.0.0.1:8081/v1/embeddings -H 'Content-Type: application/json' \
  -d '{"model": "nomic", "input": "Expense limit: 60 per day"}' > d2n.json
