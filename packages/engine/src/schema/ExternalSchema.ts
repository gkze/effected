import { InstanceValidatorError } from "@effected/schemastore";
import { Effect, FileSystem, Schema } from "effect";
import { codecEngine } from "./internal/ajv.js";

/** Offline validation policy for trusted JSON Schema documents.
 * @public
 */
export type ExternalSchemaOptions = { readonly ignoreExternalRefs?: boolean };
const document = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));
const invalid = (cause: unknown) => InstanceValidatorError.make({ cause });

// Only visit schema positions. A $ref in an enum, default or example is ordinary data.
function offline(value: unknown): unknown {
	if (typeof value !== "object" || !value || Array.isArray(value)) return value;
	return Object.fromEntries(
		Object.entries(value)
			.filter(([key, v]) => key !== "$ref" || typeof v !== "string" || v.startsWith("#"))
			.map(([key, v]) => {
				switch (key) {
					case "properties":
					case "patternProperties":
					case "$defs":
					case "definitions":
					case "dependencies":
					case "dependentSchemas":
						return [
							key,
							typeof v === "object" && v && !Array.isArray(v)
								? Object.fromEntries(Object.entries(v).map(([name, child]) => [name, offline(child)]))
								: v,
						];
					case "items":
					case "allOf":
					case "anyOf":
					case "oneOf":
					case "prefixItems":
						return [key, Array.isArray(v) ? v.map(offline) : offline(v)];
					case "if":
					case "then":
					case "else":
					case "not":
					case "additionalProperties":
					case "additionalItems":
					case "contains":
					case "propertyNames":
					case "unevaluatedItems":
					case "unevaluatedProperties":
						return [key, offline(v)];
					default:
						return [key, v];
				}
			}),
	);
}

/** Compile trusted external JSON Schema documents as synchronous Effect codecs.
 * @public
 */
export class ExternalSchema {
	private constructor() {}
	/** Compile once. Unresolved references fail unless external references are explicitly omitted. */
	static readonly fromDocument = (
		raw: Record<string, unknown>,
		options?: ExternalSchemaOptions,
	): Effect.Effect<Schema.Codec<unknown>, InstanceValidatorError> =>
		Effect.try({
			try: () => {
				const engine = codecEngine(raw);
				const validate = engine.compile(options?.ignoreExternalRefs ? (offline(raw) as Record<string, unknown>) : raw);
				if ("$async" in validate) throw new Error("Async JSON Schemas are unsupported");
				return Schema.Unknown.check(
					Schema.makeFilter<unknown>((value) => {
						if (validate(value)) return true;
						return (
							validate.errors?.map((error) => ({
								path: error.instancePath
									.split("/")
									.slice(1)
									.map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~")),
								issue: error.message ?? error.keyword,
							})) ?? "Invalid instance"
						);
					}),
				);
			},
			catch: invalid,
		});
	/** Parse a JSON document and compile its declared dialect. */
	static readonly fromJson = (text: string, options?: ExternalSchemaOptions) =>
		Schema.decodeUnknownEffect(document)(text).pipe(
			Effect.mapError(invalid),
			Effect.flatMap((raw) => ExternalSchema.fromDocument(raw, options)),
		);
	/** Read through the provided filesystem. */
	static readonly fromFile = (file: string, options?: ExternalSchemaOptions) =>
		Effect.gen(function* () {
			const fs = yield* FileSystem.FileSystem;
			return yield* ExternalSchema.fromJson(yield* fs.readFileString(file), options);
		});
}
