const indexes = new WeakMap<readonly object[], Map<PropertyKey, Map<string, number>>>();

/** Reuse first-match indexes for snapshot arrays shared by several selectors. */
export function findSnapshotRow<T extends object, K extends keyof T>(
  rows: readonly T[],
  key: K,
  value: string,
): T | undefined {
  let fields = indexes.get(rows);
  if (!fields) {
    fields = new Map();
    indexes.set(rows, fields);
  }
  let index = fields.get(key);
  if (!index) {
    index = new Map();
    rows.forEach((row, position) => {
      const id = row[key];
      if (typeof id === "string" && !index!.has(id)) index!.set(id, position);
    });
    fields.set(key, index);
  }
  const position = index.get(value);
  const row = position === undefined ? undefined : rows[position];
  if (row?.[key] === value) return row;

  // Drafts and fixtures can modify an array in place. Validate cached hits
  // against the current rows and resolve misses from the current array.
  const updated = rows.findIndex((candidate) => candidate[key] === value);
  if (updated < 0) {
    index.delete(value);
    return undefined;
  }
  index.set(value, updated);
  return rows[updated];
}
