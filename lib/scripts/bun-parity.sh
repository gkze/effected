#!/usr/bin/env bash
set -euo pipefail
root="$(pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
compare() (
  cd "$1"
  for runtime in node bun; do
    echo "Building $1 with $runtime"
    "$runtime" "$root/packages/cli/src/bin.ts" "$2" build
    cp -R "$3" "$out/$2-$runtime"
    # Reports include a build timestamp. Every other field must agree.
    if test -f "$out/$2-$runtime/issues.json"; then
      node --input-type=module - "$out/$2-$runtime/issues.json" <<'JS'
import fs from "node:fs";
const path = process.argv[2];
const report = JSON.parse(fs.readFileSync(path, "utf8"));
delete report.generatedAt;
fs.writeFileSync(path, JSON.stringify(report, null, 2));
JS
    fi
  done
  diff -qr "$out/$2-node" "$out/$2-bun"
)
compare packages/pnpm-plugin-effected package dist/prod
compare packages/github-actions/__test__/parity/harness action dist
