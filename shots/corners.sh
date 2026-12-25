#!/usr/bin/env bash
# corners.sh <radius> <picture.webp>...   makes what lies outside a window's rounded border clear, in place.
# <radius> is the border's radius in pixels of the page (a dialog of the apps: 14); the pictures are at scale 2.
# Only for a picture that is cut exactly at the window's border, and once for each picture.
# It saves the picture without loss and at quality 92, and keeps the smaller file: a picture with a photo or a plot
# would get up to five times heavier without loss.
set -euo pipefail
r=$(($1 * 2 + 2)); shift   # two pixels more, or a thin dark line stays along the curve
for f in "$@"; do
  s=$(magick identify -format '%w %h' "$f"); w=${s% *} h=${s#* }
  cut=("$f" "(" -size "${w}x${h}" xc:black -fill white -draw "roundrectangle 0,0 $((w - 1)),$((h - 1)) $r,$r" ")"
    -alpha off -compose CopyOpacity -composite)
  nice magick "${cut[@]}" -define webp:lossless=true "$f.a.webp"
  nice magick "${cut[@]}" -quality 92 -define webp:lossless=false -define webp:alpha-quality=100 -define webp:method=6 "$f.b.webp"
  if [ "$(stat -c %s "$f.a.webp")" -le "$(stat -c %s "$f.b.webp")" ]; then mv "$f.a.webp" "$f"; else mv "$f.b.webp" "$f"; fi
  rm -f "$f.a.webp" "$f.b.webp"
done
