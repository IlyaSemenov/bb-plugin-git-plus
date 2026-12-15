// The way to reconcile that the Pull dialog last confirmed in each environment, which the browser keeps, so that the dialog opens with it again.

import { type PullReconcile, pullReconcileSchema } from "../../contracts/sync"
import { toStorageKey } from "../storage-key"

/** The schema of the remembered way to reconcile, null for As configured; a value that is missing or invalid reads as null. */
const reconcileSchema = pullReconcileSchema.nullable().catch(null)

/** Reads the way to reconcile that the Pull dialog last confirmed in `environmentId`, or null when none is stored, it is invalid, or the browser denies the storage. */
export function readRememberedReconcile(environmentId: string): PullReconcile | null {
  try {
    const text = localStorage.getItem(toStorageKey("sync-reconcile", environmentId))
    return reconcileSchema.parse(text === null ? null : JSON.parse(text))
  } catch {
    return null
  }
}

/** Remembers `reconcile`, which the user confirmed in the Pull dialog of `environmentId`, or null for As configured; a write that the browser refuses leaves the value stored before. */
export function rememberReconcile(environmentId: string, reconcile: PullReconcile | null) {
  try {
    localStorage.setItem(toStorageKey("sync-reconcile", environmentId), JSON.stringify(reconcile))
  } catch {
    // Storage that is full or denied keeps the value stored before.
  }
}
