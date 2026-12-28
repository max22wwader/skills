#!/usr/bin/env bash
# Publica os arquivos ja testados, a partir da pasta deles.
set -euo pipefail
F="Aetherion-Soulknight.exe Aetherion-Soulknight-Setup.exe Aetherion-Soulknight-Portable.zip LEIA-ME.txt"
for f in $F; do test -s "$f"; done
sha256sum $F | tee SHA256SUMS.txt
export GH_REPO="$GITHUB_REPOSITORY"
{ sed '1s/^\xEF\xBB\xBF//' LEIA-ME.txt; printf '\nSHA-256\n'; cat SHA256SUMS.txt; } > notas.txt
if [[ "$GITHUB_REF" == refs/tags/* ]]; then
  # tag criada a mao: a Release pode ja existir
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --verify-tag --title "Aetherion Soulknight ${TAG#v}" --notes ''
  [ -n "$(gh release view "$TAG" --json body --jq .body)" ] || gh release edit "$TAG" --notes-file notas.txt
  gh release upload "$TAG" $F SHA256SUMS.txt --clobber
else
  # nunca troca os arquivos de uma versao ja publicada
  if gh release view "$TAG" >/dev/null 2>&1; then echo "$TAG foi publicada enquanto os testes rodavam; nada a fazer"; exit 0; fi
  gh release create "$TAG" $F SHA256SUMS.txt --target "$GITHUB_SHA" --title "Aetherion Soulknight ${TAG#v}" --notes-file notas.txt --latest
fi
