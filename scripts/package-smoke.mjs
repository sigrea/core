import assert from "node:assert/strict";

export const peers = [];

export async function smoke(load) {
	const api = await load("@sigrea/core");
	for (const name of ["signal", "computed", "molecule", "get", "toSignal"]) {
		assert.equal(typeof api[name], "function", `${name} export is missing`);
	}
	const count = api.signal(1);
	const doubled = api.computed(() => count.value * 2);
	assert.equal(doubled.value, 2);
	count.value = 3;
	assert.equal(doubled.value, 6);
}
