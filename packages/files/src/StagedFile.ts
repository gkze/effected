import { Effect, FileSystem, Option, Path, Random, Schema } from "effect";
import type { AtomicFileLockOwner } from "./AtomicFile.js";

/** A staging entry changed identity or the filesystem cannot prove ownership.
 * @public
 */
export class StagingConflict extends Schema.TaggedError<StagingConflict>()("StagingConflict", {
	path: Schema.String,
}) {}

type Info = FileSystem.File.Info;
const identity = (entry: Info) =>
	Option.isSome(entry.ino) && Number(entry.ino.value) > 0 ? `${entry.dev}.${entry.ino.value}` : undefined;
const same = (a: Info, b: Info) => a.type === b.type && identity(a) !== undefined && identity(a) === identity(b);
const absent = (fs: FileSystem.FileSystem, path: string) =>
	fs.lstat(path).pipe(
		Effect.map(Option.some),
		Effect.catchReason("PlatformError", "NotFound", () => Effect.succeed(Option.none<Info>())),
	);
const removeMine = (fs: FileSystem.FileSystem, path: string, entry: Info) =>
	Effect.gen(function* () {
		const found = yield* absent(fs, path);
		if (Option.isSome(found) && same(entry, found.value)) yield* fs.remove(path, { force: true });
	});
const prefix = ".effected-stage.";
const stage = <E, R>(
	file: string,
	create: (temporary: string) => Effect.Effect<void, E, R>,
	link?: string,
	cache?: { readonly owner: AtomicFileLockOwner; readonly text: string },
) =>
	Effect.scoped(
		Effect.gen(function* () {
			const fs = yield* FileSystem.FileSystem;
			const path = yield* Path.Path;
			const old = yield* absent(fs, file);
			const regular = Option.isSome(old) && old.value.type === "File" ? old.value : undefined;
			if (regular) yield* fs.access(file, { writable: true });
			const nonce = (yield* Random.nextInt).toString(36);
			const temp = path.join(path.dirname(file), `${prefix}${cache?.owner.pid ?? 0}.${nonce}`);
			const mode = regular === undefined ? undefined : regular.mode & 0o777;
			const acquire = Effect.gen(function* () {
				if (link !== undefined) {
					yield* fs.symlink(link, temp);
					const info = yield* fs.lstat(temp);
					if (info.type !== "SymbolicLink" || (yield* fs.readLink(temp)) !== link)
						return yield* new StagingConflict({ path: temp });
					return { info, handle: undefined };
				}
				const handle = yield* fs.open(temp, { flag: "wx", mode: mode ?? 0o666 });
				return { info: yield* handle.stat, handle };
			});
			const { info: entry, handle } = yield* Effect.acquireRelease(acquire, ({ info }) =>
				removeMine(fs, temp, info).pipe(Effect.ignore),
			);
			const check = Effect.gen(function* () {
				if (!same(entry, yield* fs.lstat(temp))) return yield* new StagingConflict({ path: temp });
			});
			yield* check;
			if (cache && handle) {
				const proof = `${temp}.owned.${identity(entry)}`;
				yield* Effect.acquireRelease(fs.link(temp, proof), () => removeMine(fs, proof, entry).pipe(Effect.ignore));
				yield* handle.writeAll(new TextEncoder().encode(cache.text));
			} else yield* create(temp);
			if (handle) yield* handle.sync;
			if (link === undefined && mode !== undefined) {
				yield* check;
				yield* fs.chmod(temp, mode);
			}
			yield* check;
			yield* fs.rename(temp, file);
		}),
	);

/** Atomic publication in a trusted directory on filesystems with stable inode numbers.
 * @public
 */
export class StagedFile {
	private constructor() {}
	/** Populate an exclusively opened sibling in place. Its identity is checked before rename. */
	static readonly replace = <E, R>(file: string, write: (temporary: string) => Effect.Effect<void, E, R>) =>
		stage(file, write);
	/** Create a sibling link, check it with lstat and readLink, then rename over the entry. */
	static readonly symlink = (file: string, target: string) => stage(file, () => Effect.void, target);
	/** Link the opened sibling to an ownership marker before writing and publishing cache text. */
	static readonly cache = (file: string, text: string, owner: AtomicFileLockOwner) =>
		stage(file, () => Effect.void, undefined, { owner, text });
	/** Inspect a local cache entry. Remove only dead writers' regular files identified by an ownership link.
	 * Returns true for reserved staging names, including unproven ones that must be left alone.
	 */
	static readonly reclaim = (file: string, owner: AtomicFileLockOwner) =>
		Effect.gen(function* () {
			const fs = yield* FileSystem.FileSystem;
			const path = yield* Path.Path;
			const name = path.basename(file);
			const match = /^(\.effected-stage\.([1-9]\d*)\.-?[a-z0-9]+)\.owned\.(\d+\.\d+)$/u.exec(name);
			if (!match || !Number.isSafeInteger(Number(match[2])) || owner.isAlive(Number(match[2])))
				return name.startsWith(prefix);
			const proof = yield* absent(fs, file);
			if (Option.isSome(proof) && proof.value.type === "File" && identity(proof.value) === match[3]) {
				yield* removeMine(fs, path.join(path.dirname(file), match[1] ?? ""), proof.value);
				yield* removeMine(fs, file, proof.value);
			}
			return true;
		});
}
