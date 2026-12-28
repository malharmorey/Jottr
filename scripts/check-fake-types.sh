#!/bin/sh
# Finds the tricks that the compiler and the linter accept: comments that hide a problem,
# types that nobody checks, and lists that switch problems off.
cd "$(dirname "$0")/.." || exit 1

files() {
	git ls-files -co --exclude-standard -- "$@" | while read -r file; do [ -f "$file" ] && echo "$file"; done
}

found=$(files '*.ts' '*.tsx' '*.js' '*.jsx' |
	xargs grep -nE '@ts-(ignore|expect-error|nocheck)|(eslint|oxlint)-disable|type-coverage:ignore|as unknown as|declare (const|let|var|function|class|global)|\.lean<|matchedData<' /dev/null)
lists=$(files '*oxlint-suppressions.json')

if [ -n "$found$lists" ]; then
	echo "These lines hide a problem. Fix the type or the code instead:"
	echo "$found$lists"
	exit 1
fi

javascript=$(files 'server/*.js' 'server/*.mjs' 'server/*.cjs')
if [ -n "$javascript" ]; then
	echo "The server is TypeScript only. Change these files to .ts:"
	echo "$javascript"
	exit 1
fi
