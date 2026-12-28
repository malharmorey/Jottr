#!/bin/sh
# Finds the tricks that the compiler and the linter accept: comments that hide a problem,
# and lists that switch problems off.
cd "$(dirname "$0")/.." || exit 1

found=$(git ls-files -co --exclude-standard -- '*.ts' '*.tsx' '*.js' '*.jsx' |
	xargs grep -nE '@ts-(ignore|expect-error|nocheck)|(eslint|oxlint)-disable|type-coverage:ignore|as unknown as' /dev/null)
lists=$(git ls-files -co --exclude-standard -- '*oxlint-suppressions.json')

if [ -n "$found$lists" ]; then
	echo "These lines hide a problem. Fix the type or the code instead:"
	echo "$found$lists"
	exit 1
fi
