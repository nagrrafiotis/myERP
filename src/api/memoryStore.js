// Demo version of the store: made-up records in memory, gone on reload.
import { demoData } from "./demoData";

const tables = demoData();
const rowsOf = (t) => (tables[t] ??= []);
const matches = (row, filter = {}) =>
  Object.entries(filter).every(([k, v]) => v === undefined || (Array.isArray(v?.$in) ? v.$in.includes(row[k]) : (row[k] ?? null) === v));

export const store = {
  async list(table, { filter, sort = "-created_date", limit = Infinity, skip = 0 } = {}) {
    const dir = sort.startsWith("-") ? -1 : 1;
    const field = sort.replace(/^-/, "");
    return rowsOf(table)
      .filter((r) => matches(r, filter))
      .sort((a, b) => (a[field] == null) - (b[field] == null) || dir * (typeof a[field] === "number" ? a[field] - b[field] : String(a[field] ?? "").localeCompare(String(b[field] ?? ""), "el")))
      .slice(skip, skip + limit)
      .map((r) => ({ ...r }));
  },
  async insert(table, records) {
    const now = new Date().toISOString();
    const added = records.map((r) => ({ id: crypto.randomUUID(), created_date: now, updated_date: now, ...r }));
    rowsOf(table).push(...added);
    return added.map((r) => ({ ...r }));
  },
  async replace(table, records) {
    for (const record of records) Object.assign(rowsOf(table).find((r) => r.id === record.id), record);
  },
  async update(table, id, changes) {
    const row = rowsOf(table).find((r) => r.id === id);
    if (!row) throw new Error("Record not found");
    return { ...Object.assign(row, changes) };
  },
  async remove(table, filter) {
    const keep = rowsOf(table).filter((r) => !matches(r, filter));
    const removed = rowsOf(table).length - keep.length;
    tables[table] = keep;
    return removed;
  },
  async setUserAccess(id, role, projectId) {
    await store.update("app_user", id, { role, allowed_project_id: projectId || null });
  },
};
