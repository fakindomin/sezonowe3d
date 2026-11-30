#!/bin/sh
# Buduje moduł „na wymiar” w repozytorium modelowanie3d i kopiuje go do na-wymiar/model3d.js.
# Użycie: npm run model3d -- [ścieżka do modelowanie3d, domyślnie ../modelowanie3d]
set -e
src="${1:-../modelowanie3d}"
here="$(cd "$(dirname "$0")/.." && pwd)"
(cd "$src" && npm run build:lite)
cp "$src/dist-lite/model3d.js" "$here/na-wymiar/model3d.js"
echo "na-wymiar/model3d.js zaktualizowany z $src"
