import { afterEach, beforeEach, describe, expect, test } from "vitest"

import { logPageSize } from "../../contracts/log"
import { runGit } from "../git"
import { createTestRepository, type TestRepository } from "../testing"

import { readCommitChangeList, readCommitDiff, readCommitFileTexts, readLog } from "./log"

describe("commit history", () => {
  let repo: TestRepository
  beforeEach(() => {
    repo = createTestRepository()
  })
  afterEach(() => repo.remove())

  const readHead = async () => (await runGit(repo.root, ["rev-parse", "HEAD"])).trim()
  const commit = (subject: string) => {
    repo.git(["add", "-A"])
    repo.git(["commit", "-qm", subject])
    return readHead()
  }

  test("reads a page from the supplied tip and excludes later commits", async () => {
    repo.write("a", "first")
    const first = await commit("Первый")
    repo.write("a", "second")
    repo.git(["commit", "-qam", "Next", "--date=2026-03-04T05:06:07-03:30"])
    const tip = await readHead()
    repo.write("a", "third")
    await commit("Later")
    expect(await readLog(repo.root, tip, 0)).toEqual({
      outcome: "available",
      hasMore: false,
      commits: [
        {
          sha: tip,
          subject: "Next",
          author: "Test",
          authoredAt: "2026-03-04T05:06:07-03:30",
        },
        { sha: first, subject: "Первый", author: "Test", authoredAt: expect.any(String) },
      ],
    })
    expect(await readLog(repo.root, tip, 1)).toMatchObject({
      commits: [{ sha: first }],
      hasMore: false,
    })
  })

  test("keeps the first commit of the next page out of a full page", async () => {
    const commands = Array.from(
      { length: logPageSize + 1 },
      (_, i) =>
        `commit refs/heads/main\ncommitter Test <test@example.com> ${1000000000 + i} +0000\ndata 1\nx\n\n`,
    ).join("")
    repo.git(["fast-import", "--quiet"], commands)
    const tip = await readHead()
    const first = await readLog(repo.root, tip, 0)
    if (first.outcome !== "available") throw new Error("Missing history")
    expect(first.hasMore).toBe(true)
    expect(first.commits).toHaveLength(logPageSize)
    const last = await readLog(repo.root, tip, logPageSize)
    const root = (await runGit(repo.root, ["rev-list", "--max-parents=0", tip])).trim()
    expect(last).toMatchObject({ hasMore: false, commits: [{ sha: root }] })
  })

  test("compares the root against an empty tree and ignores local edits", async () => {
    repo.write("a", "original\n")
    const root = await commit("Root")
    repo.write("a", "local\n")
    expect(await readCommitDiff(repo.root, root, "all")).toMatchObject({
      outcome: "available",
      truncated: false,
      files: [{ kind: "added", path: "a", patch: expect.stringContaining("+original") }],
    })
    repo.git(["commit", "--allow-empty", "-qm", "Empty"])
    expect(await readCommitDiff(repo.root, await readHead(), "all")).toEqual({
      outcome: "available",
      files: [],
      truncated: false,
    })
  })

  test("lists the changes of a commit in tree order", async () => {
    repo.write("z.txt", "z\n")
    repo.write("gone.txt", "gone\n")
    repo.write("old name", "moved\n".repeat(10))
    await commit("Base")
    repo.write("z.txt", "edited\n")
    repo.removePath("gone.txt")
    repo.removePath("old name")
    repo.write("dir/new name", "moved\n".repeat(10))
    repo.write("a.txt", "a\n")
    const sha = await commit("Change")
    expect(await readCommitChangeList(repo.root, sha)).toEqual({
      outcome: "available",
      changes: [
        { path: "dir/new name", origPath: "old name", kind: "renamed" },
        { path: "a.txt", kind: "added" },
        { path: "gone.txt", kind: "deleted" },
        { path: "z.txt", kind: "modified" },
      ],
      truncated: false,
    })
  })

  test("reads the diffs of the selected files and directories of a commit", async () => {
    repo.write("dir/a", "a\n")
    repo.write("dir/b", "b\n")
    repo.write("dir.txt", "dir\n")
    repo.write("other", "other\n")
    const sha = await commit("Root")
    expect(await readCommitDiff(repo.root, sha, ["dir/", "other"])).toMatchObject({
      outcome: "available",
      truncated: false,
      files: [{ path: "dir/a" }, { path: "dir/b" }, { path: "other" }],
    })
  })

  describe("a change whose name is not UTF-8", () => {
    /** Commits `src/a.ts` and a copy of it in `other/` named with a byte that is not UTF-8, which the file systems of macOS reject. */
    const commitSkippedName = async () => {
      repo.write("src/a.ts", "a\n")
      repo.git(["add", "-A"])
      // The name that git gives the blob, which depends on the object format of the repository.
      const blob = (await runGit(repo.root, ["rev-parse", ":src/a.ts"])).trim()
      repo.git(
        ["update-index", "--add", "--index-info"],
        Buffer.concat([Buffer.from(`100644 ${blob}\tother/`), Buffer.from([0xff, 0x0a])]),
      )
      // Without `add -A`, which would stage the deletion of the file that the working tree lacks.
      repo.git(["commit", "-qm", "Root"])
      return readHead()
    }

    test("leaves it out of the commit's changes, which it marks as truncated", async () => {
      const sha = await commitSkippedName()
      expect(await readCommitChangeList(repo.root, sha)).toEqual({
        outcome: "available",
        changes: [{ path: "src/a.ts", kind: "added" }],
        truncated: true,
      })
    })

    test("marks only a diff whose selection may hold it as truncated", async () => {
      const sha = await commitSkippedName()
      expect(await readCommitDiff(repo.root, sha, ["src/"])).toMatchObject({ truncated: false })
      expect(await readCommitDiff(repo.root, sha, ["other/"])).toMatchObject({
        files: [],
        truncated: true,
      })
      expect(await readCommitDiff(repo.root, sha, "all")).toMatchObject({ truncated: true })
    })
  })

  test("shows the whole tree when a shallow clone omits the parent", async () => {
    repo.write("a", "base\n")
    await commit("Base")
    repo.write("b", "tip\n")
    const tip = await commit("Tip")
    // A local clone ignores --depth unless it uses the regular Git transport.
    repo.git(["clone", "--quiet", "--no-local", "--depth=1", ".", "shallow"])
    const shallow = `${repo.root}/shallow`
    expect(await readLog(shallow, tip, 0)).toMatchObject({
      commits: [{ sha: tip }],
      hasMore: false,
    })
    expect(await readCommitDiff(shallow, tip, "all")).toMatchObject({
      files: [
        { kind: "added", path: "a", patch: expect.stringContaining("+base") },
        { kind: "added", path: "b", patch: expect.stringContaining("+tip") },
      ],
    })
  })

  test("expands the two historical versions of a rename even after another edit", async () => {
    const tail = "a\nb\nc\nd\ne\nf\ng\nh\n"
    repo.write("old name", "before\n" + tail)
    await commit("Root")
    repo.removePath("old name")
    repo.write("new name", "after\n" + tail)
    const sha = await commit("Rename")
    repo.write("new name", "unrelated")
    await commit("Later")
    expect(await readCommitDiff(repo.root, sha, "all")).toMatchObject({
      files: [
        {
          kind: "renamed",
          origPath: "old name",
          path: "new name",
          patch: expect.stringContaining("+after"),
        },
      ],
    })
    expect(await readCommitFileTexts(repo.root, sha, "new name")).toMatchObject({
      outcome: "available",
      texts: {
        old: { path: "old name", content: "before\n" + tail },
        new: { path: "new name", content: "after\n" + tail },
      },
    })
    expect(await readCommitFileTexts(repo.root, sha, "old name")).toMatchObject({
      outcome: "unavailable",
    })
  })

  test("includes merged commits and compares the merge to its first parent", async () => {
    repo.write("base", "base")
    await commit("Base")
    repo.git(["checkout", "-qb", "topic"])
    repo.write("topic", "topic")
    const topic = await commit("Topic")
    repo.git(["checkout", "-q", "main"])
    repo.write("main", "main")
    await commit("Main")
    repo.git(["merge", "--no-ff", "--quiet", "-m", "Merge", "topic"])
    const merge = await readHead()
    expect(await readLog(repo.root, merge, 0)).toMatchObject({
      commits: expect.arrayContaining([expect.objectContaining({ sha: topic })]),
    })
    expect(await readCommitDiff(repo.root, merge, "all")).toMatchObject({
      files: [{ kind: "added", path: "topic", patch: expect.stringContaining("+topic") }],
    })
  })
})
