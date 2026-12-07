#!/usr/bin/env bash
# Gera os arquivos de referência (golden) rodando as funções do site PHP no contêiner docker-web-1.
#   bash tests/golden/generate.sh [nome...]   (sem nome: todos)
# Requer o Docker do pacote PHP no ar. Os JSON gerados são commitados; os testes só os leem.
set -euo pipefail
cd "$(dirname "$0")"
names=("$@")
[ ${#names[@]} -eq 0 ] && names=($(ls php | sed 's/\.php$//'))
for n in "${names[@]}"; do
  docker exec -i docker-web-1 php < "php/$n.php" > "$n.json"
  echo "golden: $n.json ($(wc -c < "$n.json") bytes)"
done
