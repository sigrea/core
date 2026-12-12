import { execFileSync, spawnSync } from "node:child_process";
import {
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseChangelogMarkdown } from "changelogen";
import semver from "semver";

const run = (command, args, options = {}) =>
	execFileSync(command, args, { stdio: "inherit", ...options });
const gitOutput = (...args) => execFileSync("git", args, { encoding: "utf8" });
const git = (...args) => gitOutput(...args).trim();
const readPackage = () => JSON.parse(readFileSync("package.json", "utf8"));

function stableVersion(version) {
	if (
		!version ||
		semver.valid(version) !== version ||
		semver.prerelease(version)
	) {
		throw new Error("Use a stable x.y.z version.");
	}
	return version;
}

function cleanMain(dirtyMessage = "Git status must be clean.") {
	if (git("branch", "--show-current") !== "main") {
		throw new Error("Run this command on main.");
	}
	if (git("status", "--porcelain")) {
		throw new Error(dirtyMessage);
	}
}

function releaseNotes(version) {
	const release = parseChangelogMarkdown(
		readFileSync("CHANGELOG.md", "utf8"),
	).releases.find((entry) => entry.version === version);
	if (!release?.body?.trim()) {
		throw new Error(`Missing changelog entry for ${version}.`);
	}
	return release.body;
}

function releaseFiles(base, version, notes) {
	const manifest = gitOutput("show", base + ":package.json");
	const pkg = JSON.parse(manifest);
	if (!semver.gt(version, pkg.version)) {
		throw new Error(
			"The release version must exceed the version on origin/main.",
		);
	}
	const oldVersion = `\n\t"version": "${pkg.version}",\n`;
	const bumped = manifest.replace(oldVersion, `\n\t"version": "${version}",\n`);
	if (JSON.parse(bumped).version !== version) {
		throw new Error("Could not update the top-level version in package.json.");
	}
	const changelog = gitOutput("show", base + ":CHANGELOG.md");
	if (
		parseChangelogMarkdown(changelog).releases.some(
			(entry) => entry.version === version,
		)
	) {
		throw new Error("The changelog already contains this version.");
	}
	const [heading] = /^# [^\n]+\n\n/.exec(changelog) ?? [];
	if (!heading)
		throw new Error("Expected a title at the start of CHANGELOG.md.");
	return {
		"CHANGELOG.md": `${heading}## v${version}\n\n${notes}\n\n${changelog.slice(heading.length)}`,
		"package.json": bumped,
	};
}

function assertReleaseCommit(base, commit, tag, message, files) {
	const error = `Cannot tag ${commit} as ${tag}`;
	if (git("rev-list", "--parents", "-n1", commit) !== `${commit} ${base}`) {
		throw new Error(`${error} because its only parent must be origin/main.`);
	}

	const recovery =
		'Inspect it with git show and rerun with the same version and notes. See "Recovering a release commit" in CONTRIBUTING.md.';
	if (git("show", "-s", "--format=%B", commit) !== message) {
		throw new Error(
			`${error} because its message must be "${message}". ${recovery}`,
		);
	}

	const changes = git("diff", "--raw", "--no-renames", base, commit).split(
		"\n",
	);
	const filesMatch =
		changes.every((change) =>
			/^:(100(?:644|755)) \1 [\da-f]+ [\da-f]+ M\t/.test(change),
		) &&
		changes
			.map((change) => change.split("\t")[1])
			.sort()
			.join("\n") === Object.keys(files).join("\n") &&
		Object.entries(files).every(
			([path, contents]) => gitOutput("show", commit + ":" + path) === contents,
		);
	if (!filesMatch) {
		throw new Error(
			`${error} because its files differ from the expected release. ${recovery}`,
		);
	}
}

function prepareRelease(
	notesFile,
	version = process.env.SIGREA_RELEASE_VERSION,
) {
	cleanMain();
	stableVersion(version);
	if (!notesFile)
		throw new Error("Pass a Markdown file with the release notes.");
	const notes = readFileSync(notesFile, "utf8").replaceAll("\r\n", "\n").trim();
	const tag = "v" + version;
	const sections = parseChangelogMarkdown(
		"## " + tag + "\n\n" + notes,
	).releases;
	if (!notes || sections.length !== 1 || sections[0].body !== notes) {
		throw new Error("Write nonempty release notes without a version heading.");
	}
	run("git", ["fetch", "origin", "main", "--tags"]);
	if (git("tag", "--list", tag)) {
		throw new Error(`${tag} already exists.`);
	}
	const base = git("rev-parse", "origin/main");
	const message = "chore(release): " + tag;
	const files = releaseFiles(base, version, notes);
	let commit = git("rev-parse", "HEAD");
	if (commit === base) {
		run("vp", ["run", "cicheck"]);
		cleanMain();
		if (git("rev-parse", "HEAD") !== base) {
			throw new Error("HEAD changed while checking the release.");
		}
		for (const [path, contents] of Object.entries(files)) {
			writeFileSync(path, contents);
		}
		run("git", ["add", "--", ...Object.keys(files)]);
		try {
			run("git", ["commit", "-m", message]);
		} catch (error) {
			throw new Error(
				"Resolve the commit failure and inspect the staged release files before continuing.",
				{ cause: error },
			);
		}
		commit = git("rev-parse", "HEAD");
	}
	assertReleaseCommit(base, commit, tag, message, files);
	cleanMain(
		"The release commit matches, but the working tree changed before tagging. Review git status and rerun with the same version and notes once main is clean.",
	);
	if (git("rev-parse", "HEAD") !== commit) {
		throw new Error("HEAD changed before tagging the release.");
	}
	try {
		run("git", ["tag", "-a", tag, commit, "-m", tag]);
	} catch (error) {
		throw new Error(
			"Release commit " +
				commit +
				" exists. Resolve the tag failure, then rerun with the same version and notes.",
			{ cause: error },
		);
	}
}

