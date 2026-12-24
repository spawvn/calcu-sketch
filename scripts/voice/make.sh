#!/bin/zsh
# make.sh <nl|en> [--core]: every step of docs/VOICE.md after the list of lines, for one language.
# Run it from the folder that holds the Python environment (.venv-mlx), the list (lines-<lang>.json)
# and the clips. It can be stopped and started again: what is made is not made twice.
set -u
lang=$1
only=${2:-}
here=${0:A:h}
py=.venv-mlx/bin/python
cap=${VOX_CAP_MB:-8000}

$here/capped.sh $cap $py $here/render.py lines-$lang.json clips $only || exit 1
$here/capped.sh $cap $py $here/check.py lines-$lang.json clips || exit 1
# what came out wrong is made again with another seed, and listened to again, up to four more times
for round in 1 2 3 4; do
  [[ $(grep -c '"id"' clips/$lang/redo.json) == 0 ]] && break
  $here/capped.sh $cap $py $here/render.py lines-$lang.json clips --redo clips/$lang/redo.json || exit 1
  $here/capped.sh $cap $py $here/check.py lines-$lang.json clips || exit 1
done
echo "make.sh: $lang is rendered and checked"
