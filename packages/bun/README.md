# @effected/bun

[![License: MIT](https://img.shields.io/badge/License-MIT-4caf50.svg)](https://opensource.org/licenses/MIT)
[![Node.js %3E%3D24.11.0](https://img.shields.io/badge/Node.js-%3E%3D24.11.0-5fa04e.svg)](https://nodejs.org/)

Everything bun owns alone: its lockfile document and `BunExtension`, over the npm vocabulary it shares.

> **Stability: unstable.** This package is part of the `@effected/*` kit and is
> in `0.x` development; pin an exact version.

## Install

```bash
pnpm add @effected/bun effect
```

Requires Node.js >=24.11.0. ESM only.

### Bun runtime and test entry points

Install the matching `@effect/platform-bun` peer and use the opt-in
`@effected/plugin/tsconfig/bun.json` preset with `@types/bun`. The root
entry remains usable on Node.

```ts
import { main } from "@effected/bun/runtime";
import { Console } from "effect";
import { Command } from "effect/cli";

main(import.meta, Command.make("hello", {}, () => Console.log("hello")));
```

Imports leave the program idle. The entry module provides `BunServices.layer`
and runs the command through `BunRuntime.runMain`. Pass a version as the third
argument to replace the script default of `0.0.0`.

```ts
import { effect, temporaryDirectory, writeFile } from "@effected/bun/testing";
import { Effect } from "effect";

effect("writes a scoped fixture", () => Effect.gen(function* () {
  const dir = yield* temporaryDirectory;
  yield* writeFile(`${dir}/nested/file`, "hello");
}));
```

Run with `bun test`. Each test closes its scope before completing.
The Effected CLI can build packages and actions on Bun. Use Node for the
executable pass or pass `--no-exe`.
