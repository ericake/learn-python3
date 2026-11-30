#!/usr/bin/env bash
# Install / update wendy's world on an Ubuntu or Debian VPS and serve it at http://<server>/v1/
#
# Run from your own computer (it has the SSH key):
#   curl -fsSL https://raw.githubusercontent.com/ericake/learn-python3/claude/brave-brown-a8nhgj/samples/web/wendy/deploy/setup-server.sh | ssh root@167.172.70.169 bash
#
# Safe to run again: it updates the code and keeps the saved data in /opt/wendy/data.
set -euo pipefail

REPO=ericake/learn-python3
BRANCH=${BRANCH:-claude/brave-brown-a8nhgj}
DIR=/opt/wendy
PORT=8001
SNIPPET=/etc/nginx/snippets/wendy-v1.conf

[ "$(id -u)" = 0 ] || { echo "Please run as root (ssh root@...) or with sudo."; exit 1; }

echo "==> Installing packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq python3 python3-venv nginx curl tar >/dev/null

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

echo "==> systemd service"
cat > /etc/systemd/system/wendy.service <<EOF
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
EOF
systemctl daemon-reload
systemctl enable --now wendy >/dev/null
systemctl restart wendy

echo "==> nginx: /v1/"
mkdir -p /etc/nginx/snippets
cat > "$SNIPPET" <<EOF
location = /v1 { return 301 /v1/; }
location /v1/ {
    proxy_pass http://127.0.0.1:$PORT/;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    client_max_body_size 3m;
}
EOF

if grep -rqs "snippets/wendy-v1.conf" /etc/nginx/; then
  echo "    already included"
else
  SITE=/etc/nginx/sites-enabled/default
  if [ -f "$SITE" ] && grep -qE '^\s*server_name' "$SITE"; then
    cp "$SITE" "/root/nginx-default.backup.$(date +%s)"
    # add the include right after the first server_name line (the port-80 server)
    sed -i '0,/^\s*server_name.*;/s//&\n\tinclude snippets\/wendy-v1.conf;/' "$SITE"
    echo "    added to $SITE (backup in /root)"
  else
    echo "!!  Could not find the default nginx site. Add this line inside your port-80 server { } block:"
    echo "        include snippets/wendy-v1.conf;"
  fi
fi
nginx -t
systemctl reload nginx

sleep 1
if curl -fsS -o /dev/null "http://127.0.0.1/v1/"; then
  echo "==> Done: http://$(curl -fsS -4 https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')/v1/"
else
  echo "!!  /v1/ did not answer yet. Check: systemctl status wendy ; journalctl -u wendy -n 50"
fi
