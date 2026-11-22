curl -si http://127.0.0.1:8080/v1/models -H 'Origin: https://example.invalid' -H "Authorization: Bearer $(cat ./lab/tmp-C.N68muv/keys/keys.txt)"
