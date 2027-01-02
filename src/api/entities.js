// The record API the screens use: base44.entities.Expense.list("-date") and so on.
import schema from "./schema.json";
import { isDemo } from "./supabaseClient";
import { store as supabaseStore } from "./supabaseStore";
import { store as memoryStore } from "./memoryStore";

export const store = isDemo ? memoryStore : supabaseStore;

const SERVER_FIELDS = new Set(["id", "created_date", "updated_date", "created_by", "created_by_id", "extra"]);
const toTable = (name) => name.replace(/(?!^)([A-Z])/g, "_$1").toLowerCase();

// Fields the table has no column for are kept in "extra" instead of being lost.
function toRow(table, record, previousExtra) {
  const row = {};
  let extra;
  for (const [key, value] of Object.entries(record)) {
    if (SERVER_FIELDS.has(key) || value === undefined) continue;
    const type = schema[table][key];
    if (!type) (extra ??= { ...previousExtra })[key] = value;
    else if (value === "" && type !== "text") row[key] = null;
    else row[key] = value;
  }
  if (extra) row.extra = extra;
  return row;
}

const fromRow = ({ extra, ...row }) => ({ ...extra, ...row });

function makeEntity(name) {
  const table = toTable(name);
  if (!schema[table]) throw new Error(`Unknown entity ${name}`);

  const entity = {
    list: async (sort, limit, skip) => (await store.list(table, { sort, limit, skip })).map(fromRow),
    filter: async (filter, sort, limit, skip) => (await store.list(table, { filter, sort, limit, skip })).map(fromRow),
    get: async (id) => {
      const [row] = await store.list(table, { filter: { id }, limit: 1 });
      if (!row) throw new Error("Record not found");
      return fromRow(row);
    },
    create: async (record) => (await entity.bulkCreate([record]))[0],
    bulkCreate: async (records) => (records.length ? (await store.insert(table, records.map((r) => toRow(table, r)))).map(fromRow) : []),
    update: async (id, changes) => {
      const hasExtra = Object.keys(changes).some((k) => !SERVER_FIELDS.has(k) && !schema[table][k]);
      const previous = hasExtra ? (await store.list(table, { filter: { id }, limit: 1 }))[0]?.extra : undefined;
      return fromRow(await store.update(table, id, toRow(table, changes, previous)));
    },
    delete: async (id) => {
      if (!(await store.remove(table, { id }))) throw new Error("Record not found");
    },
    deleteMany: (filter) => store.remove(table, filter),
    bulkUpdate: (records) => Promise.all(records.map(({ id, ...changes }) => entity.update(id, changes))),
  };
  return entity;
}

const User = {
  list: (sort) => store.list("app_user", { sort }),
  filter: (filter, sort) => store.list("app_user", { filter, sort }),
  update: (id, { role, allowed_project_id }) => store.setUserAccess(id, role, allowed_project_id),
};

const names = Object.keys(schema).map((t) => t.replace(/(^|_)([a-z])/g, (_, __, c) => c.toUpperCase()));
export const entities = { User, ...Object.fromEntries(names.map((n) => [n, makeEntity(n)])) };
