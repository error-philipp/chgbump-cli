# chgbump-cli

A small TypeScript CLI that reads conventional commit titles and writes a new changelog section. I built it while tidying a sqlite backup project, so the sample commits are about backups and restores.

## Quick start

```sh
git clone https://github.com/error-philipp/chgbump-cli
cd chgbump-cli
node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0
```

The command reads `CHANGELOG.md`, asks git for commits after `v1.2.0`, and inserts a new section under `## [Unreleased]`. Nothing is written if git fails or the file cannot be read.

## Flags

| Flag | Default | What it does |
| --- | --- | --- |
| `--since <tag>` | required | Git revision or date used as the lower bound. |
| `--version <name>` | `Unreleased` | Heading for the new section. |
| `--date <YYYY-MM-DD>` | today | Date shown in the heading. |
| `--dry-run` | off | Print the section instead of writing the file. |
| `--remote <owner/repo>` | off | Fetch commit titles from the GitHub API. |
| `--api-base <url>` | `https://api.github.com` | API base for remote mode. |
| `-h, --help` | off | Print usage and exit. |

`--since` is a tag for local git mode. In remote mode it is passed to the GitHub API as an ISO timestamp, so use something like `2025-01-01T00:00:00Z`.

## Example

Starting changelog:

```md
# Changelog

## [Unreleased]

- old note
```

Commits:

```text
feat(backup): add sqlite wal checkpoint
fix(restore): keep file mode
```

Result:

```md
## [v1.3.0] - 2025-04-02

### Added
- backup: add sqlite wal checkpoint

### Fixed
- restore: keep file mode
```

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Section written, or dry run finished. |
| `1` | Missing flag, git error, API error, or file error. |

## Tests

```sh
node --experimental-strip-types --test tests/chgbump.test.ts
```

The tests cover argument parsing, commit grouping, changelog insertion, and the fetch client against a local HTTP server.
