import {Effect} from "effect";
import {Command} from "effect/cli";
import {main} from "../../src/runtime.js";

main(import.meta,Command.make("sample",{},()=>Effect.fail("intentional failure")),"1.2.3");
