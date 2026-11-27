#!/bin/sh
# If BACKEND_URL or BACKEND_HOSTPORT is set (Render, Fly, a VPS…), render the templated config;
# otherwise keep the docker-compose one (upstream "backend:8080").
set -e
if [ -z "$BACKEND_URL" ] && [ -n "$BACKEND_HOSTPORT" ]; then
  BACKEND_URL="http://$BACKEND_HOSTPORT"
fi
if [ -n "$BACKEND_URL" ]; then
  BACKEND_URL="${BACKEND_URL%/}"
  # Host name of the API (no scheme, no path), sent as the Host header so the API's load balancer routes correctly.
  BACKEND_HOST=$(echo "$BACKEND_URL" | sed -E 's#^[a-z]+://##; s#/.*$##')
  export BACKEND_URL BACKEND_HOST PORT
  envsubst '${PORT} ${BACKEND_URL} ${BACKEND_HOST}' < /etc/nginx/templates-render/default.conf.template > /etc/nginx/conf.d/default.conf
  echo "goielts: proxying API to $BACKEND_URL on port $PORT"
fi
