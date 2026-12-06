#!/bin/sh
# Rebuilds every Blender-scripted model. Set BLENDER to use a different install.
set -e
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
for f in tools/blender/*.py; do
  n=$(basename "$f" .py)
  [ "$n" = lib ] && continue
  "$BLENDER" -b --factory-startup --python-exit-code 1 -P "$f" -- "assets/models/$n.glb" | grep '^MODEL'
done
