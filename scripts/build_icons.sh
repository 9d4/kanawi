#!/bin/sh
# Renders design/icon*.svg to the PNG icons in public/ (install and home-screen icons). Needs rsvg-convert and ImageMagick.
set -e
cd "$(dirname "$0")/.."
render() { rsvg-convert -w "$2" -h "$2" "design/$1.svg" | magick png:- -colors 16 -strip "PNG8:public/$3.png"; }
render icon 192 icon-192
render icon 512 icon-512
render icon-maskable 512 icon-maskable-512
render icon-maskable 180 apple-touch-icon
ls -l public/*.png
