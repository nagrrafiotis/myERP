// Totals for Offers/Studies. Amounts are net of VAT; the VAT paid is added up separately. The database does the same sum for the "extras" income.
const cents = (n) => Math.round(n * 100) / 100;
const sumVat = (rows) => cents(rows.reduce((s, r) => s + (Number(r.vat_amount) || 0), 0));
const sum = (rows) => cents(rows.reduce((s, r) => s + (Number(r.amount) || 0), 0));

export const isExtras = (income) => String(income?.id || "").startsWith("extras-");

export function buildStudies(offers, payments, projects) {
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const side = (rows) => {
    const lines = rows
      .map((o) => {
        const own = payments.filter((p) => p.offer_id === o.id).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
        const paid = sum(own);
        return { ...o, payments: own, paid, vat: sumVat(own), left: o.amount == null ? null : cents(o.amount - paid) };
      })
      .sort((a, b) => (a.position || 0) - (b.position || 0) || String(a.created_date).localeCompare(String(b.created_date)));
    return { lines, agreed: sum(lines), paid: cents(lines.reduce((s, l) => s + l.paid, 0)), vat: cents(lines.reduce((s, l) => s + l.vat, 0)), left: cents(lines.reduce((s, l) => s + (l.left || 0), 0)) };
  };
  return [...new Set(offers.map((o) => o.project_id))]
    .map((id) => {
      const own = offers.filter((o) => o.project_id === id);
      const incoming = side(own.filter((o) => o.direction === "in"));
      const outgoing = side(own.filter((o) => o.direction === "out"));
      const toConfirm = [...incoming.lines, ...outgoing.lines].flatMap((l) => l.payments).filter((p) => p.to_confirm).length;
      return { id, name: names.get(id) || "Άγνωστο έργο", incoming, outgoing, kept: cents(incoming.paid - outgoing.paid), toConfirm };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "el"));
}
