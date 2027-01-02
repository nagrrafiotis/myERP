// VAT inside a record's total. Invoices call it tax_amount, everything else vat_amount.
// On a record, "amount" and "total_amount" always include the VAT.
export const vatOf = (r) => Number(r?.vat_amount ?? r?.tax_amount) || 0;
export const sumVat = (rows) => Math.round(rows.reduce((s, r) => s + vatOf(r), 0) * 100) / 100;
export const vatIn = (total, rate = 24) => Math.round(((Number(total) || 0) * rate * 100) / (100 + rate)) / 100;
