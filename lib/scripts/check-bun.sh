#!/usr/bin/env bash
set -euo pipefail
bun test ./packages/bun/__test__/runtime.bun.ts ./packages/bundler/__test__/exe/runtime.bun.mjs
pnpm exec vitest run \
  __test__/platform-subpath-imports.test.ts \
  packages/bundler/__test__/entrypoints.test.ts \
  packages/plugin/__test__/entry.test.ts \
  packages/pnpm-plugin-effected/__test__/catalog.test.ts \
  packages/commands/__test__/ScriptedSpawner.test.ts packages/files/__test__/StagedFile.test.ts packages/workspaces/__test__/DeclaredWorkspaces.test.ts packages/engine/__test__/schema/ExternalSchema.test.ts
for pkg in bun bundler cli commands engine files npm plugin pnpm-plugin-effected workspaces; do
  (cd "packages/$pkg" && ../../node_modules/.bin/effect-tsgo tsc --noEmit)
done
bash lib/scripts/bun-parity.sh
