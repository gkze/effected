import { test } from "bun:test";
import assert from "node:assert/strict";
import { ExeRequiresNode, runExeBuild } from "../../src/exe/build.js";

test("Bun rejects the executable pass before loading the compiler", async () => {
	await assert.rejects(
		runExeBuild({
			cwd: ".",
			outDir: "dist",
			specs: [
				{
					fileName: "demo",
					entry: "demo.ts",
					targets: [],
					seaConfig: { disableExperimentalSEAWarning: true, useCodeCache: false, useSnapshot: false },
				},
			],
		}),
		ExeRequiresNode,
	);
});
