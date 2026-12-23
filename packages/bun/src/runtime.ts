/** Bun script entry points.
 * @packageDocumentation
 */
import * as BunRuntime from "@effect/platform-bun/BunRuntime";
import * as BunServices from "@effect/platform-bun/BunServices";
import { Effect } from "effect";
import { Command } from "effect/cli";

/** Run a command only when the calling module is the program entry point.
 * @public
 */
export function main<Name extends string, Input, ContextInput, E>(
	meta: ImportMeta,
	command: Command.Command<Name, Input, ContextInput, E, BunServices.BunServices>,
	version = "0.0.0",
): void {
	if (meta.main) BunRuntime.runMain(Command.run(command, { version }).pipe(Effect.provide(BunServices.layer)));
}
