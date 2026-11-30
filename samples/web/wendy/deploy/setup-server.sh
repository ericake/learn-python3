#!/usr/bin/env bash
# Install / update wendy's world on an Ubuntu or Debian VPS and serve it at http://<server>/v1/
#
# Run from your own computer (it has the SSH key):
#   curl -fsSL https://raw.githubusercontent.com/ericake/learn-python3/claude/brave-brown-a8nhgj/samples/web/wendy/deploy/setup-server.sh | ssh root@167.172.70.169 bash
#
# If another app already listens on port 80 (on this server: the sudoku sync
# server in /opt/sudoku), it is moved to an internal port and nginx forwards
# everything except /v1/ to it, so its URLs keep working.
#
# Safe to run again: it updates the code and keeps the saved data in /opt/wendy/data.
set -euo pipefail

REPO=ericake/learn-python3
BRANCH=${BRANCH:-claude/brave-brown-a8nhgj}
DIR=/opt/wendy
PORT=8001
SNIPPET=/etc/nginx/snippets/wendy-v1.conf
OLD_APP=${OLD_APP:-/opt/sudoku/sudoku_sync.py}
OLD_SERVICE=${OLD_SERVICE:-sudoku}
OLD_PORT=8002

[ "$(id -u)" = 0 ] || { echo "Please run as root (ssh root@...) or with sudo."; exit 1; }

port80() { ss -ltnp | grep -E ':80\b' || true; }

# --------------------------------------------------------------- 1. free port 80
if [ -f "$OLD_APP" ] && port80 | grep -q python3; then
  echo "==> Moving $OLD_APP from port 80 to $OLD_PORT"
  # exactly one non-comment line may mention 80 (e.g. PORT = 80, or ("", 80)); otherwise stop untouched
  HITS=$(grep -nE '(^|[^0-9.])80([^0-9.]|$)' "$OLD_APP" | grep -vE '^[0-9]+:\s*#' || true)
  if [ "$(printf '%s\n' "$HITS" | grep -c .)" != 1 ]; then
    echo "!!  Could not tell which line of $OLD_APP sets port 80. Nothing was changed."
    echo "    Lines mentioning 80:"
    printf '%s\n' "$HITS"
    echo "    Paste these lines to Claude to finish the setup."
    exit 1
  fi
  LINE=${HITS%%:*}
  BACKUP="$OLD_APP.bak.$(date +%s)"
  cp "$OLD_APP" "$BACKUP"
  sed -i -E "${LINE}s/(^|[^0-9.])80([^0-9.]|\$)/\\1$OLD_PORT\\2/" "$OLD_APP"
  echo "    line $LINE is now: $(sed -n "${LINE}p" "$OLD_APP" | sed 's/^[[:space:]]*//')"
  systemctl restart "$OLD_SERVICE"
  for _ in $(seq 1 10); do ss -ltn | grep -qE ":$OLD_PORT\b" && break; sleep 1; done
  if ! ss -ltn | grep -qE ":$OLD_PORT\b"; then
    echo "!!  $OLD_SERVICE did not come back on port $OLD_PORT. Restoring the backup."
    cp "$BACKUP" "$OLD_APP"
    systemctl restart "$OLD_SERVICE"
    exit 1
  fi
  echo "    backup: $BACKUP"
fi
ROOT_UPSTREAM=""
if [ -f "$OLD_APP" ] && grep -qE "(^|[^0-9])$OLD_PORT([^0-9]|\$)" "$OLD_APP"; then
  ROOT_UPSTREAM="http://127.0.0.1:$OLD_PORT"
fi
if port80 | grep -vq nginx; then
  echo "!!  Something other than nginx still uses port 80:"
  port80
  exit 1
fi

# --------------------------------------------------------------- 2. packages
echo "==> Installing packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq python3 python3-venv nginx curl tar >/dev/null

