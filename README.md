# Effected fork

Use [gkze/patches](https://github.com/gkze/effected/tree/gkze/patches) for the integrated source.
This branch controls [Carry](https://github.com/gkze/carry). Fork maintenance publishes Git refs only.
The fork keeps main at the original upstream base. Each carry/patches branch
has one signed patch with its Patch-Id trailer. Bun depends on schema for the
lockfile. The other patches apply independently.

| Patch | Source API |
| --- | --- |
| commands | Run.terminal, Run.text with trim disabled, ScriptedSpawner.make with effectful callbacks and optional pipelines |
| files | AtomicFile.write and update, StagedFile.replace, symlink, cache and reclaim |
| workspaces | DeclaredWorkspaces.directories for ordered directory enumeration |
| schema | ExternalSchema in @effected/engine/schema for trusted documents, text and files |
| bun | @effected/bun/runtime and @effected/bun/testing, CLI and bundler compatibility |

## Maintenance

Use Node 26.15, pnpm 12.30.1, Bun and Carry 0.9.0. Keep origin pointed at
this fork and the upstream push URL set to no-push. Work from carry/control.
Fetch origin and create local tracking branches for all configured patches.
Use carry patch new for a new configured patch and carry patch save to
supply a missing trailer. Run these checks before pushing patch branches.

```sh
carry plan
carry patch check
```

After pushing the patch refs, run a fresh replay with a unique run ID.
Inspect the manifest and verify its upstream SHA before promotion.

```sh
run="effected-$(date +%s)"
state="$(git rev-parse --absolute-git-dir)/carry"
carry refresh --run "$run" --state "$state"
CARRY_TOKEN="$(gh auth token)" carry promote --require-atomic --state "$state" --manifest "$state/runs/$run/manifest.json"
git fetch origin
```

The manual Actions workflow separates read-only verification from optional
promotion. No registry publication, repair agent or repository secret is
configured. Carry removes inherited workflows from the product after
checking the stack. The verification script runs the scoped Bun tests,
targeted Vitest suites, package typechecks and Node/Bun comparisons for
a package with declarations, metadata and loose files and a two-entry action.
Only the build timestamp is omitted from comparison.
