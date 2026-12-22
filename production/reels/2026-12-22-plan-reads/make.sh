#!/usr/bin/env bash
# One plan read, one variant, end to end:  bash make.sh power-a B
#   build.py (index.html from the words and reads.json) -> render -> phone copy
set -euo pipefail
cd "$(dirname "$0")"
R="$1"; V="$2"
PY=$(command -v python3 || command -v python)
SLUG=$(basename "$PWD")
OUT="../../../media/$SLUG/read-$R-$V.mp4"
"$PY" -P build.py "$R" "$V"
mkdir -p "$(dirname "$OUT")"
npx --yes hyperframes@0.8.147 render -q high -w 4 -o "$OUT" 2>&1 | grep -v "^\s*$" | tail -12
test -s "$OUT"
ffmpeg -v error -y -i "$OUT" -c:v libx264 -crf 19 -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${OUT%.mp4}-phone.mp4"
echo "done: $OUT (+ -phone.mp4)"
