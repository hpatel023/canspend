#!/bin/sh
# Blocks a git commit when any check fails. Exit code 2 tells Claude Code to block the command.
grep -Eq 'git[^|;&]*[[:space:]]commit' || exit 0
PATH="$HOME/.local/node/bin:$PATH"
cd "$(dirname "$0")/../.." || exit 2
if ! output=$(npm run --silent check 2>&1); then
  printf 'Commit blocked because checks failed:\n%s\n' "$output" >&2
  exit 2
fi
