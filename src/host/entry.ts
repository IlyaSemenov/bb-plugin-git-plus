// The bb host entry of Git Plus: serves the host contract on the machine of a thread's environment.

import { experimental_defineHostEntry } from "@get-bb/plugin-sdk/host"

import { hostContract } from "../contracts/host"

import { commitIndex, readLastCommit } from "./commit"
import { readCommitChangeList, readCommitDiff, readCommitFileTexts, readLog } from "./reads/log"
import { readDiffsOutcome, readFileTextsOutcome, readStatusOutcome } from "./reads/outcomes"
import { moveChanges } from "./stage"
import { runSyncCommand } from "./sync"

export default experimental_defineHostEntry({
  contract: hostContract,
  handlers: {
    status: ({ cwd, pairRenames }, { signal }) => readStatusOutcome(cwd, { pairRenames, signal }),
    log: ({ cwd, tip, skip }, { signal }) => readLog(cwd, tip, skip, signal),
    commitChanges: ({ cwd, sha }, { signal }) => readCommitChangeList(cwd, sha, signal),
    diff: (input, { signal }) =>
      "sha" in input
        ? readCommitDiff(input.cwd, input.sha, input.paths, signal)
        : readDiffsOutcome(input.cwd, input.side, input.paths, {
            renames: input.renames,
            signal,
          }),
    fileTexts: (input, { signal }) =>
      "sha" in input
        ? readCommitFileTexts(input.cwd, input.sha, input.path, signal)
        : readFileTextsOutcome(input.cwd, input.side, input.path, {
            origPath: input.origPath,
            signal,
          }),
    move: ({ cwd, side, paths, renames }, { signal }) =>
      moveChanges(cwd, side, paths, { renames, signal }),
    lastCommit: ({ cwd }, { signal }) => readLastCommit(cwd, signal),
    commit: ({ cwd, message, amendOf }, { signal }) =>
      commitIndex(cwd, { message, amendOf }, signal),
    sync: ({ cwd, request }, { signal }) => runSyncCommand(cwd, request, signal),
  },
})
