#!/bin/sh
# Testes sem Playwright: Chrome instalado, sem tela, comandado pelo protocolo DevTools (Node, sem dependências).
#   tests/kit/run.sh eval <arquivo.js> [captura.png]   roda a expressão JS na página (laço parado: use __game.step); RENDER=1 desenha os quadros
#   tests/kit/run.sh replay                            teste do replay (tem de dar firstDiff -1 e bad* false)
#   tests/kit/run.sh bench "<parâmetros>" [captura.png]  modo de medição, ex.: "bench=1&t=20&sync=1&max=1"
# KIT_PORT (padrão 8765) escolhe as portas (servidor = KIT_PORT, Chrome = KIT_PORT+1): use um valor próprio se houver outro teste rodando ao mesmo tempo.
# KIT_SIZE (padrão 1280,720) é o tamanho da janela.
cd "$(dirname "$0")/../.." || exit 1
P=${KIT_PORT:-8765}; export KIT_PORT=$P
sed -e 's#https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js#tests/vendor/three.min.js#' -e 's#https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js#tests/vendor/GLTFLoader.js#' index.html > test.html
D=$(mktemp -d)
python3 -c "
import re,sys
s=open('test.html',encoding='utf-8').read()
open(sys.argv[1]+'/chk.js','w').write(max(re.findall(r'<script>(.*?)</script>',s,re.S),key=len))" "$D"
node --check "$D/chk.js" || { echo "ERRO DE SINTAXE"; exit 1; }
echo SINTAXE_OK
python3 -m http.server $P >/dev/null 2>&1 & HPID=$!
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=$((P+1)) --user-data-dir="$D/chrome" --window-size=${KIT_SIZE:-1280,720} --hide-scrollbars about:blank >/dev/null 2>&1 & CPID=$!
sleep 4
case "$1" in
  eval) SHOT=$3 node tests/kit/cdp.js "$2";;
  replay) node tests/kit/cdp.js tests/kit/replay.js;;
  bench) node tests/kit/bench.js "http://127.0.0.1:$P/test.html?$2" $3;;
  *) echo "uso: run.sh eval|replay|bench";;
esac
kill $CPID $HPID 2>/dev/null
