#!/usr/bin/env bash
# Samostatný Storybook na testovanie UI. Pozri scripts/start-storybook.sh.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$ROOT/scripts/start-storybook.sh" "$@"