# --------------------------------------------------------------- 3. code
echo "==> Downloading code ($BRANCH)"
TMP=$(mktemp -d)
curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" | tar -xz -C "$TMP"
SRC=$(find "$TMP" -maxdepth 4 -type d -path '*/samples/web/wendy' | head -n1)
[ -n "$SRC" ] || { echo "Could not find samples/web/wendy in the download."; exit 1; }
mkdir -p "$DIR/data"
rm -rf "$DIR/www"
cp -r "$SRC/www" "$DIR/www"
cp "$SRC/app.py" "$DIR/app.py"
rm -rf "$TMP"

echo "==> Python environment"
[ -x "$DIR/venv/bin/python" ] || python3 -m venv "$DIR/venv"
"$DIR/venv/bin/pip" install -q --upgrade flask gunicorn

id wendy >/dev/null 2>&1 || useradd --system --home "$DIR" --shell /usr/sbin/nologin wendy
chown -R wendy:wendy "$DIR/data"

# --------------------------------------------------------------- 4. service
echo "==> systemd service"
cat > /etc/systemd/system/wendy.service <<UNIT
[Unit]
Description=wendy's world
After=network.target

[Service]
User=wendy
WorkingDirectory=$DIR
Environment=WENDY_DATA=$DIR/data
ExecStart=$DIR/venv/bin/gunicorn --workers 1 --threads 4 --bind 127.0.0.1:$PORT app:app
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable wendy >/dev/null
systemctl restart wendy

# --------------------------------------------------------------- 5. nginx
echo "==> nginx: /v1/"
mkdir -p /etc/nginx/snippets
cat > "$SNIPPET" <<CONF
location = /v1 { return 301 /v1/; }
location /v1/ {
    proxy_pass http://127.0.0.1:$PORT/;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    client_max_body_size 3m;
}
CONF

if [ -n "$ROOT_UPSTREAM" ]; then
  # our own default site: /v1/ -> wendy, everything else -> the existing app
  cat > /etc/nginx/sites-available/wendy-site <<CONF
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    include snippets/wendy-v1.conf;
    location / {
        proxy_pass $ROOT_UPSTREAM;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        client_max_body_size 10m;
    }
}
CONF
  ln -sf /etc/nginx/sites-available/wendy-site /etc/nginx/sites-enabled/wendy-site
  rm -f /etc/nginx/sites-enabled/default
  echo "    /v1/ -> wendy, everything else -> $ROOT_UPSTREAM"
elif grep -rqs "snippets/wendy-v1.conf" /etc/nginx/sites-enabled /etc/nginx/conf.d; then
  echo "    already included"
else
  SITE=/etc/nginx/sites-enabled/default
  if [ -f "$SITE" ] && grep -qE '^\s*server_name' "$SITE"; then
    cp "$SITE" "/root/nginx-default.backup.$(date +%s)"
    sed -i '0,/^\s*server_name.*;/s//&\n\tinclude snippets\/wendy-v1.conf;/' "$SITE"
    echo "    added to $SITE (backup in /root)"
  else
    echo "!!  Could not find the default nginx site. Add this line inside your port-80 server { } block:"
    echo "        include snippets/wendy-v1.conf;"
  fi
fi
nginx -t
systemctl enable nginx >/dev/null
systemctl restart nginx

# --------------------------------------------------------------- 6. check
sleep 1
code() { curl -s -o /dev/null -w '%{http_code}' "$1" || true; }
echo "==> Check"
echo "    /v1/  -> $(code http://127.0.0.1/v1/)"
[ -n "$ROOT_UPSTREAM" ] && echo "    /     -> $(code http://127.0.0.1/) (existing app)"
if [ "$(code http://127.0.0.1/v1/)" = 200 ]; then
  echo "==> Done: http://$(hostname -I | awk '{print $1}')/v1/"
else
  echo "!!  /v1/ did not answer yet. Check: systemctl status wendy ; journalctl -u wendy -n 50"
fi
