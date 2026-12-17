#!/bin/sh
set -e
FLAGS="--dir=/pb/pb_data --publicDir=/pb/pb_public --hooksDir=/pb/pb_hooks --migrationsDir=/pb/pb_migrations"

# Seeds the editor login from Dokploy env vars ONLY if it does not exist yet
# (create, not upsert) so a password changed via "Forgot password?" is not
# reverted on redeploy. To force-reset a forgotten password, run in the
# Dokploy terminal: /pb/pocketbase superuser upsert <email> <new-password> --dir=/pb/pb_data
if [ -n "$PB_ADMIN_EMAIL" ] && [ -n "$PB_ADMIN_PASSWORD" ]; then
  /pb/pocketbase superuser create "$PB_ADMIN_EMAIL" "$PB_ADMIN_PASSWORD" $FLAGS
fi

exec /pb/pocketbase serve --http=0.0.0.0:8090 $FLAGS
