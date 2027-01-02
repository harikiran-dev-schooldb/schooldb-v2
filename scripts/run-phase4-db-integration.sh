#!/usr/bin/env bash
# SchoolDB — Isolated Phase 4 PostgreSQL 18 Integration Test Runner
# Supports two distinct verification modes:
#   Mode 1 (Historical Phase 4 Migration Verification):
#     Applies strictly < PHASE4_MIGRATION, seeds pre-Phase 4 data via SQL, applies
#     PHASE4_MIGRATION, and verifies non-expanding backfill and composite tenant FKs
#     via schema-compatible SQL before any later-phase migrations are applied.
#   Mode 2 (Current-Schema Phase 4 Service & Security Verification):
#     Applies any post-Phase 4 migrations (> PHASE4_MIGRATION) through the current
#     application schema and tests actual designation/template services, inheritance
#     & revocation, restrictive template archival, granular actions, Prisma-backed
#     data scopes, and Phase 3 privacy invariants.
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
PHASE4_MIGRATION="20270102000000_rbac_phase4_designations_templates_scopes"
DB_NAME="schooldb_phase4_verify_$(date +%s)_$$"
LOCAL_URL="postgresql://${PG_USER}@${PG_HOST}:${PG_PORT}/${DB_NAME}"
KEEP_DB_ON_FAIL="${KEEP_DB_ON_FAIL:-0}"
TMP_MIGRATIONS_DIR=""
DB_CREATED=0

if [[ "${PG_HOST}" != "127.0.0.1" && "${PG_HOST}" != "localhost" ]]; then
  echo "ERROR: Refusing to run against non-local host: ${PG_HOST}" >&2
  exit 1
fi

if [[ ! "${DB_NAME}" =~ ^schooldb_phase4_verify_[0-9]+_[0-9]+$ ]]; then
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

echo "=== SchoolDB Phase 4 Isolated DB Integration Suite ==="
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
# MODE 1: HISTORICAL PHASE 4 MIGRATION VERIFICATION (strictly <= Phase 4 schema)
# ==============================================================================
echo ""
echo "--- [MODE 1] Historical Phase 4 Migration Verification (Phase 4 schema only) ---"

TMP_MIGRATIONS_DIR="$(mktemp -d /tmp/schooldb-pre-phase4-migrations.XXXXXX)"
PRE_COUNT=0
while IFS= read -r dir; do
  name="$(basename "${dir}")"
  if [[ "${name}" < "${PHASE4_MIGRATION}" && -f "${dir}/migration.sql" ]]; then
    cp -R "${dir}" "${TMP_MIGRATIONS_DIR}/"
    PRE_COUNT=$((PRE_COUNT + 1))
  fi
done < <(find prisma/migrations -mindepth 1 -maxdepth 1 -type d | LC_ALL=C sort)

echo "[Step 1/6] Applying ${PRE_COUNT} pre-Phase 4 migrations to ${DB_NAME}..."
while IFS= read -r dir; do
  if [[ -f "${dir}/migration.sql" ]]; then
    psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -q -f "${dir}/migration.sql"
  fi
done < <(find "${TMP_MIGRATIONS_DIR}" -mindepth 1 -maxdepth 1 -type d | LC_ALL=C sort)

echo "[Step 2/6] Seeding synthetic pre-Phase 4 schools, memberships, classes, sections & students (SQL)..."
DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
  node --experimental-strip-types scripts/test-phase4-db-integration.ts --phase=seed

echo "[Step 3/6] Applying Phase 4 migration (${PHASE4_MIGRATION})..."
psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -q -f "prisma/migrations/${PHASE4_MIGRATION}/migration.sql"

echo "[Step 4/6] Running schema-compatible historical Phase 4 backfill & FK verification (SQL)..."
DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
  node --experimental-strip-types scripts/test-phase4-db-integration.ts --phase=historical-verify

# ==============================================================================
# MODE 2: CURRENT-SCHEMA PHASE 4 SERVICE & SECURITY VERIFICATION
# ==============================================================================
echo ""
echo "--- [MODE 2] Current-Schema Phase 4 Service & Security Verification (current Prisma Client + services) ---"

POST_COUNT=0
while IFS= read -r dir; do
  name="$(basename "${dir}")"
  if [[ "${name}" > "${PHASE4_MIGRATION}" && -f "${dir}/migration.sql" ]]; then
    echo "  Applying subsequent migration: ${name}"
    psql -h "${PG_HOST}" -p "${PG_PORT}" -U "${PG_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -q -f "${dir}/migration.sql"
    POST_COUNT=$((POST_COUNT + 1))
  fi
done < <(find prisma/migrations -mindepth 1 -maxdepth 1 -type d | LC_ALL=C sort)
echo "[Step 5/6] Applied ${POST_COUNT} post-Phase 4 migration(s) to align temporary DB with current schema."

echo "[Step 6/6] Running Phase 4 service, template inheritance, archival, action, data-scope & privacy assertions..."
DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
  node --experimental-strip-types scripts/test-phase4-db-integration.ts --phase=current-verify

echo ""
echo "=== ALL PHASE 4 HISTORICAL MIGRATION & CURRENT-SCHEMA SERVICE TESTS PASSED ==="

if [[ "${RUN_FINANCIAL_INTEGRATION:-0}" == "1" ]]; then
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    node --experimental-strip-types scripts/test-phase5-db-integration.ts
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    node --experimental-strip-types scripts/test-phase5-payment-approvals.ts
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    node --experimental-strip-types scripts/test-phase5-expense-payroll.ts
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    node --experimental-strip-types scripts/test-phase5-export-approvals.ts
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    node --experimental-strip-types scripts/test-phase6-audit.ts
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    node --experimental-strip-types scripts/test-phase7-readiness.ts
  DATABASE_URL="${LOCAL_URL}" DIRECT_DATABASE_URL="${LOCAL_URL}" \
    npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
fi
