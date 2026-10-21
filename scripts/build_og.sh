#!/bin/sh
# Renders design/og.svg to public/og.png (1200x630, 16-colour palette PNG, a few KB). Needs rsvg-convert and ImageMagick.
set -e
cd "$(dirname "$0")/.."
rsvg-convert -w 1200 -h 630 design/og.svg | magick png:- -colors 16 -strip PNG8:public/og.png
ls -l public/og.png
