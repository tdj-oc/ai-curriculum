seq 1 64 | xargs -P 1 -I{} ./one.sh > run-c1.txt
sort -n run-c1.txt | awk '$2!=200{bad++} {t[NR]=$1} END{printf "n=%d p50=%s p95=%s max=%s non200=%d\n", NR, t[int((NR*50+99)/100)], t[int((NR*95+99)/100)], t[NR], bad}'
