#!/usr/bin/env bash
# Run the exact requested Gradle tasks, retrying only dependency-download 429s.
# No task exclusions, dependency substitutions, or offline fallback.
set -euo pipefail
if [ "$#" -eq 0 ]; then echo "Gradle command required" >&2; exit 2; fi
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  set +e
  "$@" 2>&1 | tee "$log"
  results=("${PIPESTATUS[@]}")
  set -e
  status="${results[0]}"
  if [ "${results[1]}" -ne 0 ]; then exit "${results[1]}"; fi
  if [ "$status" -eq 0 ]; then exit 0; fi
  if [ "$attempt" -eq 3 ] || ! grep -Eiq 'status code 429|HTTP[^[:alnum:]]*429|429 Too Many Requests' "$log" || ! grep -Eiq 'Could not (resolve|download|GET|HEAD)|dependency resolution' "$log"; then
    exit "$status"
  fi
  if grep -Eiq 'Compilation error|Unresolved reference|Lint found .* error|[0-9]+ tests? completed, [1-9][0-9]* failed|^e: ' "$log"; then
    exit "$status"
  fi
  echo "Dependency repository rate limit; retrying unchanged Gradle tasks in $((attempt * 20)) seconds."
  sleep "$((attempt * 20))"
done
exit 1
