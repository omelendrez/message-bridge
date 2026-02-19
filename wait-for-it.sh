#!/bin/sh
#   Use this script to test if a given TCP host/port are available

WAITFORIT_HOST=$1
WAITFORIT_PORT=$2
shift 2
cmd="$@"

echo "⏳ Waiting for $WAITFORIT_HOST:$WAITFORIT_PORT..."

while ! nc -z "$WAITFORIT_HOST" "$WAITFORIT_PORT"; do
  sleep 1
done

echo "✅ $WAITFORIT_HOST:$WAITFORIT_PORT is available. Running command: $cmd"
exec $cmd
