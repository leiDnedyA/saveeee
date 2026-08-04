#!/usr/bin/env bash
# Spins up a throwaway postgres + PostgREST that mirrors how Supabase serves
# this app (service_role bypasses RLS, PostgREST speaks the same wire API), then
# runs scripts/smoke-test.ts against it.
#
#   ./scripts/local-stack.sh up     start containers and load supabase/schema.sql
#   ./scripts/local-stack.sh test   run the data-layer smoke test
#   ./scripts/local-stack.sh dev    run the app against the local stack
#   ./scripts/local-stack.sh e2e    drive the running app in a headless browser
#   ./scripts/local-stack.sh down   tear everything down
set -euo pipefail

NET=saveeee-test
PG=saveeee-pg
PRST=saveeee-prst
GW=saveeee-gw
JWT_SECRET=test-secret-that-is-at-least-32-chars-long
# supabase-js talks to <url>/rest/v1, so PostgREST sits behind a gateway that
# maps that prefix onto its root.
export NEXT_PUBLIC_SUPABASE_URL=http://localhost:53000

mint_key() {
  node -e "
    const {SignJWT} = require('jose');
    new SignJWT({role:'service_role'})
      .setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime('2h')
      .sign(new TextEncoder().encode('$JWT_SECRET')).then(t => process.stdout.write(t));
  "
}

case "${1:-}" in
  up)
    docker network create "$NET" 2>/dev/null || true
    docker rm -f "$PG" "$PRST" "$GW" >/dev/null 2>&1 || true

    docker run -d --name "$PG" --network "$NET" \
      -e POSTGRES_PASSWORD=postgres -p 55432:5432 postgres:16-alpine >/dev/null

    until docker exec "$PG" pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done

    docker cp supabase/schema.sql "$PG":/schema.sql
    docker exec -i "$PG" psql -U postgres -q -v ON_ERROR_STOP=1 -f /schema.sql

    # Roles that mimic Supabase's.
    docker exec -i "$PG" psql -U postgres -q -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role service_role nologin bypassrls;
create role authenticator noinherit login password 'authpass';
grant anon, service_role to authenticator;
grant usage on schema public to anon, service_role;
grant all on all tables in schema public to service_role;
grant select on all tables in schema public to anon;
SQL

    docker run -d --name "$PRST" --network "$NET" \
      -e PGRST_DB_URI="postgres://authenticator:authpass@$PG:5432/postgres" \
      -e PGRST_DB_SCHEMAS=public \
      -e PGRST_DB_ANON_ROLE=anon \
      -e PGRST_JWT_SECRET="$JWT_SECRET" \
      postgrest/postgrest:v12.2.3 >/dev/null

    conf=$(mktemp)
    cat >"$conf" <<NGINX
server {
  listen 3000;
  location /rest/v1/ { proxy_pass http://$PRST:3000/; }
}
NGINX
    docker run -d --name "$GW" --network "$NET" -p 53000:3000 \
      -v "$conf":/etc/nginx/conf.d/default.conf:ro nginx:alpine >/dev/null

    until curl -sf -o /dev/null "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/"; do sleep 1; done
    echo "up: $NEXT_PUBLIC_SUPABASE_URL"
    ;;

  test)
    SUPABASE_SERVICE_ROLE_KEY="$(mint_key)" \
      npx tsx --conditions=react-server scripts/smoke-test.mts
    ;;

  dev)
    SUPABASE_SERVICE_ROLE_KEY="$(mint_key)" \
    SESSION_SECRET=local-dev-session-secret-not-for-production \
      npx next dev -p 53001
    ;;

  e2e)
    node scripts/e2e.mjs
    ;;

  down)
    docker rm -f "$PG" "$PRST" "$GW" >/dev/null 2>&1 || true
    docker network rm "$NET" >/dev/null 2>&1 || true
    echo "down"
    ;;

  *)
    echo "usage: $0 {up|test|down}" >&2
    exit 1
    ;;
esac
