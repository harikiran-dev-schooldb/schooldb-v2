#!/usr/bin/env python3
"""Owner-operated, hidden-input handoff; never save a database credential."""
import getpass
import json
import os
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
HOST = "ep-floral-resonance-aysxpbup.c-5.us-east-2.aws.neon.tech"
PG = Path("/opt/homebrew/opt/postgresql@18/bin")
CLUSTER = Path("/private/tmp/schooldb-contact-rehearsal-pg")

def main():
    print("Isolated branch: contact-encryption-isolated-rehearsal-20270101")
    print("Copy its DIRECT neondb connection URL from Neon. Enter it only below.")
    print("It will stay in process memory. No production migration or activation runs.")
    connection = getpass.getpass("Isolated branch database URL (hidden): ")
    parsed = urlsplit(connection)
    if parsed.scheme not in ("postgres", "postgresql") or parsed.hostname != HOST or parsed.path != "/neondb" or not parsed.username or not parsed.password:
        print("Stopped: URL must identify the named isolated branch and neondb. No URL was logged.")
        return 1
    status = subprocess.run([str(PG / "pg_ctl"), "-D", str(CLUSTER), "status"], capture_output=True)
    if status.returncode:
        start = subprocess.run([str(PG / "pg_ctl"), "-D", str(CLUSTER), "-l", "/private/tmp/schooldb-contact-rehearsal-pg.log", "-o", "-p 55442 -k /private/tmp -h 127.0.0.1", "start"], capture_output=True)
        if start.returncode:
            print("Stopped: disposable PostgreSQL could not start. No credentials logged.")
            return 1
    directory = Path(tempfile.mkdtemp(prefix="schooldb-owner-contact-rehearsal-", dir="/private/tmp"))
    os.chmod(directory, 0o700)
    environment = dict(os.environ)
    for key in list(environment):
        if key.startswith("SCHOOLDB_SERVER_CONTACT_"):
            del environment[key]
    environment.update({
        "DIRECT_DATABASE_URL": connection,
        "DATABASE_URL": connection,
        "REHEARSAL_LOCAL_DATABASE_URL": "postgresql://rehearsal@127.0.0.1:55442/postgres",
        "REHEARSAL_ISOLATED_SOURCE_HOST": HOST,
        "REHEARSAL_ISOLATED_SOURCE_TARGET": HOST + "/neondb",
        "PG_DUMP_BIN": str(PG / "pg_dump"),
        "PG_RESTORE_BIN": str(PG / "pg_restore"),
    })
    try:
        with (directory / "run.log").open("w") as output:
            os.chmod(directory / "run.log", 0o600)
            result = subprocess.run(["node", "--experimental-strip-types", "scripts/rehearse-server-contact-storage.mjs", str(directory)], cwd=ROOT, env=environment, stdout=output, stderr=output)
        if result.returncode:
            print("Rehearsal did not pass. Return to Codex; do not share the URL.")
            print("Private result folder:", directory)
            return 1
        report = json.loads((directory / "result.json").read_text())
        print("Exact preservation and encrypted restore:", "PASSED" if report.get("exactPreservation") and report.get("encryptedDumpRestore") else "FAILED")
        print("Report:", directory / "result.json")
        print("Uses temporary rehearsal keys, not production keys. Production encryption remains disabled.")
        print("Return to Codex with the result, never the URL.")
        return 0
    finally:
        environment.pop("DATABASE_URL", None)
        environment.pop("DIRECT_DATABASE_URL", None)
        subprocess.run([str(PG / "pg_ctl"), "-D", str(CLUSTER), "stop"], capture_output=True)

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (KeyboardInterrupt, EOFError):
        print("\nCancelled. No credential was saved.")
