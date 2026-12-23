import { test } from "bun:test";
import assert from "node:assert/strict";
import { Effect, FileSystem } from "effect";
import { effect, temporaryDirectory, writeFile } from "../src/testing.js";
import "./fixtures/script.js";

effect("provides Bun services and closes scoped fixtures", () =>
	Effect.gen(function* () {
		const fs = yield* FileSystem.FileSystem;
		const dir = yield* Effect.scoped(
			Effect.gen(function* () {
				const root = yield* temporaryDirectory;
				const path = yield* writeFile(`${root}/nested/file`, "content");
				assert.equal(yield* fs.readFileString(path), "content");
				return root;
			}),
		);
		assert.equal(yield* fs.exists(dir), false);
	}),
);
test("runs only as the entry point and propagates failures", async () => {
	const script = `${import.meta.dir}/fixtures/script.ts`;
	const run = (...args: string[]) =>
		Bun.spawn([process.execPath, script, ...args], { stdout: "pipe", stderr: "ignore" });
	const version = run("--version");
	assert.equal(await version.exited, 0);
	assert.match(await new Response(version.stdout).text(), /1\.2\.3/);
	assert.notEqual(await run().exited, 0);
});
