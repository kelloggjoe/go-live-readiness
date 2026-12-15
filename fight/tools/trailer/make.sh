#!/usr/bin/env bash
# Films and assembles the Open Palm trailer from in-game footage.
# usage: tools/trailer/make.sh <workDir> [out.mp4]
# Needs Node with Playwright (Chromium), ffmpeg and python3 (for the static server).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
fight="$(cd "$here/../.." && pwd)"
work="${1:?work dir}"
out="${2:-$fight/media/open-palm-trailer.mp4}"
mkdir -p "$work"

if ! curl -s -o /dev/null http://localhost:8765/index.html; then
  (cd "$fight" && python3 -m http.server 8765 >/dev/null 2>&1 &)
  sleep 1
fi

node "$here/capture.js" "$work/shots" --workers "${WORKERS:-4}"
node "$here/score.js" "$work/shots" "$work/score.wav"

# lay the shots end to end as one numbered image sequence
rm -rf "$work/seq" && mkdir -p "$work/seq"
n=0
for shot in $(node -e "console.log(require('$work/shots/order.json').join(' '))"); do
  for f in $(ls "$work/shots/$shot"/*.jpg | sort); do
    ln -s "$f" "$work/seq/$(printf '%05d' $n).jpg"
    n=$((n + 1))
  done
done
echo "frames: $n"

ffmpeg -y -v error -framerate 60 -i "$work/seq/%05d.jpg" -i "$work/score.wav" \
  -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 192k -shortest "$out"
echo "wrote $out"
