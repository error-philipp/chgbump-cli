export type CommitEntry = {
  type: string;
  scope: string;
  summary: string;
  breaking: boolean;
};

const TITLES: Record<string, string> = {
  feat: "Added",
  fix: "Fixed",
  perf: "Changed",
  refactor: "Changed",
  docs: "Docs",
  chore: "Maintenance",
};

const COMMIT_RE = /^(?<type>[a-z]+)(?:\((?<scope>[^)]+)\))?(?<breaking>!)?: (?<summary>.+)$/;

export function parseCommit(subject: string): CommitEntry | null {
  const match = COMMIT_RE.exec(subject.trim());
  if (!match || !match.groups) return null;
  const groups = match.groups;
  return {
    type: groups.type ?? "",
    scope: groups.scope ?? "",
    summary: groups.summary ?? "",
    breaking: groups.breaking === "!",
  };
}

export function groupCommits(subjects: string[]): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const subject of subjects) {
    const entry = parseCommit(subject);
    if (!entry) continue;
    const title = TITLES[entry.type] ?? "Other";
    const text = entry.scope ? `${entry.scope}: ${entry.summary}` : entry.summary;
    const line = entry.breaking ? `${text} (breaking)` : text;
    const bucket = groups.get(title) ?? [];
    bucket.push(line);
    groups.set(title, bucket);
  }
  return groups;
}

export function buildSection(version: string, date: string, subjects: string[]): string {
  const groups = groupCommits(subjects);
  const lines = [`## [${version}] - ${date}`, ""];
  if (groups.size === 0) {
    lines.push("- No conventional commits found.", "");
  }
  for (const [title, items] of groups) {
    lines.push(`### ${title}`, ...items.map((item) => `- ${item}`), "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

export function insertSection(changelog: string, section: string): string {
  const marker = "## [Unreleased]";
  const markerAt = changelog.indexOf(marker);
  if (markerAt >= 0) {
    const after = markerAt + marker.length;
    const rest = changelog.slice(after);
    const next = rest.indexOf("\n## [");
    const insertAt = next >= 0 ? after + next : changelog.length;
    return `${changelog.slice(0, insertAt).trimEnd()}\n\n${section.trim()}\n${changelog.slice(insertAt)}`;
  }
  const firstBreak = changelog.indexOf("\n");
  if (firstBreak < 0) return `${changelog}\n\n${section.trim()}\n`;
  return `${changelog.slice(0, firstBreak + 1)}\n${section.trim()}\n\n${changelog.slice(firstBreak + 1)}`;
}
