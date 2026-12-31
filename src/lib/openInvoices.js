const key = (r, amount) => `${r.project_id || ""}|${Math.round((amount || 0) * 100)}`;

// Invoices to add to the totals: all except those that also exist as an expense
// or income record. The "transferred" mark alone does not prove that, because it
// can be set by hand; the record itself must be there (same project and amount).
export function openInvoices(invoices = [], expenses = [], incomes = []) {
  const count = (rows) => rows.reduce((m, r) => m.set(key(r, r.amount), (m.get(key(r, r.amount)) || 0) + 1), new Map());
  const left = { expense: count(expenses), income: count(incomes) };
  return invoices.filter((inv) => {
    if (inv.status !== "transferred") return true;
    const records = left[inv.type === "income" ? "income" : "expense"];
    const k = key(inv, inv.total_amount);
    if (!records.get(k)) return true;
    records.set(k, records.get(k) - 1);
    return false;
  });
}
