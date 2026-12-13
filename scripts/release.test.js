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

function fixture() {
	const cwd = mkdtempSync(join(tmpdir(), "sigrea-release-test-"));
	temporaryDirectories.push(cwd);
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
	writeFileSync(
		join(cwd, "package.json"),
		'{"name":"@sigrea/fixture","version":"1.0.1"}',
	);
	function changelog(value) {
		writeFileSync(join(cwd, "CHANGELOG.md"), value);
	}
	changelog(
		"# Changelog\n\n## v1.0.1\n\nFix disposal.\n\n## 1.0.0\n\nInitial release.\n",
	);
	git("add", "CHANGELOG.md", "package.json");
	git("commit", "-m", "chore: release v1.0.1");
	git("tag", "-a", "v1.0.1", "-m", "v1.0.1");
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
		changelog,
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
	const f = fixture();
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
	const f = fixture();
	const notes =
		"### Examples\n\n```markdown\n## v1.0.1\n```\n\nFix disposal.\n";
	f.changelog(
		`# Changelog\n\n## v1.0.1\n\n${notes}\n## 1.0.0\n\nInitial release.\n`,
	);
	const result = f.run();
	expect(result.status, result.stderr).toBe(0);
	expect(f.notes()).toBe(notes);
});

test.each([
	"## v1.0.0\nOlder version.",
	"## v1.0.1\n\n## v1.0.0\nOlder version.",
	"## v1.0.1\nFirst entry.\n## 1.0.1\nSecond entry.",
])("rejects missing, empty or duplicate changelog entries (%j)", (sections) => {
	const f = fixture();
	f.changelog(`# Changelog\n\n${sections}\n`);
	const result = f.run();
	expect(result.status).toBe(1);
	expect(result.stderr).toContain(
		"Expected one nonempty changelog entry for 1.0.1.",
	);
});

test.each(["missing", "error"])("stops when exact main CI is %s", (state) => {
	const f = fixture();
	const result = f.run({ RELEASE_TEST_CI: state });
	expect(result.status).toBe(1);
	expect(f.notes).toThrow();
});

test("rejects a version mismatch", () => {
	const f = fixture();
	const result = f.run({ GITHUB_REF_NAME: "v1.0.0" });
	expect(result.status).toBe(1);
	expect(result.stderr).toContain(
		"The Git tag must match the stable package version.",
	);
});

test("rejects a lightweight tag", () => {
	const f = fixture();
	f.git("tag", "-d", "v1.0.1");
	f.git("tag", "v1.0.1");
	const result = f.run();
	expect(result.status).toBe(1);
	expect(result.stderr).toContain("must be an annotated tag");
});

test("rejects a tag outside main", () => {
	const f = fixture();
	f.git("commit", "--allow-empty", "-m", "chore: unmerged change");
	f.git("tag", "-f", "-a", "v1.0.1", "-m", "v1.0.1");
	const result = f.run();
	expect(result.status).toBe(1);
	expect(result.stderr).toContain("is not reachable from origin/main.");
});
