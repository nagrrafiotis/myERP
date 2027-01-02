import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { AlertTriangle, ChevronRight, HelpCircle, Landmark, Wallet } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { VatSplit } from "@/components/shared/Vat";
import { buildAccounts, byAccount, totals } from "@/lib/accountTotals";

const fmt = (n) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(n || 0);
const records = (n) => (n === 1 ? "1 εγγραφή" : `${n} εγγραφές`);
const day = (d) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "χωρίς ημερομηνία");
const MONTHS = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
const KINDS = {
  cash: { label: "Cash", icon: Wallet, color: "bg-amber-100 text-amber-700" },
  bank: { label: "Bank", icon: Landmark, color: "bg-blue-100 text-blue-700" },
  other: { label: "Χωρίς Cash ή Bank", icon: HelpCircle, color: "bg-gray-100 text-gray-600" },
};
const netColor = (n) => (n < 0 ? "text-rose-700" : "text-[#1e3a5f]");

function Amounts({ t }) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      {[["Έσοδα", t.income, "text-emerald-700", t.incomeVat], ["Έξοδα", t.expense, "text-rose-700", t.expenseVat], ["Διαφορά", t.net, netColor(t.net)]].map(([label, value, color, vat]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-gray-500">{label}</dt>
          <dd className={`text-sm sm:text-base font-semibold tabular-nums ${color}`}>{fmt(value)}<VatSplit total={value} vat={vat} /></dd>
        </div>
      ))}
    </dl>
  );
}

