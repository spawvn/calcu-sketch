#!/bin/zsh
# capped.sh <cap in MB> <command...>: runs the command and stops it if its memory goes over the cap.
cap=$1; shift
"$@" &
pid=$!
peak=0
while kill -0 $pid 2>/dev/null; do
  raw=$(top -l 1 -pid $pid -stats mem 2>/dev/null | tail -1 | tr -d '+- ')
  num=${raw%[KMG]}
  case "$raw" in
    *G) mb=$(( ${num%.*} * 1024 + 0 ));;
    *M) mb=${num%.*};;
    *K) mb=0;;
    *) mb=0;;
  esac
  (( mb > peak )) && peak=$mb
  if (( mb > cap )); then
    kill $pid 2>/dev/null
    echo "STOPPED: memory $mb MB went over the cap of $cap MB"
    wait $pid 2>/dev/null
    exit 9
  fi
  sleep 2
done
wait $pid
code=$?
echo "highest memory seen: $peak MB (cap $cap MB)"
exit $code
