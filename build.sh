#!/bin/sh
# Concatenate sources into a single self-contained page.
cd "$(dirname "$0")"
cat src/00_head.html src/01_core.js src/02_render.js src/03_nature.js src/04_world.js src/05_actors.js src/06_gameplay.js \
    src/07_ui.js src/07b_bliss.js src/07c_craft.js src/07d_guide.js src/07e_devpanel.js src/07f_limbo.js src/07g_ancient.js src/07h_storm.js src/08_main.js src/09_trailer.js src/99_tail.html > artifact.html
{ printf '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'; cat artifact.html; printf '</html>\n'; } > index.html
wc -c index.html
