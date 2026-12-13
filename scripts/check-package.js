import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const vp = process.env.VP_CLI_BIN ?? "vp";
const root = fileURLToPath(new URL("..", import.meta.url));
const { name, version } = JSON.parse(
	readFileSync(join(root, "package.json"), "utf8"),
);
const consumer = mkdtempSync(join(tmpdir(), "sigrea-package-"));
const tarball = join(consumer, "package.tgz");
const output = process.argv[2];

function runOnMinimumNode(args) {
	execFileSync(vp, ["env", "exec", "--node", "26.0.0", ...args], {
		cwd: consumer,
		stdio: "inherit",
	});
}

try {
	execFileSync("pnpm", ["pack", "--out", tarball], {
		cwd: root,
		stdio: "inherit",
	});
	writeFileSync(join(consumer, "package.json"), '{"private":true}\n');
	copyFileSync(
		new URL("./package-smoke.mjs", import.meta.url),
		join(consumer, "package-smoke.mjs"),
	);
	runOnMinimumNode([
		"npm",
		"install",
		"--ignore-scripts",
		"--engine-strict",
		"--strict-peer-deps",
		"--no-audit",
		"--no-fund",
		"./package.tgz",
	]);
	const installed = JSON.parse(
		readFileSync(join(consumer, "node_modules", name, "package.json"), "utf8"),
	);
	assert.equal(
		installed.version,
		version,
		`Unexpected packed version of ${name}`,
	);

	runOnMinimumNode(["node", "package-smoke.mjs"]);
	if (output) {
		const directory = resolve(output);
		mkdirSync(directory, { recursive: true });
		copyFileSync(tarball, join(directory, "package.tgz"));
	}
} finally {
	rmSync(consumer, { recursive: true, force: true });
}
