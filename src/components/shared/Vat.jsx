import React from "react";
import { Input } from "@/components/ui/input";
import { vatIn } from "@/lib/vat";

const fmt = (n) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(n || 0);

// "Καθαρά X + ΦΠΑ Y" under a total that includes VAT. Shows nothing when there is no VAT.
export function VatSplit({ total, vat, className = "" }) {
  if (!vat) return null;
  return (
    <span className={`block text-xs font-normal text-gray-500 tabular-nums ${className}`}>
      <span className="inline-block">Καθαρά {fmt(total - vat)}</span>{" "}
      <span className="inline-block text-amber-700">+ ΦΠΑ {fmt(vat)}</span>
    </span>
  );
}

// The VAT that is inside "total". Optional: most records have none.
export function VatInput({ value, total, onChange, className = "" }) {
  const tooMuch = Number(value) > Number(total || 0);
  return (
    <div className={className}>
      <div className="flex gap-2">
        <Input type="number" step="0.01" min="0" max={Number(total) || 0} aria-label="ΦΠΑ μέσα στο ποσό" value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder="0.00" />
        <button type="button" disabled={!Number(total)} onClick={() => onChange(String(vatIn(total)))}
          className="shrink-0 px-2 rounded-md border border-gray-200 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50" title="Υπολογισμός 24% από το ποσό">24%</button>
      </div>
      {tooMuch && <p role="alert" className="text-xs text-red-700 mt-1">Ο ΦΠΑ δεν μπορεί να είναι μεγαλύτερος από το ποσό.</p>}
    </div>
  );
}
