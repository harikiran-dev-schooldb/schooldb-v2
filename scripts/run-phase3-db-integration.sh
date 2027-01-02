#!/usr/bin/env bash
# SchoolDB — Isolated Phase 3 PostgreSQL 18 Integration Test Runner
# Supports two distinct verification modes:
#   Mode 1 (Historical Phase 3 Migration Verification):
#     Applies strictly < PHASE3_MIGRATION, seeds pre-Phase 3 data via SQL, applies
#     PHASE3_MIGRATION, and verifies backfill, constraints, and triggers via
#     schema-compatible SQL before any later-phase migrations are applied.
#   Mode 2 (Current-Schema Phase 3 Regression Verification):
#     Applies all post-Phase 3 migrations (> PHASE3_MIGRATION) through the current
#     application schema and executes all 16 Phase 3 security assertions using the
#     current generated Prisma Client and live application services.
#
# NEVER connects to production, remote hosts, or existing non-test databases.

set -euo pipefail

# Strip inherited database/libpq env vars so no ambient production config can leak in.
unset DATABASE_URL DIRECT_DATABASE_URL PRISMA_DATABASE_URL POSTGRES_URL POSTGRES_PRISMA_URL \
  PGHOST PGHOSTADDR PGDATABASE PGPASSFILE PGSERVICE PGSERVICEFILE PGOPTIONS

export PATH="/opt/homebrew/opt/postgresql@18/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${REPO_ROOT}"

PG_HOST="127.0.0.1"
PG_PORT="${PGPORT:-5432}"
PG_USER="${PGUSER:-$(whoami)}"
PHASE3_MIGRATION="20270101223000_rbac_phase3_privacy_authority"
DB_NAME="schooldb_phase3_verify_$(date +%s)_$$"
LOCAL_URL="postgresql://${PG_USER}@${PG_HOST}:${PG_PORT}/${DB_NAME}"
KEEP_DB_ON_FAIL="${KEEP_DB_ON_FAIL:-0}"
TMP_MIGRATIONS_DIR=""
DB_CREATED=0

if [[ "${PG_HOST}" != "127.0.0.1" && "${PG_HOST}" != "localhost" ]]; then
  echo "ERROR: Refusing to run against non-local host: ${PG_HOST}" >&2
  exit 1
fi

if [[ ! "${DB_NAME}" =~ ^schooldb_phase3_verify_[0-9]+_[0-9]+$ ]]; then
  echo "ERROR: Refusing to run against non-temporary database name: ${DB_NAME}" >&2
  exit 1
fi

cleanup() {
  local exit_code=$?
  if [[ -n "${TMP_MIGRATIONS_DIR}" && -d "${TMP_MIGRATIONS_DIR}" ]]; then
    rm -rf "${TMP_MIGRATIONS_DIR}"
  fi
  if [[ "${DB_CREATED}" -ne 1 ]]; then
    return
  fi
  if [[ "${exit_code}" -ne 0 && "${KEEP_DB_ON_FAIL}" == "1" ]]; then
    echo "DIAGNOSTIC: Preserving failed temporary database ${DB_NAME} (KEEP_DB_ON_FAIL=1)." >&2
    echo "Inspect with: psql \"${LOCAL_URL}\"" >&2
    echo "Drop manually with: dropdb -h ${PG_HOST} -p ${PG_PORT} -U ${PG_USER} --force ${DB_NAME}" >&2
    return
  fi
  if ! dropdb -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" --if-exists --force "${DB_NAME}"; then
    echo "WARNING: Failed to drop temporary database ${DB_NAME}. Drop manually with: dropdb -h ${PG_HOST} -p ${PG_PORT} -U ${PG_USER} --force ${DB_NAME}" >&2
  fi
}
trap cleanup EXIT

echo "=== SchoolDB Phase 3 Isolated DB Integration Suite ==="
echo "Target: ${PG_USER}@${PG_HOST}:${PG_PORT}/${DB_NAME} (temporary isolated local database)"

# 1. Create uniquely named temporary local database
createdb -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" "${DB_NAME}"
DB_CREATED=1

