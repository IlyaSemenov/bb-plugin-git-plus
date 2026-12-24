/** The most file checks in flight at once, so that a large status does not flood a slow or network file system. */
const maxConcurrentChecks = 16

/**
 * Returns the `paths` for which `check`, which looks at the file system, resolves to false.
 *
 * It stops scheduling checks once `signal` aborts, and rejects with its reason.
 */
export async function findFailingPaths(
  paths: readonly string[],
  check: (path: string) => Promise<boolean>,
  signal?: AbortSignal,
) {
  const failing = new Set<string>()
  const queue = [...paths]
  const checkQueued = async () => {
    for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
      signal?.throwIfAborted()
      if (!(await check(path))) failing.add(path)
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(maxConcurrentChecks, queue.length) }, checkQueued),
  )
  // A check in flight when the signal aborts still completes.
  signal?.throwIfAborted()
  return failing
}
