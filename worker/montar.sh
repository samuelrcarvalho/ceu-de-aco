#!/bin/sh
# Monta worker/dist/ com os arquivos que vão para o ar. A pasta é gerada: é apagada e refeita a cada vez.
# Uso: worker/montar.sh [pasta de saída]  (os testes montam a cópia deles em outra pasta)
set -e
raiz=$(cd "$(dirname "$0")/.." && pwd)
saida=$raiz/worker/dist
if [ -n "$1" ]; then saida=$1; else rm -rf "$raiz/worker/dist"; fi
mkdir -p "$saida"
cp "$raiz/index.html" "$saida/"
cp -R "$raiz/f22" "$raiz/gbu32" "$saida/"
printf '%s\n' '<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Página não encontrada</title><p>Página não encontrada. <a href="/">Voltar ao jogo</a></p></html>' > "$saida/404.html"
