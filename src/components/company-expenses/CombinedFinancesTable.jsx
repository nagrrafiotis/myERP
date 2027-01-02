import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Search, Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SortableHeader, { applySort } from "@/components/ui/sort-select";
import { MobileCard } from "@/components/shared/MobileCard";
import { VatSplit } from "@/components/shared/Vat";
import { vatOf, sumVat } from "@/lib/vat";

const fmt = (n) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(n || 0);

const TYPES = {
  payroll: { label: "Μισθοδοσία", color: "bg-blue-100 text-blue-700" },
  expense: { label: "Γενικό Έξοδο", color: "bg-rose-100 text-rose-700" },
  income: { label: "Γενικό Έσοδο", color: "bg-emerald-100 text-emerald-700" },
};

const dateLabel = (d) => (d ? format(new Date(d), "dd/MM/yyyy") : "—");

export default function CombinedFinancesTable() {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterSource, setFilterSource] = useState("all");
  const [sortField, setSortField] = useState("date");
  const [sortDirection, setSortDirection] = useState("desc");
  const handleSort = (field, direction) => { setSortField(field); setSortDirection(direction); };

  const { data: payroll = [], isLoading: loadingPayroll } = useQuery({
    queryKey: ["payroll"],
    queryFn: () => base44.entities.Payroll.list("-payment_date"),
  });
  const { data: expenses = [], isLoading: loadingExpenses } = useQuery({
    queryKey: ["general-expenses"],
    queryFn: () => base44.entities.GeneralExpense.list("-date"),
  });
  const { data: incomes = [], isLoading: loadingIncome } = useQuery({
    queryKey: ["general-income"],
    queryFn: () => base44.entities.GeneralIncome.list("-date"),
  });

  const isLoading = loadingPayroll || loadingExpenses || loadingIncome;

  const rows = useMemo(() => {
    const p = payroll.map((r) => ({
      id: r.id,
      type: "payroll",
      description: r.employee_name || "—",
      category: r.period || "",
      payment_source: r.payment_source || "",
      date: r.payment_date || "",
      amount: -(r.net_salary || 0),
    }));
    const e = expenses.map((r) => ({
      id: r.id,
      type: "expense",
      description: r.description || "—",
      category: r.category || "",
      payment_source: r.payment_source || "",
      date: r.date || "",
      amount: -(r.amount || 0),
      vat_amount: vatOf(r),
    }));
    const i = incomes.map((r) => ({
      id: r.id,
      type: "income",
      description: r.description || "—",
      category: r.category || "",
      payment_source: r.payment_source || "",
      date: r.date || "",
      amount: r.total_amount || r.net_amount || 0,
      vat_amount: vatOf(r),
    }));
    return [...p, ...e, ...i];
  }, [payroll, expenses, incomes]);

  const sourceOptions = useMemo(
    () => [...new Set(rows.map((r) => r.payment_source.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "el")),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchSearch = !q || r.description.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
      const matchType = filterType === "all" || r.type === filterType;
      const matchSource = filterSource === "all" || r.payment_source.trim().toLowerCase() === filterSource.toLowerCase();
      return matchSearch && matchType && matchSource;
    });
  }, [rows, search, filterType, filterSource]);

  const sorted = applySort(filtered, sortField, sortDirection);

  const totalIncome = filtered.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0);
  const totalExpense = filtered.filter((r) => r.amount < 0).reduce((s, r) => s + r.amount, 0);
  const netTotal = totalIncome + totalExpense;

  return (
    <div>
      {/* Totals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[
          { label: "Σύνολο Εσόδων", value: fmt(totalIncome), total: totalIncome, vat: sumVat(filtered.filter((r) => r.amount > 0)), color: "text-emerald-700", bg: "bg-emerald-100 text-emerald-700" },
          { label: "Σύνολο Εξόδων", value: fmt(Math.abs(totalExpense)), total: Math.abs(totalExpense), vat: sumVat(filtered.filter((r) => r.amount < 0)), color: "text-rose-700", bg: "bg-rose-100 text-rose-700" },
          { label: "Καθαρό Αποτέλεσμα", value: fmt(netTotal), color: netTotal >= 0 ? "text-emerald-700" : "text-rose-700", bg: "bg-[#1e3a5f]/10 text-[#1e3a5f]" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${s.bg}`}>
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className={`text-lg font-bold tabular-nums ${s.color}`}>{s.value}</p>
                <VatSplit total={s.total} vat={s.vat} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 flex flex-wrap gap-3 items-center mb-4">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input placeholder="Αναζήτηση..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Τύπος" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Όλοι οι τύποι</SelectItem>
            <SelectItem value="income">Γενικά Έσοδα</SelectItem>
            <SelectItem value="expense">Γενικά Έξοδα</SelectItem>
            <SelectItem value="payroll">Μισθοδοσία</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterSource} onValueChange={setFilterSource}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Πηγή πληρωμής" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Όλες οι πηγές</SelectItem>
            {sourceOptions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="text-center py-16 text-gray-400">Φόρτωση...</div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-16">
            <Wallet className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400">Δεν βρέθηκαν εγγραφές</p>
          </div>
        ) : (
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm table-fixed">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-3 py-3 text-left w-28"><SortableHeader label="Ημ/νία" field="date" sortField={sortField} sortDirection={sortDirection} onSort={handleSort} /></th>
                  <th className="px-3 py-3 text-left w-36"><SortableHeader label="Τύπος" field="type" sortField={sortField} sortDirection={sortDirection} onSort={handleSort} /></th>
                  <th className="px-3 py-3 text-left"><SortableHeader label="Περιγραφή" field="description" sortField={sortField} sortDirection={sortDirection} onSort={handleSort} /></th>
                  <th className="px-3 py-3 text-left w-40"><SortableHeader label="Κατηγορία / Περίοδος" field="category" sortField={sortField} sortDirection={sortDirection} onSort={handleSort} /></th>
                  <th className="px-3 py-3 text-left w-36"><SortableHeader label="Πηγή" field="payment_source" sortField={sortField} sortDirection={sortDirection} onSort={handleSort} /></th>
                  <th className="px-3 py-3 text-right w-28 font-medium text-gray-600">ΦΠΑ</th>
                  <th className="px-3 py-3 text-right w-32"><SortableHeader label="Ποσό" field="amount" sortField={sortField} sortDirection={sortDirection} onSort={handleSort} align="right" /></th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr key={`${r.type}-${r.id}`} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-3 py-3 text-gray-500 text-xs whitespace-nowrap">{dateLabel(r.date)}</td>
                    <td className="px-3 py-3">
                      <Badge className={`${TYPES[r.type].color} border-0 text-xs whitespace-nowrap`}>{TYPES[r.type].label}</Badge>
                    </td>
                    <td className="px-3 py-3 font-medium text-[#1e3a5f] truncate">{r.description}</td>
                    <td className="px-3 py-3 text-gray-600 text-xs truncate">{r.category || "—"}</td>
                    <td className="px-3 py-3 text-gray-500 text-xs truncate">{r.payment_source || "—"}</td>
                    <td className="px-3 py-3 text-right text-amber-700 tabular-nums">{r.vat_amount ? fmt(r.vat_amount) : "—"}</td>
                    <td className={`px-3 py-3 text-right font-semibold tabular-nums ${r.amount >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {r.amount >= 0 ? "+" : "−"}{fmt(Math.abs(r.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t border-gray-200">
                <tr>
                  <td colSpan={6} className="px-3 py-3 font-semibold text-gray-600">
                    Σύνολο ({filtered.length} εγγραφές) · Έσοδα {fmt(totalIncome)} · Έξοδα {fmt(Math.abs(totalExpense))}
                  </td>
                  <td className={`px-3 py-3 text-right font-bold tabular-nums ${netTotal >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                    {fmt(netTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Mobile cards */}
      {!isLoading && sorted.length > 0 && (
        <div className="md:hidden grid grid-cols-1 gap-3">
          {sorted.map((r) => (
            <MobileCard
              key={`${r.type}-${r.id}`}
              title={r.description}
              titleRight={
                <span className={`font-semibold tabular-nums text-right ${r.amount >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                  {r.amount >= 0 ? "+" : "−"}{fmt(Math.abs(r.amount))}
                  <VatSplit total={Math.abs(r.amount)} vat={r.vat_amount} />
                </span>
              }
              badge={<Badge className={`${TYPES[r.type].color} border-0 text-xs whitespace-nowrap`}>{TYPES[r.type].label}</Badge>}
              meta={`${dateLabel(r.date)} · ${r.category || "—"}`}
              rows={[{ label: "Πηγή", value: r.payment_source || "—" }]}
            />
          ))}
        </div>
      )}
    </div>
  );
}