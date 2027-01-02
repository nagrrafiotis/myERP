// Dates are stored as yyyy-MM-dd and always shown and typed the European way, dd/MM/yyyy.
const pad = (n) => String(n).padStart(2, "0");

// The calendar day a Date falls on here. toISOString() would give the previous day for Greek midnight.
export const toIsoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Excel dates arrive up to a minute before midnight, so round them forward first.
export const sheetDateToIso = (d) => toIsoDay(new Date(d.getTime() + 2 * 60000));

export const isoToEuropean = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

// "2/1/2027", "02-01-27", "02.01.2027", "02012027" or "2027-01-02" to yyyy-MM-dd; "" when it is not a real date.
export function europeanToIso(text, { shortYear = true } = {}) {
  const s = String(text || "").trim();
  let y, m, d;
  let parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (parts) [, y, m, d] = parts;
  else {
    parts = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s) || /^(\d{2})(\d{2})(\d{4})$/.exec(s);
    if (!parts) return "";
    [, d, m, y] = parts;
    if (y.length === 2) {
      if (!shortYear) return "";
      y = `20${y}`;
    }
  }
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  const real = Number(y) >= 1900 && date.getMonth() === Number(m) - 1 && date.getDate() === Number(d);
  return real ? toIsoDay(date) : "";
}
