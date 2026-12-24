#!/bin/sh
# Runs every check at the same time and shows the output of any that fail.
cd "$(dirname "$0")" || exit 1
results=$(mktemp -d)

run() {
  name=$1
  shift
  "$@" >"$results/$name" 2>&1 && rm "$results/$name"
}

run python-style .venv/bin/ruff check . &
run python-format .venv/bin/ruff format --check . &
run python-types .venv/bin/mypy &
run python-tests .venv/bin/pytest -q &
run app-types npx tsc &
run app-tests node --test tests/app/*.test.js &
run app-format npx prettier --check . &
wait

for failure in "$results"/*; do
  [ -e "$failure" ] || { echo "All checks passed"; exit 0; }
  echo "FAILED: $(basename "$failure")"
  cat "$failure"
done
exit 1
