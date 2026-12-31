// Files live in a private bucket. Records store "storage://files/<path>";
// when they are read, that becomes a link that works for a few hours.
import { supabase } from "./supabaseClient";

const BUCKET = "files";
const PREFIX = `storage://${BUCKET}/`;
const SIGNED = new RegExp(`/storage/v1/object/sign/${BUCKET}/([^?]+)\\?`);
const HOURS = 8;

const mapStrings = (value, fn) => (Array.isArray(value) ? value.map((v) => (typeof v === "string" ? fn(v) : v)) : typeof value === "string" ? fn(value) : value);
const mapRecord = (record, fn) => Object.fromEntries(Object.entries(record).map(([k, v]) => [k, mapStrings(v, fn)]));

export async function uploadFile(file) {
  const ext = (file.name?.match(/\.([A-Za-z0-9]{1,8})$/)?.[1] || "bin").toLowerCase();
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined });
  if (error) throw error;
  const [signed] = await signFiles([{ file_url: PREFIX + path }]);
  return signed;
}

export function unsignFiles(record) {
  return mapRecord(record, (s) => {
    const match = s.match(SIGNED);
    return match ? PREFIX + decodeURIComponent(match[1]) : s;
  });
}

export async function signFiles(records) {
  const list = storedPaths(records);
  if (!list.length) return records;
  const links = new Map();
  for (let i = 0; i < list.length; i += 500) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(list.slice(i, i + 500), HOURS * 3600);
    if (error) console.error("Could not create file links", error);
    data?.forEach((d) => d.signedUrl && links.set(d.path, d.signedUrl));
  }
  return records.map((r) => mapRecord(r, (s) => (s.startsWith(PREFIX) ? links.get(s.slice(PREFIX.length)) || s : s)));
}

// The backup works with the stored paths themselves.
export function storedPaths(records) {
  const paths = new Set();
  records.forEach((r) => mapRecord(r, (s) => (s.startsWith(PREFIX) && paths.add(s.slice(PREFIX.length)), s)));
  return [...paths];
}

export async function downloadStored(path) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw error;
  return new Uint8Array(await data.arrayBuffer());
}

export async function missingFiles(paths) {
  const missing = [];
  for (let i = 0; i < paths.length; i += 500) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths.slice(i, i + 500), 60);
    if (error) throw error;
    missing.push(...data.filter((d) => !d.signedUrl).map((d) => d.path));
  }
  return missing;
}

const TYPES = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic" };
export async function uploadStored(path, bytes) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: TYPES[path.split(".").pop().toLowerCase()] });
  if (error) throw error;
}
