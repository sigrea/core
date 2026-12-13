import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as api from "@sigrea/core";

const require = createRequire(import.meta.url);
const required = require("@sigrea/core");
assert.equal(required, api, "import and require must share one instance");

for (const name of ["signal", "computed", "molecule", "get", "toSignal"]) {
	assert.equal(typeof api[name], "function", `${name} export is missing`);
}
const count = api.signal(1);
const doubled = required.computed(() => count.value * 2);
assert.equal(doubled.value, 2);
const values = [];
const stop = required.watch(doubled, (value) => values.push(value), {
	flush: "sync",
});
count.value = 3;
assert.equal(doubled.value, 6);
assert.deepEqual(values, [6]);
stop();