function AccountRow({ account, onOpen }) {
  return (
    <button onClick={() => onOpen(account)} className="w-full text-left px-4 sm:px-5 py-3 border-t border-gray-100 hover:bg-gray-50">
      <span className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-medium text-[#1e3a5f]">{account.name}</span>
        <span className="flex items-center text-xs text-gray-500 whitespace-nowrap">{records(account.count)}<ChevronRight className="w-4 h-4" /></span>
      </span>
      <Amounts t={account} />
    </button>
  );
}

function KindCard({ kind, rows, onOpen }) {
  const { label, icon: Icon, color } = KINDS[kind];
  return (
    <section className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-3 mb-3">
          <span className={`p-2 rounded-lg ${color}`}><Icon className="w-5 h-5" /></span>
          <h3 className="font-bold text-lg text-[#1e3a5f]">{label}</h3>
        </div>
        <Amounts t={totals(rows)} />
      </div>
      {byAccount(rows).map((a) => <AccountRow key={a.name} account={a} onOpen={onOpen} />)}
    </section>
  );
}

function Group({ title, note, rows, onOpen }) {
  const kinds = ["cash", "bank", "other"].filter((k) => k !== "other" || rows.some((r) => r.kind === k));
  return (
    <div className="mb-10">
      <h2 className="text-xl font-bold text-[#1e3a5f]">{title}</h2>
      <p className="text-sm text-gray-500 mt-1 mb-4">{note}</p>
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-5 mb-4">
        <h3 className="font-semibold text-gray-600 text-sm mb-2">Σύνολο</h3>
        <Amounts t={totals(rows)} />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {kinds.map((k) => <KindCard key={k} kind={k} rows={rows.filter((r) => r.kind === k)} onOpen={onOpen} />)}
      </div>
    </div>
  );
}

function Notice({ children, rows, onOpen, title }) {
  return (
    <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4 text-sm text-amber-900">
      <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
      <div>
        <p>{children}</p>
        <button className="mt-1 font-semibold underline" onClick={() => onOpen({ name: title, rows, ...totals(rows) })}>Δες τις εγγραφές</button>
      </div>
    </div>
  );
}

const useList = (queryKey, entity, sort, enabled) =>
  useQuery({ queryKey: [queryKey], queryFn: () => base44.entities[entity].list(sort), staleTime: 30000, enabled });

export default function Accounts() {
  const [year, setYear] = useState("all");
  const [month, setMonth] = useState("all");
  const [open, setOpen] = useState(null);

  const { data: user, isLoading: userLoading } = useQuery({ queryKey: ["current-user-layout"], queryFn: () => base44.auth.me(), staleTime: 10000 });
  const isAdmin = user?.role === "admin";
  const queries = {
    expenses: useList("expenses", "Expense", "-date", isAdmin),
    incomes: useList("incomes", "Income", "-date", isAdmin),
    generalExpenses: useList("general-expenses", "GeneralExpense", "-date", isAdmin),
    generalIncomes: useList("general-income", "GeneralIncome", "-date", isAdmin),
    payroll: useList("payroll", "Payroll", "-payment_date", isAdmin),
    bankTransactions: useList("bank-transactions", "BankTransaction", "-date", isAdmin),
    paymentSources: useList("paymentSources", "PaymentSource", "name", isAdmin),
    invoices: useList("invoices", "Invoice", "-created_date", isAdmin),
    projects: useList("projects", "Project", "-created_date", isAdmin),
  };
  const list = Object.values(queries);
  const data = list.map((q) => q.data);
  const all = useMemo(
    () => buildAccounts(Object.fromEntries(Object.keys(queries).map((k, i) => [k, data[i]]))),
    data
  );

  if (userLoading || (isAdmin && list.some((q) => q.isLoading))) return <p className="p-10 text-center text-gray-500">Φόρτωση...</p>;
  if (!isAdmin) return <p className="p-10 text-center text-gray-500">Η σελίδα αυτή είναι μόνο για τον διαχειριστή.</p>;
  // Never show totals built from half the records.
  if (list.some((q) => q.isError)) {
    return (
      <div className="p-10 text-center text-gray-600">
        <p>Δεν φορτώθηκαν όλες οι εγγραφές, γι' αυτό δεν δείχνω σύνολα.</p>
        <button className="mt-2 font-semibold underline" onClick={() => list.forEach((q) => q.isError && q.refetch())}>Δοκίμασε ξανά</button>
      </div>
    );
  }

  const years = [...new Set([...all.prvk, ...all.others, ...all.pending].map((r) => r.date.slice(0, 4)).filter(Boolean))].sort().reverse();
  const inPeriod = (r) => year === "all" || (r.date.startsWith(year) && (month === "all" || r.date.slice(5, 7) === month));
  const prvk = all.prvk.filter(inPeriod);
  const others = all.others.filter(inPeriod);
  const pending = all.pending.filter(inPeriod);
  const duplicates = prvk.filter((r) => r.duplicate);

  return (
    <div className="min-h-screen bg-[#fafafa] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-[#1e3a5f]">Cash & Bank</h1>
            <p className="text-gray-500 text-sm mt-1">Έσοδα και έξοδα ανά λογαριασμό. Τα ποσά έχουν μέσα τον ΦΠΑ, που φαίνεται από κάτω όπου είναι γραμμένος.</p>
          </div>
          <div className="flex gap-2">
            <Select value={year} onValueChange={(v) => { setYear(v); if (v === "all") setMonth("all"); }}>
              <SelectTrigger aria-label="Έτος" className="w-36 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Όλα τα έτη</SelectItem>
                {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={month} onValueChange={setMonth} disabled={year === "all"}>
              <SelectTrigger aria-label="Μήνας" className="w-40 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Όλοι οι μήνες</SelectItem>
                {MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1).padStart(2, "0")}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {duplicates.length > 0 && (
          <Notice title="Πιθανά διπλά έξοδα" rows={duplicates} onOpen={setOpen}>
            {records(duplicates.length)} εξόδων της PRVK ({fmt(totals(duplicates).expense)}): φαίνονται γραμμένες δύο φορές, ενώ η τράπεζα τις δείχνει μία. Μετράνε ακόμα στα σύνολα.
          </Notice>
        )}
        {pending.length > 0 && (
          <Notice title="Έσοδα που δεν μεταφέρθηκαν" rows={pending} onOpen={setOpen}>
            Έσοδα {fmt(totals(pending).income)} δεν έχουν σημειωθεί ως «Μεταφέρθηκε» στο Company Finances, γι' αυτό δεν μετράνε στα σύνολα.
          </Notice>
        )}

        <Group title="PRVK" rows={prvk} onOpen={setOpen}
          note="Έσοδα και έξοδα της εταιρείας, μισθοδοσία, και έξοδα έργων που πληρώθηκαν από λογαριασμό PRVK. Στα έσοδα, ο λογαριασμός δείχνει από πού ήρθαν τα χρήματα." />
        <Group title="Λογαριασμοί έργων" rows={others} onOpen={setOpen}
          note="Έσοδα, έξοδα και τιμολόγια των έργων που δεν πέρασαν από λογαριασμό PRVK." />
      </div>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[85dvh] flex flex-col">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.name}</DialogTitle>
                <DialogDescription>{records(open.count)}</DialogDescription>
              </DialogHeader>
              <Amounts t={open} />
              <ul className="overflow-y-auto min-h-0 -mx-2 px-2">
                {[...open.rows].sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-3 py-2.5 border-t border-gray-100 text-sm">
                    <div className="min-w-0">
                      <p className="text-gray-900 break-words">{r.description}</p>
                      <p className="text-xs text-gray-500 break-words">{day(r.date)}{r.detail && ` · ${r.detail}`}{r.duplicate && <strong className="text-amber-700"> · πιθανό διπλό</strong>}</p>
                    </div>
                    <span className={`font-semibold tabular-nums text-right shrink-0 max-w-[50%] ${r.type === "income" ? "text-emerald-700" : "text-rose-700"}`}>
                      {r.type === "income" ? "+" : "−"}{fmt(r.amount)}
                      <VatSplit total={r.amount} vat={r.vat_amount} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
