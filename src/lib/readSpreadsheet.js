import * as XLSX from "xlsx";

const isWorkbook = (data) => (data[0] === 0x50 && data[1] === 0x4b) || (data[0] === 0xd0 && data[1] === 0xcf); // xlsx, xls

function decode(data) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1253").decode(data);
  }
}

// CSV cells stay text: left to itself, the library reads 02/01/2027 as February 1st and 1.234,56 as 1.23.
export function readSpreadsheet(data) {
  return isWorkbook(data)
    ? XLSX.read(data, { type: "array", cellDates: true })
    : XLSX.read(decode(data), { type: "string", raw: true });
}

const PLAIN_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/;

export function sheetRows(sheet) {
  return XLSX.utils.sheet_to_json(sheet, { defval: "", raw: true }).map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "string" && PLAIN_NUMBER.test(v.trim()) ? Number(v) : v])));
}
