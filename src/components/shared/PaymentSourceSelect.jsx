import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { matchPaymentSource } from "@/lib/paymentSources";

export const usePaymentSources = () => {
  const { data = [] } = useQuery({
    queryKey: ["paymentSources"],
    queryFn: () => base44.entities.PaymentSource.list("name"),
  });
  return data;
};

/**
 * The one way to choose a payment source: a list with only what is in
 * Settings > Payment Sources. An old record with a name that is no longer in
 * the list keeps it, marked, until another one is chosen.
 */
export default function PaymentSourceSelect({ value, onChange, className = "", emptyLabel = "Επιλέξτε πηγή...", ...props }) {
  const sources = usePaymentSources();
  const listed = matchPaymentSource(value, sources);
  const unlisted = !listed && value?.trim() ? value : "";
  return (
    <select
      aria-label="Πηγή πληρωμής"
      value={listed || unlisted}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full h-9 rounded-md border bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#1e3a5f] disabled:opacity-40 ${unlisted && sources.length ? "border-amber-400 text-amber-800" : "border-gray-200"} ${className}`}
      {...props}
    >
      <option value="">{emptyLabel}</option>
      {unlisted && <option value={unlisted} disabled>{sources.length ? `${unlisted} (δεν είναι στη λίστα)` : unlisted}</option>}
      {sources.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
    </select>
  );
}
