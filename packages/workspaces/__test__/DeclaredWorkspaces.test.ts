import { assert, it } from "@effect/vitest";
import { MemoryFileSystem } from "@effected/memfs";
import { Effect } from "effect";
import { DeclaredWorkspaces } from "../src/DeclaredWorkspaces.js";
const directories = (...workspaces: string[]) =>
	DeclaredWorkspaces.directories("/repo").pipe(
		Effect.provide(
			MemoryFileSystem.layerWithPath({
				"/repo/package.json": JSON.stringify({ workspaces }),
				"/repo/pkg/z/package.json": "{}",
				"/repo/pkg/b/package.json": "{}",
				"/repo/pkg/a/package.json": "{}",
				"/repo/pkg/c/package.json": MemoryFileSystem.symlink("../a/package.json"),
				"/repo/alias": MemoryFileSystem.symlink("pkg"),
				"/repo/apps/user-z/tool/package.json": "{}",
			}),
		),
	);
it.effect("preserves declaration order and skips links and missing entries", () =>
	Effect.gen(function* () {
		assert.deepStrictEqual(yield* directories("alias/*", "pkg/z", "missing/*", "pkg/*", "apps/user-*/tool"), [
			"pkg/z",
			"pkg/a",
			"pkg/b",
			"apps/user-z/tool",
		]);
	}),
);
it.effect("rejects paths escaping the root and unsupported patterns", () =>
	Effect.gen(function* () {
		for (const path of ["../pkg", "pkg/**", "/pkg", "pkg\\a", "a//b", "C:/pkg"])
			assert.isTrue(yield* Effect.isFailure(directories(path)));
	}),
);
