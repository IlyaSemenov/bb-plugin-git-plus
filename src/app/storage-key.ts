// The keys of what Git Plus keeps in the browser's local storage: one namespace of the plugin, with one inside it for each kind of value.

/** A kind of value that Git Plus keeps in the browser's local storage. */
type StorageKind = "preferences" | "draft" | "sync-reconcile"

/** Returns the prefix of the keys of the values of `kind`, which no key of another kind starts with. */
export function toStorageKeyPrefix(kind: StorageKind) {
  return `git-plus:${kind}:`
}

/** Returns the key of the value of `kind` named `name`. */
export function toStorageKey(kind: StorageKind, name: string) {
  return toStorageKeyPrefix(kind) + name
}
