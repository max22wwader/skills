#!/usr/bin/env bash
# Decide o que o workflow faz: testar, e publicar so versao nova na main ou tag v* criada a mao.
set -euo pipefail
v=$(node -p "require('./desktop/package.json').version"); tag="v$v"; testar=true; publicar=false
[[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "versao invalida: $v" >&2; exit 1; }
case "$GITHUB_REF" in
  refs/tags/*)
    [ "$GITHUB_REF" = "refs/tags/$tag" ] || { echo "a tag $GITHUB_REF nao combina com a versao $v" >&2; exit 1; }
    publicar=true ;;
  refs/heads/main)
    if [ "$GITHUB_EVENT_NAME" = push ]; then
      # matching-refs devolve lista vazia se a tag nao existe; um erro da API interrompe em vez de publicar
      achou=$(gh api "repos/$GITHUB_REPOSITORY/git/matching-refs/tags/$tag" --jq ".[] | select(.ref == \"refs/tags/$tag\") | .ref")
      if [ -n "$achou" ]; then testar=false; else publicar=true; fi
    fi ;;
esac
echo "$tag: testar=$testar publicar=$publicar" >&2
printf 'tag=%s\ntestar=%s\npublicar=%s\n' "$tag" "$testar" "$publicar"
