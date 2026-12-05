import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { buildSection, insertSection } from "./changelog.ts";

export type CliOptions = {
  file: string;
  since: string;
  version: string;
  date: string;
  dryRun: boolean;
  remote: string;
  apiBase: string;
};

const USAGE = `Usage: chgbump CHANGELOG.md --since <tag> [options]

Options:
  --version <name>     section heading (default: Unreleased)
  --date <YYYY-MM-DD>  section date (default: today)
  --dry-run            print the new section without writing
  --remote <owner/repo> read commit titles from the GitHub API
  --api-base <url>     API base for remote mode
  -h, --help           show this message
`;

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (!value || value.startsWith("--")) throw new Error(`${flag} needs a value`);
  return value;
}

export function parseCli(argv: string[]): CliOptions {
  const options: CliOptions = {
    file: "CHANGELOG.md",
    since: "",
    version: "Unreleased",
    date: new Date().toISOString().slice(0, 10),
    dryRun: false,
    remote: "",
    apiBase: "https://api.github.com",
  };
  let fileSeen = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--since") options.since = requireValue(argv, ++i, arg);
    else if (arg === "--version") options.version = requireValue(argv, ++i, arg);
    else if (arg === "--date") options.date = requireValue(argv, ++i, arg);
    else if (arg === "--remote") options.remote = requireValue(argv, ++i, arg);
    else if (arg === "--api-base") options.apiBase = requireValue(argv, ++i, arg);
    else if (arg === "--dry-run") options.dryRun = true;
    else if (!arg.startsWith("-") && !fileSeen) {
      options.file = arg;
      fileSeen = true;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!options.since) throw new Error("--since is required");
  return options;
}

export function readGitSubjects(since: string, cwd: string): string[] {
  const output = execFileSync("git", ["log", `${since}..HEAD`, "--pretty=%s"], { cwd, encoding: "utf8" });
  return output.split("\n").map((line) => line.trim()).filter(Boolean);
}

export async function fetchCommitSubjects(apiBase: string, repo: string, since: string): Promise<string[]> {
  const base = apiBase.endsWith("/") ? apiBase.slice(0, -1) : apiBase;
  const url = new URL(`${base}/repos/${repo}/commits`);
  url.searchParams.set("since", since);
  url.searchParams.set("per_page", "100");
  const response = await fetch(url, { headers: { accept: "application/vnd.github+json" } });
  if (!response.ok) throw new Error(`commit fetch failed: ${response.status}`);
  const data = await response.json() as Array<{ commit?: { message?: string } }>;
  return data.map((item) => (item.commit?.message ?? "").split("\n")[0]).filter(Boolean);
}

export async function run(argv: string[], cwd: string): Promise<number> {
  if (argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(USAGE);
    return 0;
  }
  const options = parseCli(argv);
  const subjects = options.remote
    ? await fetchCommitSubjects(options.apiBase, options.remote, options.since)
    : readGitSubjects(options.since, cwd);
  const section = buildSection(options.version, options.date, subjects);
  const changelog = readFileSync(options.file, "utf8");
  const next = insertSection(changelog, section);
  if (options.dryRun) {
    process.stdout.write(section);
  } else {
    writeFileSync(options.file, next);
  }
  return 0;
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  run(process.argv.slice(2), process.cwd()).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  });
}
