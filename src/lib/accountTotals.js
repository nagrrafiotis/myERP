// Income and expenses per account (cash or bank), for PRVK and for everyone else.
// Bank list rows are not added: they are the same payments seen from the bank's side.

import { openInvoices } from "@/lib/openInvoices";
import { vatOf, sumVat } from "@/lib/vat";

const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
const key = (s) => clean(s).toLocaleLowerCase("el");
const isPrvk = (s) => /prvk/i.test(s || "");
const sum = (rows) => Math.round(rows.reduce((s, r) => s + r.amount, 0) * 100) / 100;
const same = (r) => `${(r.date || "").slice(0, 10)}|${Math.round(Math.abs(r.amount) * 100)}`;

export const NO_ACCOUNT = "Χωρίς λογαριασμό";

// Cash is checked first, so "Cash Bank" counts as cash.
export function accountKind(name) {
  if (/cash|μετρητ|ταμε[ιί]/i.test(name || "")) return "cash";
  if (/bank|τρ[αά]πεζ/i.test(name || "")) return "bank";
  return "other";
}

export function totals(rows) {
  const income = sum(rows.filter((r) => r.type === "income"));
  const expense = sum(rows.filter((r) => r.type === "expense"));
  const incomeVat = sumVat(rows.filter((r) => r.type === "income"));
  const expenseVat = sumVat(rows.filter((r) => r.type === "expense"));
  return { income, expense, incomeVat, expenseVat, net: Math.round((income - expense) * 100) / 100, count: rows.length };
}

// Company expenses written more times than the bank list shows them.
function markDuplicates(rows, bankTransactions) {
  const inBank = new Map();
  for (const t of bankTransactions) {
    if (t.transaction_type !== "debit") continue;
    const k = same({ date: t.date, amount: t.amount || 0 });
    inBank.set(k, (inBank.get(k) || 0) + 1);
  }
  const seen = new Map();
  for (const r of rows) {
    if (r.kind === "cash") continue;
    const k = same(r);
    const n = (seen.get(k) || 0) + 1;
    seen.set(k, n);
    if (inBank.has(k) && n > inBank.get(k)) r.duplicate = true;
  }
}

export function buildAccounts({ expenses = [], incomes = [], generalExpenses = [], generalIncomes = [], payroll = [], bankTransactions = [], paymentSources = [], projects = [], invoices = [] }) {
  const names = new Map(paymentSources.map((s) => [key(s.name), clean(s.name)]));
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const row = (r, table, type, amount, description, detail, date = r.date) => {
    const k = key(r.payment_source);
    if (k && !names.has(k)) names.set(k, clean(r.payment_source));
    const account = k ? names.get(k) : NO_ACCOUNT;
    return { id: `${table}-${r.id}`, type, amount: Number(amount) || 0, vat_amount: vatOf(r), description: description || "—", detail: detail || "", date: date || "", account, kind: accountKind(account) };
  };

  const companyExpenses = generalExpenses.map((r) => row(r, "ge", "expense", r.amount, r.description, r.payee || r.category));
  markDuplicates(companyExpenses, bankTransactions);
  const companyIncomes = generalIncomes.map((r) => ({
    ...row(r, "gi", "income", r.total_amount || r.net_amount, r.description, r.payer),
    pending: !r.transferred,
  }));
  const wages = payroll.map((r) => row(r, "pay", "expense", r.net_salary, r.employee_name, `Μισθοδοσία ${r.period || ""}`.trim(), r.payment_date));

  const project = [
    ...expenses.map((r) => row(r, "exp", "expense", r.amount, r.description || r.payee, projectName.get(r.project_id))),
    // Settled invoices with no expense or income record of their own. Their account is the
    // one in the "Payment Source" column of the invoice list (payment_method).
    ...openInvoices(invoices.filter((i) => i.status === "transferred"), expenses, incomes).map((r) => row({ ...r, payment_source: r.payment_method || r.payment_source }, "inv", r.type === "income" ? "income" : "expense", r.total_amount,
      r.vendor_client || r.description, [projectName.get(r.project_id), `Τιμολόγιο ${r.invoice_number || ""}`.trim()].filter(Boolean).join(" · "))),
    ...incomes.map((r) => row(r, "inc", "income", r.amount, r.description || r.source, projectName.get(r.project_id))),
  ];
  // A payment from a PRVK account that was written both on the project and on the company counts once.
  const known = new Set([...companyExpenses, ...companyIncomes].filter((r) => isPrvk(r.account)).map((r) => `${r.type}|${same(r)}`));
  const prvkProject = project.filter((r) => isPrvk(r.account) && !known.has(`${r.type}|${same(r)}`));

  return {
    prvk: [...companyExpenses, ...companyIncomes.filter((r) => !r.pending), ...wages, ...prvkProject],
    pending: companyIncomes.filter((r) => r.pending),
    others: project.filter((r) => !isPrvk(r.account)),
  };
}

export function byAccount(rows) {
  const groups = new Map();
  for (const r of rows) groups.set(r.account, [...(groups.get(r.account) || []), r]);
  return [...groups]
    .map(([name, list]) => ({ name, kind: accountKind(name), rows: list, ...totals(list) }))
    .sort((a, b) => (a.name === NO_ACCOUNT) - (b.name === NO_ACCOUNT) || a.name.localeCompare(b.name, "el"));
}
