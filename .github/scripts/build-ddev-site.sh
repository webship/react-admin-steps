#!/usr/bin/env bash
# Builds the app the suite runs against, in a DDEV project of type generic: a
# new admin made with the framework's own tool (`create-react-admin`, the
# skeleton with the simple REST data provider), with the test app of this pack
# over it (site/app: three resources, a session with roles, two languages and
# the dark theme), built for production (`vite build`) and served with its
# REST API by the small Node.js server of the pack (site/server) as a daemon of
# the web container at https://<PROJECT_NAME>.ddev.site. The data is a JSON
# file of the project (data/db.json), seeded from site/server/seed.json.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                          (default reactadminsteps)
#   SITE_DIR          the project folder                             (default a new temporary folder)
#   ADMIN_VERSION     the release of the framework and its tool      (default 5.15.9)
#   ACCOUNT_PASSWORD  the password of the accounts below             (default dD.123123ddd)
#   MEMORY_LIMIT      the memory cap of the web container            (default 1g)
#   START_LOCK        a lock file held (flock) while the project starts, on a machine where other
#                     builds start projects too                    (default none)
#   ACCOUNTS_ONLY     1: build nothing; write the accounts below again
#   REMOVE_ACCOUNTS   1: build nothing; remove the accounts below
#   COUNTS_ONLY       1: build nothing; print what the app holds (accounts, records), to compare runs
#
# The accounts are configuration: this script writes them (bin/accounts.mjs
# reads a file only its owner may read, keeps a hash, and deletes the file) and
# cucumber.js names them; the features never create or delete accounts.
#   administrator  Administrator  changes everything, publishes posts, sees the authors
#   editor         Editor         changes posts and comments, may not publish a post
#   viewer         Viewer         reads
#
# Nothing is installed that the app does not bring: no hosted service, no
# account at any vendor, no telemetry.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-reactadminsteps}"
ADMIN_VERSION="${ADMIN_VERSION:-5.15.9}"
ACCOUNT_PASSWORD="${ACCOUNT_PASSWORD:-dD.123123ddd}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
SITE_URL="https://${PROJECT_NAME}.ddev.site"
ACCOUNTS='[{"username":"administrator","email":"administrator@example.com","fullName":"Administrator","role":"administrator"},{"username":"editor","email":"editor@example.com","fullName":"Editor","role":"editor"},{"username":"viewer","email":"viewer@example.com","fullName":"Viewer","role":"viewer"}]'

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in the web container, with stdin closed (an open stdin pipe keeps
# some tools waiting for input).
in_web() {
  ddev exec "$1" </dev/null
}

# Wait until the app answers on its own port in the web container.
wait_for_app() {
  local attempt
  for attempt in $(seq 1 90); do
    if ddev exec "curl -fsS -o /dev/null http://127.0.0.1:3000/" </dev/null >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "The app did not answer; the last lines of the web container:" >&2
  ddev logs -s web --tail 40 </dev/null >&2 || true
  return 1
}

# The accounts (see the header): a file only its owner reads, which
# bin/accounts.mjs reads and deletes. The server reads the accounts at each
# sign-in, so it needs no restart.
write_accounts() {
  if [ "${1:-add}" = remove ]; then
    in_web 'cd /var/www/html && node bin/accounts.mjs remove administrator editor viewer'
  else
    (umask 077; printf '{"password":%s,"accounts":%s}\n' "$(printf '%s' "$ACCOUNT_PASSWORD" | python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))')" "$ACCOUNTS" > .ddev/admin-accounts.json)
    in_web 'cd /var/www/html && node bin/accounts.mjs add .ddev/admin-accounts.json'
    rm -f .ddev/admin-accounts.json
  fi
}

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  write_accounts
  exit 0
fi
if [ "${REMOVE_ACCOUNTS:-}" = "1" ]; then
  write_accounts remove
  exit 0
fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then
  in_web 'cd /var/www/html && node bin/counts.mjs'
  exit 0
fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

# A generic project with no database container: the web container runs no web
# server of its own; the router sends ports 80 and 443 of the project's address
# to the app's server on port 3000.
ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
  --nodejs-version=24 --omit-containers=db </dev/null

cat > .ddev/admin-serve.sh <<'EOF'
#!/usr/bin/env bash
# Serves the production build of the admin (app/dist) and its REST API on port
# 3000, with the data in data/. It waits for the build rather than fail.
cd /var/www/html && [ -f app/dist/index.html ] && [ -f server/server.mjs ] || { sleep 5; exit 1; }
export PORT=3000 DIST=/var/www/html/app/dist DATA=/var/www/html/data
exec node server/server.mjs
EOF
chmod +x .ddev/admin-serve.sh
cat > .ddev/config.react-admin.yaml <<'EOF'
# The admin in this project. The web container serves no files of its own:
# the router sends ports 80 and 443 of the project's address to the app's
# server on port 3000, which the web container runs as a daemon.
web_extra_exposed_ports:
  - name: admin
    container_port: 3000
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: admin
    command: "bash /var/www/html/.ddev/admin-serve.sh"
    directory: /var/www/html
EOF
# A memory cap, so a build on a shared machine never takes more than its share.
cat > .ddev/docker-compose.memory.yaml <<EOF
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
EOF
if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y </dev/null
else
  ddev start -y </dev/null
fi

# The admin: the skeleton of the framework's own tool at a pinned release, the
# framework and its packages pinned to the same release, and the test app of
# this pack over it.
rm -rf app server bin
in_web "cd /var/www/html && npx -y create-react-admin@${ADMIN_VERSION} app --data-provider simple-rest --auth-provider none --resource skip --install skip"
in_web "cd /var/www/html/app && npm install --no-audit --no-fund --save-exact react-admin@${ADMIN_VERSION} ra-data-simple-rest@${ADMIN_VERSION} ra-language-french@${ADMIN_VERSION}"
cp -a "$REPO_DIR/site/app/." app/
cp -a "$REPO_DIR/site/server" "$REPO_DIR/site/bin" .
# The page of the skeleton, with the title of the test app and without the web
# fonts of a hosted font service (the admin falls back to the system fonts).
python3 - app/index.html <<'EOF'
import re, sys
path = sys.argv[1]
page = open(path).read()
page = re.sub(r'<title>.*?</title>', '<title>Webship test admin</title>', page)
page = re.sub(r'\s*<link rel="preconnect"[^>]*/>\s*<link\s+href="https://fonts\.googleapis\.com[^>]*/>', '', page, flags=re.S)
open(path, 'w').write(page)
EOF

# The production build.
in_web 'cd /var/www/html/app && npx vite build'
ddev exec "supervisorctl restart webextradaemons:admin >/dev/null 2>&1; true" </dev/null
wait_for_app
write_accounts

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the admin on the framework's release ${ADMIN_VERSION} (production) at $SITE_URL"
