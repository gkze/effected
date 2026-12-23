import { Effect, FileSystem, Path, Schema } from "effect";

const manifest = Schema.fromJsonString(
	Schema.Struct({
		workspaces: Schema.Array(
			Schema.String.check(
				Schema.makeFilter(
					(pattern) =>
						pattern
							.split("/")
							.every(
								(part) => part !== "" && part !== "." && part !== ".." && !/[\\:\0*]/u.test(part.replace(/\*$/u, "")),
							) || "Expected relative path components with optional trailing stars",
				),
			),
		),
	}),
);

/** Enumerate package.json workspace directories under a trusted root without following links.
 * @public
 */
export class DeclaredWorkspaces {
	private constructor() {}
	/** Return slash-separated paths in declaration order. Sort each wildcard expansion and retain the first match. */
	static readonly directories = (root: string) =>
		Effect.gen(function* () {
			const fs = yield* FileSystem.FileSystem;
			const path = yield* Path.Path;
			const { workspaces } = yield* Schema.decodeUnknownEffect(manifest)(
				yield* fs.readFileString(path.join(root, "package.json")),
			);
			const matches = (relative: string, type: "File" | "Directory") =>
				fs.lstat(path.join(root, relative)).pipe(
					Effect.map((info) => info.type === type),
					Effect.catchReason("PlatformError", "NotFound", () => Effect.succeed(false)),
				);
			const result = new Set<string>();
			for (const pattern of workspaces) {
				let parents = [""];
				for (const component of pattern.split("/")) {
					const next: string[] = [];
					for (const parent of parents) {
						const names = component.endsWith("*")
							? (yield* fs.readDirectory(path.join(root, parent)))
									.filter((name) => name.startsWith(component.slice(0, -1)))
									.sort()
							: [component];
						for (const name of names) {
							const child = parent ? `${parent}/${name}` : name;
							if (yield* matches(child, "Directory")) next.push(child);
						}
					}
					parents = next;
				}
				for (const dir of parents) if (yield* matches(`${dir}/package.json`, "File")) result.add(dir);
			}
			return [...result];
		});
}
