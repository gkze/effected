import { assert, it } from "@effect/vitest";
import { MemoryFileSystem } from "@effected/memfs";
import { Effect, Schema } from "effect";
import { ExternalSchema } from "../../src/schema/ExternalSchema.js";

it.effect("loads offline documents and preserves local references and exclusive alternatives", () =>
	Effect.gen(function* () {
		const codec = yield* ExternalSchema.fromFile("/doc", { ignoreExternalRefs: true });
		assert.isTrue(Schema.is(codec)({ n: 3 }));
		assert.isFalse(Schema.is(codec)({ n: 15 }));
		assert.isTrue(yield* Effect.isFailure(ExternalSchema.fromFile("/doc")));
		assert.isTrue(yield* Effect.isFailure(ExternalSchema.fromJson("{")));
	}).pipe(
		Effect.provide(
			MemoryFileSystem.layerWithPath({
				"/doc": JSON.stringify({
					definitions: { factor: { oneOf: [{ multipleOf: 3 }, { multipleOf: 5 }] } },
					properties: { n: { $ref: "#/definitions/factor" }, other: { $ref: "other.json" } },
				}),
			}),
		),
	),
);
it.effect("selects each dialect and composes with typed decoding", () =>
	Effect.gen(function* () {
		for (const draft of ["2019-09", "2020-12"]) {
			const codec = yield* ExternalSchema.fromDocument({
				$schema: `https://json-schema.org/draft/${draft}/schema`,
				dependentRequired: { a: ["b"] },
			});
			assert.isFalse(Schema.is(codec)({ a: 1 }));
		}
		for (const draft of ["04", "07"]) {
			const codec = yield* ExternalSchema.fromDocument({
				$schema: `http://json-schema.org/draft-${draft}/schema#`,
				type: "string",
				minLength: 2,
			});
			assert.strictEqual(yield* Schema.decodeUnknownEffect(codec.pipe(Schema.decodeTo(Schema.String)))("ok"), "ok");
			assert.isFalse(Schema.is(codec)("a"));
		}
	}),
);
