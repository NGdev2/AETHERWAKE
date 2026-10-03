#!/bin/sh
# Concatenate sources into a single self-contained page.
cd "$(dirname "$0")"
cat src/00_head.html src/0[1-9]_*.js src/99_tail.html > artifact.html
{ printf '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'; cat artifact.html; printf '</html>\n'; } > index.html
wc -c index.html
