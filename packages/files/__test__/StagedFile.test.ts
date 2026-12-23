import { assert, it } from "@effect/vitest";
import { MemoryFileSystem } from "@effected/memfs";
import { Effect, FileSystem, Option } from "effect";
import { StagedFile } from "../src/index.js";
const layer = MemoryFileSystem.layerWithPath({ "/w/file": "old" });
const owner = { pid: 23, isAlive: () => false };
it.effect("publishes concurrent complete writes and relative links", () =>
	Effect.gen(function* () {
		const fs = yield* FileSystem.FileSystem;
		yield* Effect.forEach(["one", "two"], (text) => StagedFile.cache("/w/file", text, owner), {
			concurrency: "unbounded",
		});
		assert.include(["one", "two"], yield* fs.readFileString("/w/file"));
		yield* StagedFile.symlink("/w/file", "missing");
		assert.strictEqual(yield* fs.readLink("/w/file"), "missing");
		assert.deepStrictEqual(yield* fs.readDirectory("/w"), ["file"]);
	}).pipe(Effect.provide(layer)),
);
it.effect("neither publishes nor removes a substituted stage", () =>
	Effect.gen(function* () {
		const fs = yield* FileSystem.FileSystem;
		let name = "";
		const error = yield* Effect.flip(
			StagedFile.replace("/w/file", (temp) =>
				Effect.gen(function* () {
					name = temp;
					yield* fs.remove(temp);
					yield* fs.writeFileString(temp, "foreign");
				}),
			),
		);
		assert.strictEqual(error._tag, "StagingConflict");
		assert.strictEqual(yield* fs.readFileString(name), "foreign");
		assert.strictEqual(yield* fs.readFileString("/w/file"), "old");
	}).pipe(Effect.provide(layer)),
);
it.effect("reclaims only proven dead cache stages", () =>
	Effect.gen(function* () {
		const fs = yield* FileSystem.FileSystem;
		const temp = "/w/.effected-stage.23.ab";
		yield* fs.writeFileString(temp, "partial");
		const stat = yield* fs.lstat(temp);
		const proof = `${temp}.owned.${stat.dev}.${Option.getOrThrow(stat.ino)}`;
		yield* fs.link(temp, proof);
		yield* StagedFile.reclaim(proof, { ...owner, isAlive: () => true });
		assert.isTrue(yield* fs.exists(temp));
		yield* StagedFile.reclaim(proof, owner);
		assert.deepStrictEqual(yield* fs.readDirectory("/w"), ["file"]);
	}).pipe(Effect.provide(layer)),
);
