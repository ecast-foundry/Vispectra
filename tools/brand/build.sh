#!/bin/sh
# Builds every logo file from the masters in assets/brand/:
#   vispectra-logo.svg        the mark ("la rendija") and the name
#   vispectra-mark-small.svg  the mark simplified for 16-32 px (favicon)
# Needs Inkscape 1.x and the Archivo font installed (or FONTCONFIG_FILE
# pointing at a fontconfig file that includes it).
#
#   sh tools/brand/build.sh
#
# Edit the masters in Inkscape, then run this again.
set -eu
cd "$(dirname "$0")/../.."
SRC=assets/brand/vispectra-logo.svg
SMALL=assets/brand/vispectra-mark-small.svg
OUT=assets/brand

fc-list | grep -qi "Archivo" || { echo "Archivo is not installed: text would fall back to another font." >&2; exit 1; }

# For dark grounds: ink becomes chart white; the slit stays gold
dark() {
  sed -e '/id="dots"/s/#14202B/#F4F5F2/' \
      -e '/id="peak"/,/\/>/s/#14202B/#F4F5F2/' \
      -e '/id="wordmark"/,/<\/text>/s/#14202B/#F4F5F2/' "$1"
}
dark "$SRC" > "$OUT/.dark.tmp.svg"

# Lockups (mark + name) and the mark alone, text turned into paths:
# they look the same everywhere, with or without the font.
inkscape "$SRC" --export-text-to-path --export-plain-svg --export-filename="$OUT/vispectra-logo-paths.svg"
inkscape "$OUT/.dark.tmp.svg" --export-text-to-path --export-plain-svg --export-filename="$OUT/vispectra-logo-paths-dark.svg"
inkscape "$SRC" --export-id=mark --export-id-only --export-plain-svg --export-filename="$OUT/vispectra-mark.svg"
inkscape "$OUT/.dark.tmp.svg" --export-id=mark --export-id-only --export-plain-svg --export-filename="$OUT/vispectra-mark-dark.svg"

# Rasters: large sizes from the full mark, small ones from the simple one
for size in 512 192 180; do
  inkscape "$SRC" --export-id=mark --export-id-only --export-type=png -w "$size" -h "$size" --export-filename="$OUT/vispectra-mark-$size.png"
done
for size in 32 16; do
  inkscape "$SMALL" --export-type=png -w "$size" -h "$size" --export-filename="$OUT/vispectra-mark-$size.png"
done
inkscape "$SRC" --export-text-to-path --export-type=png -h 256 --export-filename="$OUT/vispectra-logo-256h.png"
inkscape "$OUT/.dark.tmp.svg" --export-text-to-path --export-type=png -h 256 --export-background="#14202B" --export-filename="$OUT/vispectra-logo-256h-dark.png"
rm -f "$OUT/.dark.tmp.svg"

# The page's icon: the small mark (it follows the browser's theme), plus a PNG
cp "$SMALL" favicon.svg
cp "$OUT/vispectra-mark-32.png" favicon.png
echo "done: $(ls "$OUT" | wc -l) files in $OUT, favicon.svg, favicon.png"
