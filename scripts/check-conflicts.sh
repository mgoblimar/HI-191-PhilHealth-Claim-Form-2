#!/usr/bin/env bash
# Tries a merge without touching any files, and lists the files that conflict.
# Usage: bash scripts/check-conflicts.sh <base> <branch>
set -euo pipefail

base="${1:?Give the base, such as origin/main}"
branch="${2:?Give the branch to merge}"

for ref in "$base" "$branch"; do
  if ! git rev-parse --verify --quiet "$ref^{commit}" >/dev/null; then
    echo "There is no branch or commit named $ref." >&2
    exit 2
  fi
done

status=0
result="$(git merge-tree --write-tree --name-only --no-messages "$base" "$branch")" || status=$?

if [ "$status" -eq 0 ]; then
  echo "No conflicts with the base branch."
elif [ "$status" -eq 1 ]; then
  echo "This branch conflicts with the base branch in:"
  echo "$result" | tail -n +2 | sed 's/^/  - /'
  echo "Merge the base branch into yours, fix these files and push again."
  exit 1
else
  echo "The merge could not be tried (git exit code $status)." >&2
  exit "$status"
fi
