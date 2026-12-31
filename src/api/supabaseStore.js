// Reads and writes records in Supabase. See memoryStore.js for the demo version.
import { supabase } from "./supabaseClient";
import { signFiles, unsignFiles } from "./files";

const PAGE = 1000; // Supabase returns at most this many rows per request

const check = ({ data, error }) => {
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
};

const notFound = () => new Error("Record not found");

function applyFilter(query, filter) {
  for (const [field, value] of Object.entries(filter || {})) {
    if (value === undefined) continue;
    if (value === null) query = query.is(field, null);
    else if (Array.isArray(value?.$in)) query = query.in(field, value.$in);
    else if (typeof value === "object") throw new Error(`Unsupported filter on ${field}`);
    else query = query.eq(field, value);
  }
  return query;
}

export const store = {
  async list(table, { filter, sort = "-created_date", limit = Infinity, skip = 0 } = {}) {
    const ascending = !sort.startsWith("-");
    const field = sort.replace(/^-/, "");
    const rows = [];
    while (rows.length < limit) {
      const from = skip + rows.length;
      const size = Math.min(PAGE, limit - rows.length);
      const page = check(
        await applyFilter(supabase.from(table).select("*"), filter)
          .order(field, { ascending, nullsFirst: false })
          .order("id")
          .range(from, from + size - 1)
      );
      rows.push(...page);
      if (page.length < size) break;
    }
    return signFiles(rows);
  },

  async insert(table, records) {
    return signFiles(check(await supabase.from(table).insert(records.map(unsignFiles), { defaultToNull: false }).select()));
  },

  // Writes whole records over the ones with the same id. Used when restoring a backup.
  async replace(table, records) {
    check(await supabase.from(table).upsert(records.map(unsignFiles), { onConflict: "id", defaultToNull: false }).select("id"));
  },

  async update(table, id, changes) {
    const rows = check(await supabase.from(table).update(unsignFiles(changes)).eq("id", id).select());
    if (!rows.length) throw notFound();
    return (await signFiles(rows))[0];
  },

  async remove(table, filter) {
    if (!Object.values(filter || {}).some((v) => v !== undefined)) throw new Error("Refusing to delete without a filter");
    return check(await applyFilter(supabase.from(table).delete(), filter).select("id")).length;
  },

  async setUserAccess(id, role, projectId) {
    check(await supabase.rpc("set_user_access", { target: id, new_role: role, project: projectId || null }));
  },
};
