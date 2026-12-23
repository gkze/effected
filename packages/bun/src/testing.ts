/** Scoped fixtures for Bun's native test runner.
 * @packageDocumentation
 */
import * as BunServices from "@effect/platform-bun/BunServices";
import { test } from "bun:test";
import { Effect, FileSystem, Path, type Scope } from "effect";

/** Register a test with real Bun services. Await finalizers before reporting its result.
 * @public
 */
export function effect<E>(
	name: string,
	body: () => Effect.Effect<void, E, Scope.Scope | BunServices.BunServices>,
): void {
	test(name, () => Effect.runPromise(Effect.suspend(body).pipe(Effect.scoped, Effect.provide(BunServices.layer))));
}

/** Create a canonical temporary directory removed when the caller's scope closes.
 * @public
 */
export const temporaryDirectory = Effect.gen(function* () {
	const fs = yield* FileSystem.FileSystem;
	return yield* fs.realPath(yield* fs.makeTempDirectoryScoped());
});

/** Create parents and write a UTF-8 fixture. Returns its path.
 * @public
 */
export const writeFile = (file: string, text: string) =>
	Effect.gen(function* () {
		const fs = yield* FileSystem.FileSystem;
		const path = yield* Path.Path;
		yield* fs.makeDirectory(path.dirname(file), { recursive: true });
		yield* fs.writeFileString(file, text);
		return file;
	});
