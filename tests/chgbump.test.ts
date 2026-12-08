import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { parseCli, fetchCommitSubjects } from "../src/chgbump.ts";
import { parseCommit, buildSection, insertSection } from "../src/changelog.ts";

test("parseCli reads the file and since tag", () => {
  const options = parseCli(["CHANGELOG.md", "--since", "v1.2.0", "--version", "v1.3.0", "--dry-run"]);
  assert.equal(options.file, "CHANGELOG.md");
  assert.equal(options.since, "v1.2.0");
  assert.equal(options.version, "v1.3.0");
  assert.equal(options.dryRun, true);
});

test("parseCli requires a since tag", () => {
  assert.throws(() => parseCli(["CHANGELOG.md"]), /--since is required/);
});

test("parseCommit reads scope and breaking marker", () => {
  const entry = parseCommit("feat(backup)!: add wal checkpoint");
  assert.ok(entry);
  assert.equal(entry.type, "feat");
  assert.equal(entry.scope, "backup");
  assert.equal(entry.summary, "add wal checkpoint");
  assert.equal(entry.breaking, true);
});

test("buildSection groups features and fixes", () => {
  const section = buildSection("v1.3.0", "2025-04-02", [
    "feat(backup): add sqlite wal checkpoint",
    "fix(restore): keep file mode",
  ]);
  assert.ok(section.includes("## [v1.3.0] - 2025-04-02"));
  assert.ok(section.includes("### Added"));
  assert.ok(section.includes("- backup: add sqlite wal checkpoint"));
  assert.ok(section.includes("### Fixed"));
  assert.ok(section.includes("- restore: keep file mode"));
});

test("insertSection places a new section after unreleased", () => {
  const changelog = "# Changelog\n\n## [Unreleased]\n\n- old note\n\n## [v1.2.0]\n";
  const next = insertSection(changelog, "## [v1.3.0] - 2025-04-02\n\n### Added\n- new\n");
  assert.ok(next.indexOf("## [Unreleased]") < next.indexOf("## [v1.3.0]"));
  assert.ok(next.includes("## [v1.2.0]"));
});

test("fetchCommitSubjects reads the first line of each message", async () => {
  const server = createServer((request, response) => {
    assert.ok((request.url ?? "").includes("/repos/me/sqlite-backup/commits"));
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify([
      { commit: { message: "feat: add wal checkpoint\n\nbody" } },
      { commit: { message: "fix: keep file mode" } },
    ]));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const subjects = await fetchCommitSubjects(base, "me/sqlite-backup", "2025-01-01T00:00:00Z");
    assert.deepEqual(subjects, ["feat: add wal checkpoint", "fix: keep file mode"]);
  } finally {
    server.close();
  }
});
