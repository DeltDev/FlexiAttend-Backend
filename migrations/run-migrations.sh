#!/usr/bin/env bash
# Apply every SQL file in this folder to the Oracle container, in name order.
# The container name is not tied to docker compose: this works for the
# single-container setup in docs/local-startup-guide.md as well as the stack.
# Override the defaults with ORACLE_CONTAINER / DB_USER / DB_PASSWORD.
set -euo pipefail

CONTAINER="${ORACLE_CONTAINER:-flexiattend-oracle}"
DB_USER="${DB_USER:-dexa}"
DB_PASSWORD="${DB_PASSWORD:-DexaPass2026}"
CONNECT="${DB_USER}/${DB_PASSWORD}@//localhost:1521/FREEPDB1"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null | grep -q true; then
  echo "ERROR: container '$CONTAINER' is not running." >&2
  echo "Start Oracle first: see docs/local-startup-guide.md, step 3." >&2
  exit 1
fi

for file in "$DIR"/*.sql; do
  echo "==> $(basename "$file")"
  docker exec -i "$CONTAINER" sqlplus -s "$CONNECT" < "$file"
done

TABLES="$(docker exec -i "$CONTAINER" sqlplus -s "$CONNECT" <<'SQL'
set heading off pagesize 0 feedback off
select table_name from user_tables order by 1;
exit;
SQL
)"

echo "Tables in $DB_USER:"
echo "$TABLES"

for expected in ATTENDANCES ATTENDANCE_PHOTOS EMPLOYEES NOTIFICATIONS POSITIONS USERS; do
  if ! echo "$TABLES" | grep -qx "$expected"; then
    echo "ERROR: table $expected is missing." >&2
    exit 1
  fi
done

# Key columns prove the tables are not just present but shaped as designed.
COLUMNS="$(docker exec -i "$CONTAINER" sqlplus -s "$CONNECT" <<'SQL'
set heading off pagesize 0 feedback off
select table_name || '.' || column_name from user_tab_columns
where table_name in ('USERS','EMPLOYEES','POSITIONS','ATTENDANCES','ATTENDANCE_PHOTOS','NOTIFICATIONS')
order by 1;
exit;
SQL
)"

for expected in \
  USERS.ROLE USERS.EMAIL USERS.PASSWORDHASH USERS.ISACTIVE \
  EMPLOYEES.FULLNAME EMPLOYEES.EMPLOYMENTSTATUS EMPLOYEES.JOINEDAT \
  POSITIONS.CODE \
  ATTENDANCES.WORKDATE ATTENDANCES.CHECKINAT ATTENDANCES.STATUS ATTENDANCES.DURATIONMINUTES \
  ATTENDANCE_PHOTOS.STORAGEKEY ATTENDANCE_PHOTOS.KIND \
  NOTIFICATIONS.USERID NOTIFICATIONS.TYPE NOTIFICATIONS.DEDUPEKEY NOTIFICATIONS.READAT; do
  if ! echo "$COLUMNS" | grep -qx "$expected"; then
    echo "ERROR: column $expected is missing." >&2
    exit 1
  fi
done

SEEDED="$(docker exec -i "$CONTAINER" sqlplus -s "$CONNECT" <<'SQL'
set heading off pagesize 0 feedback off
select count(*) from positions;
exit;
SQL
)"

echo "Positions seeded: $SEEDED"
echo "Migrations applied. All 6 tables exist with the designed columns."
