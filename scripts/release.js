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
	const sections = [];
	let section;
	let fence;
	for (const line of lines) {
		const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
		const heading = !fence && /^## v?(\d+\.\d+\.\d+)\s*$/.exec(line);
		if (heading) {
			section = heading[1] === version ? [] : undefined;
			if (section) sections.push(section);
			continue;
		}
		section?.push(line);
		if (fence) {
			if (marker?.[1].startsWith(fence) && !marker[2].trim()) fence = undefined;
		} else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
			fence = marker[1];
		}
	}
	const notes = sections[0]?.join("\n").trim();
	if (sections.length !== 1 || !notes) {
		throw new Error(`Expected one nonempty changelog entry for ${version}.`);
	}
	return notes;
}

function verifyRelease(directory) {
	const { name, version } = JSON.parse(readFileSync("package.json", "utf8"));
	const tag = `v${version}`;
	if (
		typeof version !== "string" ||
		!/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version) ||
		process.env.GITHUB_REF_TYPE !== "tag" ||
		process.env.GITHUB_REF_NAME !== tag
	) {
		throw new Error("The Git tag must match the stable package version.");
	}
	const repo = process.env.GITHUB_REPOSITORY;
	const output = process.env.GITHUB_OUTPUT;
	if (!repo || !output || !directory) {
		throw new Error(
			"A GitHub Actions repository and output directory are required.",
		);
	}
	if (typeof name !== "string" || !/^@sigrea\/[a-z0-9-]+$/.test(name)) {
		throw new Error("Expected an @sigrea package name.");
	}
	const ref = `refs/tags/${tag}`;
	const commit = git("rev-parse", "HEAD");
	if (
		git("cat-file", "-t", ref) !== "tag" ||
		git("rev-parse", `${ref}^{commit}`) !== commit
	) {
		throw new Error(
			`${tag} must be an annotated tag pointing to the checked-out commit.`,
		);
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
	const notes = releaseNotes(version);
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
	verifyRelease(process.argv[2]);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
