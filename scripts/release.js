import { execFileSync, spawnSync } from "node:child_process";
import {
	appendFileSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

function releaseNotes(version) {
	const lines = readFileSync("CHANGELOG.md", "utf8").split(/\r?\n/);
	const heading = `## v${version}`;
	const notes = [];
	let headings = 0;
	let fence;
	for (const line of lines) {
		const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
		if (!fence && /^ {0,3}##(?:[ \t]|$)/.test(line)) {
			if (headings === 0 && line !== heading) {
				throw new Error(`The first changelog section must be ${heading}.`);
			}
			const entry = /^ {0,3}##[ \t]+v?(\d+\.\d+\.\d+)(?:[ \t]+#+)?[ \t]*$/.exec(
				line,
			);
			if (headings > 0 && entry?.[1] === version) {
				throw new Error(`Duplicate changelog section: ${heading}.`);
			}
			if (headings === 1 && !entry) {
				throw new Error(`Use ### for headings within ${heading}.`);
			}
			headings++;
			continue;
		}
		if (headings === 1) notes.push(line);
		if (fence) {
			if (marker?.[1].startsWith(fence) && !marker[2].trim()) fence = undefined;
		} else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
			fence = marker[1];
		}
	}
	if (headings === 1 && fence) {
		throw new Error(`Close the fenced code block in ${heading}.`);
	}
	const body = notes.join("\n").trim();
	if (!body) {
		throw new Error(`Expected a nonempty changelog section for ${heading}.`);
	}
	return body;
}

function readRelease() {
	const { name, version } = JSON.parse(readFileSync("package.json", "utf8"));
	if (
		typeof version !== "string" ||
		!/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)
	) {
		throw new Error("Expected a stable version in package.json.");
	}
	if (typeof name !== "string" || !/^@sigrea\/[a-z0-9-]+$/.test(name)) {
		throw new Error("Expected an @sigrea package name.");
	}
	return { name, tag: `v${version}`, notes: releaseNotes(version) };
}

function verifyRelease(directory, { name, tag, notes }) {
	if (
		process.env.GITHUB_REF_TYPE !== "tag" ||
		process.env.GITHUB_REF_NAME !== tag
	) {
		throw new Error("The Git tag must match the stable package version.");
	}
	const repo = process.env.GITHUB_REPOSITORY;
	const output = process.env.GITHUB_OUTPUT;
	if (!repo || !output) {
		throw new Error(
			"GitHub Actions repository and output variables are required.",
		);
	}
	const ref = `refs/tags/${tag}`;
	const commit = git("rev-parse", "HEAD");
	if (git("rev-parse", `${ref}^{commit}`) !== commit) {
		throw new Error(`${tag} must point to the checked-out commit.`);
	}
	const ancestry = spawnSync(
		"git",
		["merge-base", "--is-ancestor", commit, "origin/main"],
		{
			stdio: "inherit",
		},
	);
	if (ancestry.error) throw ancestry.error;
	if (ancestry.status !== 0)
		throw new Error(`${commit} is not reachable from origin/main.`);
	const run = execFileSync(
		"gh",
		[
			"api",
			"--method",
			"GET",
			`repos/${repo}/actions/workflows/ci.yml/runs`,
			"-f",
			"branch=main",
			"-f",
			"event=push",
			"-f",
			`head_sha=${commit}`,
			"-f",
			"status=success",
			"--jq",
			'.workflow_runs[0].html_url // ""',
		],
		{ encoding: "utf8" },
	).trim();
	if (!run)
		throw new Error(
			`Wait for main CI to pass on ${commit}, then rerun this workflow.`,
		);
	console.log(`Verified main CI ${run}`);
	mkdirSync(directory, { recursive: true });
	writeFileSync(join(directory, "notes.md"), notes + "\n");
	appendFileSync(
		output,
		`name=${name}\nnode-version=${process.versions.node}\n`,
	);
}

try {
	const [destination, ...extra] = process.argv.slice(2);
	if (!destination || extra.length > 0) {
		throw new Error(
			"Usage: node scripts/release.js --check | <output directory>",
		);
	}
	const release = readRelease();
	if (destination !== "--check") verifyRelease(destination, release);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
