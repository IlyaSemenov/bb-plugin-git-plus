import type { Change, ChangeKind } from "../../contracts/changes"

const kindsByCode: Readonly<Record<string, ChangeKind>> = {
  A: "added",
  C: "copied",
  D: "deleted",
  M: "modified",
  R: "renamed",
  T: "type-changed",
}

/** The change described by a status letter in porcelain v2 or `diff-tree --name-status`, or null for porcelain's unchanged `.`. */
export function toChange(code: string, path: string, origPath: string | undefined): Change | null {
  if (code === ".") return null
  const kind = kindsByCode[code]
  if (kind === undefined) throw new Error(`Unknown git change code: ${code}`)
  return kind === "renamed" || kind === "copied" ? { path, origPath, kind } : { path, kind }
}