async function pushRelease() {
	cleanMain();
	const tag = `v${stableVersion(readPackage().version)}`;
	if (
		git("cat-file", "-t", `refs/tags/${tag}`) !== "tag" ||
		git("rev-parse", `refs/tags/${tag}^{commit}`) !== git("rev-parse", "HEAD")
	) {
		throw new Error(`${tag} must be an annotated tag pointing to HEAD.`);
	}
	run("git", ["fetch", "origin", "main", "--tags"]);
	const remote = git("rev-parse", "origin/main");
	if (
		remote !== git("rev-parse", "HEAD") &&
		remote !== git("rev-parse", "HEAD^")
	) {
		throw new Error(
			"origin/main changed or main contains extra unpublished commits.",
		);
	}
	const prompt = createInterface({
		input: process.stdin,
		output: process.stdout,
	});
	try {
		const answer = await prompt.question(
			`Push main and ${tag} to origin? [y/N] `,
		);
		if (!/^(y|yes)$/i.test(answer.trim())) throw new Error("Cancelled.");
	} finally {
		prompt.close();
	}
	run("git", [
		"push",
		"--atomic",
		"--no-follow-tags",
		"origin",
		"refs/heads/main:refs/heads/main",
		`refs/tags/${tag}:refs/tags/${tag}`,
	]);
}

function alreadyPublished(name, version) {
	const result = spawnSync(
		"npm",
		["view", `${name}@${version}`, "version", "--json"],
		{
			encoding: "utf8",
		},
	);
	if (result.error) throw result.error;
	const response = JSON.parse(result.stdout || "null");
	if (result.status === 0 && response === version) return true;
	if (result.status !== 0 && response?.error?.code === "E404") return false;
	throw new Error(
		result.stderr || "Unable to determine the published npm version.",
	);
}

function publishRelease() {
	const { name, version } = readPackage();
	stableVersion(version);
	const tag = `v${version}`;
	if (
		process.env.GITHUB_REF_TYPE !== "tag" ||
		process.env.GITHUB_REF_NAME !== tag
	) {
		throw new Error("The Git tag must match the package version.");
	}
	const repo = process.env.GITHUB_REPOSITORY;
	if (!repo) throw new Error("GITHUB_REPOSITORY is required.");
	git("merge-base", "--is-ancestor", "HEAD", "origin/main");
	const notes = releaseNotes(version);
	const directory = mkdtempSync(join(tmpdir(), "sigrea-release-"));
	try {
		if (!alreadyPublished(name, version)) {
			run("vp", ["check"]);
			run("vp", ["test", "run"]);
			const tarball = join(directory, "package.tgz");
			run("pnpm", ["pack", "--out", tarball]);
			run("tar", ["-xzf", tarball, "-C", directory]);
			const unpacked = join(directory, "package");
			symlinkSync(
				resolve("node_modules"),
				join(unpacked, "node_modules"),
				"dir",
			);
			run("npm", ["run", "smoke"], { cwd: unpacked });
			run("npm", ["publish", tarball, "--access", "public"]);
		}
		const existing = spawnSync(
			"gh",
			["api", "--include", `repos/${repo}/releases/tags/${tag}`],
			{
				encoding: "utf8",
			},
		);
		if (existing.error) throw existing.error;
		if (existing.status === 0) return;
		if (!/^HTTP\/\S+ 404\b/m.test(existing.stdout)) {
			throw new Error(
				existing.stderr || "Unable to look up the GitHub Release.",
			);
		}
		const notesFile = join(directory, "notes.md");
		writeFileSync(notesFile, notes);
		run("gh", [
			"release",
			"create",
			tag,
			"--repo",
			repo,
			"--verify-tag",
			"--title",
			tag,
			"--notes-file",
			notesFile,
		]);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
}

try {
	switch (process.argv[2]) {
		case "prepare":
			prepareRelease(process.argv[3]);
			break;
		case "push":
			await pushRelease();
			break;
		case "publish":
			publishRelease();
			break;
		default:
			throw new Error("Usage: node scripts/release.js <prepare|push|publish>");
	}
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
