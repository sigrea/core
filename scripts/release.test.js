// @vitest-environment node

import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vite-plus/test";

const script = fileURLToPath(new URL("./release.js", import.meta.url));
const temporaryDirectories = [];

afterEach(() => {
	for (const directory of temporaryDirectories.splice(0)) {
		rmSync(directory, { recursive: true, force: true });
	}
});

function fixture(
	changelog = "# Changelog\n\n## v1.0.1\n\nFix disposal.\n",
	version = "1.0.1",
) {
	const cwd = mkdtempSync(join(tmpdir(), "sigrea-release-test-"));
	temporaryDirectories.push(cwd);
	writeFileSync(
		join(cwd, "package.json"),
		JSON.stringify({ name: "@sigrea/fixture", version }),
	);
	writeFileSync(join(cwd, "CHANGELOG.md"), changelog);
	return cwd;
}

function check(changelog, version) {
	return spawnSync(process.execPath, [script, "--check"], {
		cwd: fixture(changelog, version),
		encoding: "utf8",
	});
}

function taggedFixture(changelog) {
	const cwd = fixture(changelog);
	const git = (...args) =>
		execFileSync("git", args, {
			cwd,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		}).trim();
	git("init", "-b", "main");
	git("config", "user.name", "Release fixture");
	git("config", "user.email", "fixture@example.invalid");
	git("config", "commit.gpgSign", "false");
	git("config", "tag.gpgSign", "false");
	git("config", "core.hooksPath", join(cwd, "hooks"));
	git("add", "CHANGELOG.md", "package.json");
	git("commit", "-m", "chore: release v1.0.1");
	git("tag", "v1.0.1");
	git("update-ref", "refs/remotes/origin/main", "HEAD");
	const outputDir = join(cwd, "release");
	const outputs = join(cwd, "outputs");
	const request = join(cwd, "request.json");
	writeFileSync(
		join(cwd, "gh"),
		`#!${process.execPath}
const { writeFileSync } = require('node:fs');
writeFileSync(process.env.RELEASE_TEST_REQUEST, JSON.stringify(process.argv.slice(2)));
if (process.env.RELEASE_TEST_CI === 'error') process.exit(1);
if (process.env.RELEASE_TEST_CI === 'success') console.log('https://github.example/actions/runs/1');
`,
		{ mode: 0o755 },
	);
	return {
		git,
		notes: () => readFileSync(join(outputDir, "notes.md"), "utf8"),
		outputs: () => readFileSync(outputs, "utf8"),
		request: () => JSON.parse(readFileSync(request, "utf8")),
		run(overrides = {}) {
			return spawnSync(process.execPath, [script, outputDir], {
				cwd,
				encoding: "utf8",
				env: {
					...process.env,
					PATH: `${cwd}:${process.env.PATH}`,
					GITHUB_REF_TYPE: "tag",
					GITHUB_REF_NAME: "v1.0.1",
					GITHUB_REPOSITORY: "sigrea/fixture",
					GITHUB_OUTPUT: outputs,
					RELEASE_TEST_REQUEST: request,
					RELEASE_TEST_CI: "success",
					...overrides,
				},
			});
		},
	};
}

test("checks CI for the tagged main commit and writes its changelog entry", () => {
	const f = taggedFixture();
	const commit = f.git("rev-parse", "HEAD");
	const result = f.run();
	expect(result.status, result.stderr).toBe(0);
	expect(f.request()).toEqual([
		"api",
		"--method",
		"GET",
		"repos/sigrea/fixture/actions/workflows/ci.yml/runs",
		"-f",
		"branch=main",
		"-f",
		"event=push",
		"-f",
		`head_sha=${commit}`,
		"-f",
		"status=success",
		"--jq",
		expect.any(String),
	]);
	expect(f.notes()).toBe("Fix disposal.\n");
	expect(f.outputs()).toBe(
		`name=@sigrea/fixture\nnode-version=${process.versions.node}\n`,
	);
});

test("keeps nested headings and version lines inside fenced code in release notes", () => {
	const notes =
		"### Examples\n\n```markdown\n## v1.0.1\n```\n\nFix disposal.\n";
	const f = taggedFixture(
		`# Changelog\n\n## v1.0.1\n\n${notes}\n## 1.0.0\n\nInitial release.\n`,
	);
	const result = f.run();
	expect(result.status, result.stderr).toBe(0);
	expect(f.notes()).toBe(notes);
});

test("checks release inputs without a Git repository or tag", () => {
	const result = check("# Changelog\n\n## v1.0.1\n\nFix disposal.");
	expect(result.status, result.stderr).toBe(0);
});

test.each([
	["missing", "", "Expected a nonempty"],
	[
		"out of order",
		"## v1.0.0\nOlder version.\n## v1.0.1\nFix disposal.",
		"The first changelog section must be",
	],
	[
		"unprefixed",
		"## 1.0.1\nFix disposal.",
		"The first changelog section must be",
	],
	["empty", "## v1.0.1\n\n## v1.0.0\nOlder version.", "Expected a nonempty"],
	[
		"duplicate",
		"## v1.0.1\nFirst entry.\n## 1.0.1  \nSecond entry.",
		"Duplicate changelog section",
	],
	[
		"nested H2",
		"## v1.0.1\nFix disposal.\n## Breaking changes\nSome details.",
		"Use ### for headings",
	],
	[
		"unclosed fence",
		"## v1.0.1\nFix disposal.\n```markdown\n## v1.0.0\nOlder release.",
		"Close the fenced code block",
	],
])("rejects a %s changelog section before tagging", (_, sections, message) => {
	const result = check(`# Changelog\n\n${sections}\n`);
	expect(result.status).toBe(1);
	expect(result.stderr).toContain(message);
});

test("rejects a prerelease version before tagging", () => {
	const result = check(
		"# Changelog\n\n## v1.0.1-rc.1\n\nFix disposal.",
		"1.0.1-rc.1",
	);
	expect(result.status).toBe(1);
	expect(result.stderr).toContain("Expected a stable version");
});

test.each(["missing", "error"])("stops when exact main CI is %s", (state) => {
	const f = taggedFixture();
	const result = f.run({ RELEASE_TEST_CI: state });
	expect(result.status).toBe(1);
	expect(f.notes).toThrow();
});

test("rejects a version mismatch", () => {
	const f = taggedFixture();
	const result = f.run({ GITHUB_REF_NAME: "v1.0.0" });
	expect(result.status).toBe(1);
	expect(result.stderr).toContain(
		"The Git tag must match the stable package version.",
	);
});

test("rejects a tag pointing to a different commit", () => {
	const f = taggedFixture();
	f.git("commit", "--allow-empty", "-m", "chore: another commit");
	const result = f.run();
	expect(result.status).toBe(1);
	expect(result.stderr).toContain("must point to the checked-out commit");
});

test("rejects a tag outside main", () => {
	const f = taggedFixture();
	f.git("commit", "--allow-empty", "-m", "chore: unmerged change");
	f.git("tag", "-f", "v1.0.1");
	const result = f.run();
	expect(result.status).toBe(1);
	expect(result.stderr).toContain("is not reachable from origin/main.");
});