# 2. Verify effective host, port, and database identity before any schema operation
EFFECTIVE_INFO="$(psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -tAc "SELECT current_database() || '|' || COALESCE(host(inet_server_addr()), 'local') || '|' || COALESCE(inet_server_port()::text, '');")"
IFS='|' read -r EFFECTIVE_DB EFFECTIVE_ADDR EFFECTIVE_PORT <<< "${EFFECTIVE_INFO}"
if [[ "${EFFECTIVE_DB}" != "${DB_NAME}" ]]; then
  echo "ERROR: Connected to unexpected database '${EFFECTIVE_DB}' (expected '${DB_NAME}')." >&2
  exit 1
fi
if [[ "${EFFECTIVE_ADDR}" != "127.0.0.1" && "${EFFECTIVE_ADDR}" != "::1" && "${EFFECTIVE_ADDR}" != "local" ]]; then
  echo "ERROR: Connected to non-local server address '${EFFECTIVE_ADDR}'." >&2
  exit 1
fi
if [[ -n "${EFFECTIVE_PORT}" && "${EFFECTIVE_PORT}" != "${PG_PORT}" ]]; then
  echo "ERROR: Connected to unexpected port '${EFFECTIVE_PORT}' (expected '${PG_PORT}')." >&2
  exit 1
fi

# ==============================================================================
# MODE 1: HISTORICAL PHASE 3 MIGRATION VERIFICATION (strictly <= Phase 3 schema)
# ==============================================================================
echo ""
echo "--- [MODE 1] Historical Phase 3 Migration Verification (Phase 3 schema only) ---"

TMP_MIGRATIONS_DIR="$(mktemp -d /tmp/schooldb-pre-phase3-migrations.XXXXXX)"
PRE_COUNT=0
while IFS= read -r dir; do
  name="$(basename "${dir}")"
  if [[ "${name}" < "${PHASE3_MIGRATION}" && -f "${dir}/migration.sql" ]]; then
    cp -R "${dir}" "${TMP_MIGRATIONS_DIR}/"
    PRE_COUNT=$((PRE_COUNT + 1))
  fi
done < <(find prisma/migrations -mindepth 1 -maxdepth 1 -type d | LC_ALL=C sort)

echo "[Step 1/6] Applying ${PRE_COUNT} pre-Phase 3 migrations to ${DB_NAME}..."
while IFS= read -r dir; do
  if [[ -f "${dir}/migration.sql" ]]; then
    psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -q -f "${dir}/migration.sql"
  fi
done < <(find "${TMP_MIGRATIONS_DIR}" -mindepth 1 -maxdepth 1 -type d | LC_ALL=C sort)

echo "[Step 2/6] Seeding synthetic pre-Phase 3 schools, memberships, Vaults, devices & encrypted records (SQL)..."
DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
  node --experimental-strip-types scripts/test-phase3-db-integration.ts --phase=seed

echo "[Step 3/6] Applying Phase 3 migration (${PHASE3_MIGRATION})..."
psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -q -f "prisma/migrations/${PHASE3_MIGRATION}/migration.sql"

echo "[Step 4/6] Running schema-compatible historical Phase 3 backfill, constraint & trigger verification (SQL)..."
DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
  node --experimental-strip-types scripts/test-phase3-db-integration.ts --phase=historical-verify

# ==============================================================================
# MODE 2: CURRENT-SCHEMA REGRESSION VERIFICATION (all migrations -> current app)
# ==============================================================================
echo ""
echo "--- [MODE 2] Current-Schema Phase 3 Regression Verification (current Prisma Client + app services) ---"

POST_COUNT=0
while IFS= read -r dir; do
  name="$(basename "${dir}")"
  if [[ "${name}" > "${PHASE3_MIGRATION}" && -f "${dir}/migration.sql" ]]; then
    echo "  Applying subsequent migration: ${name}"
    psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -q -f "${dir}/migration.sql"
    POST_COUNT=$((POST_COUNT + 1))
  fi
done < <(find prisma/migrations -mindepth 1 -maxdepth 1 -type d | LC_ALL=C sort)
echo "[Step 5/6] Applied ${POST_COUNT} post-Phase 3 migration(s) to align temporary DB with current schema."

echo "[Step 6/6] Running all 16 Phase 3 security regression assertions against current schema & services..."
DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
  node --experimental-strip-types scripts/test-phase3-db-integration.ts --phase=current-verify

echo ""
echo "=== ALL PHASE 3 HISTORICAL MIGRATION & CURRENT-SCHEMA REGRESSION TESTS PASSED ==="
