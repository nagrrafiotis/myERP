// Backup of everything in one ZIP: data.json (for restoring), myERP.xlsx (for reading) and all files.
import { Zip, ZipDeflate, ZipPassThrough, strToU8, strFromU8, unzip } from "fflate";
import schema from "./schema.json";
import { store } from "./entities";
import { isDemo } from "./supabaseClient";
import { downloadStored, missingFiles, storedPaths, unsignFiles, uploadStored } from "./files";

const TABLES = Object.keys(schema);
const README = `Αντίγραφο ασφαλείας του myERP

myERP.xlsx   Όλα τα δεδομένα, ένα φύλλο για κάθε πίνακα. Ανοίγει με Excel. Οι σύνδεσμοι ανοίγουν τα αρχεία, αφού αποσυμπιέσεις τον φάκελο.
files/       Τα τιμολόγια, οι φωτογραφίες και τα υπόλοιπα αρχεία.
data.json    Το αρχείο που χρειάζεται η επαναφορά. Μην το αλλάξεις.

Για επαναφορά: myERP, Settings, «Επαναφορά από αντίγραφο», και διάλεξε το ZIP όπως είναι. Θα δεις τι λείπει πριν αλλάξει κάτι.
Το αντίγραφο έχει όλα τα στοιχεία της εταιρείας χωρίς κωδικό. Κράτα το σε ασφαλές μέρος.
`;

async function inParallel(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); }));
}

async function toExcel(tables) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  const cell = (value) => (value !== null && typeof value === "object" ? JSON.stringify(value) : value);
  for (const [table, rows] of Object.entries(tables)) {
    const columns = [...new Set([...Object.keys(schema[table]), ...rows.flatMap(Object.keys)])];
    const body = rows.map((row) => columns.map((c) => {
      const value = cell(row[c]);
      return typeof value === "string" ? value.slice(0, 32000) : value;
    }));
    const sheet = XLSX.utils.aoa_to_sheet([columns, ...body]);
    rows.forEach((row, r) => columns.forEach((c, i) => {
      const [path] = storedPaths([{ v: row[c] }]);
      if (path) sheet[XLSX.utils.encode_cell({ r: r + 1, c: i })].l = { Target: `files/${path}` };
    }));
    XLSX.utils.book_append_sheet(book, sheet, table.slice(0, 31));
  }
  return new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx", compression: true }));
}

export async function createBackup(onProgress = () => {}) {
  const tables = {};
  await inParallel(TABLES, 6, async (table) => {
    tables[table] = (await store.list(table, { sort: "created_date" })).map(unsignFiles);
  });
  const users = (await store.list("app_user", { sort: "created_date" })).map(unsignFiles);
  const ordered = Object.fromEntries(TABLES.map((t) => [t, tables[t]]));
  const paths = isDemo ? [] : storedPaths([...Object.values(ordered).flat(), ...users]);

  const parts = [];
  let zipError;
  const zip = new Zip((error, chunk) => { if (error) zipError = error; else parts.push(chunk); });
  const add = (name, bytes, compress) => {
    const entry = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
    zip.add(entry);
    entry.push(bytes, true);
  };

  const failed = [];
  let done = 0;
  await inParallel(paths, 6, async (path) => {
    try {
      add(`files/${path}`, await downloadStored(path), false);
    } catch (error) {
      console.error("Backup could not read", path, error);
      failed.push(path);
    }
    onProgress(++done, paths.length);
  });
  add("data.json", strToU8(JSON.stringify({ app: "myERP", version: 1, exported_at: new Date().toISOString(), failed_files: failed, tables: ordered, users })), true);
  add("myERP.xlsx", await toExcel(ordered), false);
  add("ΔΙΑΒΑΣΕ ΜΕ.txt", strToU8("\uFEFF" + README), true);
  zip.end();
  if (zipError) throw zipError;

  return {
    blob: new Blob(parts, { type: "application/zip" }),
    records: Object.values(ordered).reduce((n, rows) => n + rows.length, 0),
    files: paths.length - failed.length,
    failed,
  };
}

const extract = (bytes, wanted) =>
  new Promise((resolve, reject) => unzip(bytes, { filter: (f) => wanted(f.name) }, (error, files) => (error ? reject(error) : resolve(files))));

const baseName = (name) => name.split("/").pop();
const driveName = (path) => path.replace(/\//g, "_"); // how driveBackupScript.gs.txt names the files
const isData = (name) => /^(data|myERP-\d{4}-\d\d-\d\d)\.json$/.test(baseName(name));

// Accepts the ZIP this page makes, the "myERP αντίγραφα" folder as Google Drive downloads it
// (one ZIP, or several when it is big), or a single daily .json. The newest data wins.
export async function readBackup(chosen) {
  const zips = [];
  let data;
  const consider = (bytes) => {
    let found;
    try { found = JSON.parse(strFromU8(bytes)); } catch { return; }
    if (found?.app === "myERP" && found.tables && (!data || new Date(found.exported_at) > new Date(data.exported_at))) data = found;
  };
  for (const file of chosen) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) { consider(bytes); continue; }
    zips.push(bytes);
    Object.values(await extract(bytes, isData).catch(() => ({}))).forEach(consider);
  }
  if (!data) throw new Error("Δεν βρέθηκε αντίγραφο του myERP σε αυτό που διάλεξες.");
  return compare(data, zips);
}

const plain = (value) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, plain(value[k])]))
    : Array.isArray(value) ? value.map(plain) : value ?? null;
const same = (saved, current) =>
  Object.keys(saved).every((k) => k === "updated_date" || JSON.stringify(plain(saved[k])) === JSON.stringify(plain(current[k])));

// What a restore would do, before anything is written.
async function compare(data, zips) {
  const missing = {};
  const changed = {};
  let saved = 0;
  await inParallel(TABLES, 6, async (table) => {
    const rows = data.tables[table] || [];
    saved += rows.length;
    if (!rows.length) return;
    const current = new Map((await store.list(table)).map((r) => [r.id, unsignFiles(r)]));
    missing[table] = rows.filter((r) => !current.has(r.id));
    changed[table] = rows.filter((r) => current.has(r.id) && !same(r, current.get(r.id)));
  });

  const files = {};
  let absent = 0;
  if (!isDemo) {
    const paths = storedPaths([...Object.values(data.tables).flat(), ...(data.users || [])]);
    for (const path of await missingFiles(paths)) {
      const names = new Set([`files/${path}`, driveName(path)]);
      const wanted = (name) => names.has(name) || names.has(baseName(name));
      let found;
      for (const zip of zips) found ??= Object.values(await extract(zip, wanted))[0];
      if (found) files[path] = found;
      else absent++;
    }
  }
  const count = (lists) => Object.values(lists).reduce((n, rows) => n + rows.length, 0);
  return { date: data.exported_at, saved, missing, changed, files, counts: { missing: count(missing), changed: count(changed), files: Object.keys(files).length, absent } };
}

// Files go first, so a record never points to a file that is not there yet. Nothing is ever deleted.
export async function restoreBackup({ missing, changed, files }, { withChanged = false } = {}) {
  await inParallel(Object.entries(files), 4, ([path, content]) => uploadStored(path, content));
  for (const table of TABLES) {
    for (const [rows, write] of [[missing[table], store.insert], [withChanged ? changed[table] : [], store.replace]]) {
      for (let i = 0; i < (rows?.length || 0); i += 200) await write(table, rows.slice(i, i + 200));
    }
  }
}
