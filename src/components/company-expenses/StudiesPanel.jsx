import React, { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { buildStudies, isPrvk } from "@/lib/studies";

const fmt = (n) => (n == null ? "—" : new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(n));
const day = (d) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "χωρίς ημ/νία");
const METHODS = { cash: "Μετρητά", bank: "Τράπεζα" };
const SIDES = {
  in: { title: "Προσφορές προς πελάτη", paid: "Εισπράχθηκαν", add: "Είσπραξη", party: "Περιγραφή", tone: "text-emerald-700", head: "bg-emerald-50 border-emerald-100" },
  out: { title: "Πληρωμές προς συνεργάτες", paid: "Πληρώθηκαν", add: "Πληρωμή", party: "Συνεργάτης", tone: "text-rose-700", head: "bg-rose-50 border-rose-100" },
};
const Vat = ({ n, className = "text-amber-700" }) => (n ? <span className={`block text-xs font-normal ${className}`}>+ ΦΠΑ {fmt(n)}</span> : null);
const number = (v) => (v === "" || v == null ? null : Number(v));
const field = "w-full h-9 border border-gray-200 rounded-md px-3 text-sm bg-white";

function Field({ label, children }) {
  return <label className="block text-xs font-medium text-gray-500">{label}<div className="mt-1 text-gray-900">{children}</div></label>;
}

function Payments({ line, onPayment }) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {line.payments.map((p) => (
        <button key={p.id} type="button" title={p.notes || "Επεξεργασία"} onClick={() => onPayment(p, line)}
          className={`min-h-8 px-2 py-1 rounded-md border text-xs text-left tabular-nums hover:bg-gray-50 ${p.to_confirm ? "border-amber-300 bg-amber-50 text-amber-900" : p.to_prvk ? "border-blue-300 bg-blue-50 text-blue-900" : "border-gray-200 text-gray-700"}`}>
          {p.amount == null ? "χωρίς ποσό" : fmt(p.amount)}{p.vat_amount ? ` + ΦΠΑ ${fmt(p.vat_amount)}` : ""} · {day(p.date)}{p.method ? ` · ${METHODS[p.method]}` : ""}{p.to_prvk ? " · ✓ προς PRVK" : ""}{p.to_confirm ? " · προς επιβεβαίωση" : ""}
        </button>
      ))}
      <button type="button" onClick={() => onPayment({ offer_id: line.id, to_prvk: line.direction === "out" && isPrvk(line.party) }, line)} className="min-h-8 px-2 py-1 rounded-md border border-dashed border-gray-300 text-xs text-gray-600 hover:bg-gray-50">+ {SIDES[line.direction].add}</button>
    </div>
  );
}

function Line({ type, l, onOffer, onPayment }) {
  const s = SIDES[type];
  return (
    <li className="px-4 py-3 border-b border-gray-100">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#1e3a5f] break-words">{l.party}</p>
          <p className="text-xs text-gray-500">{l.phase}{l.notes ? ` · ${l.notes}` : ""}</p>
        </div>
        <Button variant="ghost" size="icon" className="w-8 h-8 shrink-0" aria-label={`Επεξεργασία ${l.party}${type === "out" ? ", πληρωμές" : ""}`} onClick={() => onOffer(l)}><Pencil className="w-3.5 h-3.5" /></Button>
      </div>
      <dl className="grid grid-cols-3 gap-2 mt-2 text-sm tabular-nums">
        <div><dt className="text-[11px] text-gray-500">Συμφωνία</dt><dd>{fmt(l.amount)}</dd></div>
        <div><dt className="text-[11px] text-gray-500">{s.paid}</dt><dd className={`font-semibold ${s.tone}`}>{fmt(l.paid)}<Vat n={l.vat} /></dd></div>
        <div><dt className="text-[11px] text-gray-500">Υπόλοιπο</dt><dd>{fmt(l.left)}</dd></div>
      </dl>
      {type === "out" && <Payments line={l} onPayment={onPayment} />}
    </li>
  );
}

// On a wide screen both sides share the same rows (subgrid), so each offer sits level with its payments.
function Side({ type, project, side, onOffer, onPayment }) {
  const s = SIDES[type];
  return (
    <section className="min-w-0 mb-4 rounded-lg border border-gray-100 overflow-hidden grid grid-rows-subgrid" style={{ gridRow: `span ${project.rows.length + 2}` }}>
      <header className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 ${s.head}`}>
        <h4 className={`text-sm font-semibold ${s.tone}`}>{s.title}</h4>
        <Button variant="ghost" size="sm" onClick={() => onOffer({ project_id: project.id, assignment: project.assignment, direction: type })}><Plus className="w-4 h-4 mr-1" />Προσφορά</Button>
      </header>
      <ul className="contents">
        {project.rows.map((row) => row[type]
          ? <Line key={row[type].id || `planned-${row.in.id}`} type={type} l={row[type]} onOffer={onOffer} onPayment={onPayment} />
          : <li key={`none-${row.out.id}`} className="px-4 lg:py-3 text-xs text-gray-400 lg:border-b border-gray-100"><span className="hidden lg:inline">Χωρίς δική του προσφορά προς πελάτη</span></li>)}
      </ul>
      <footer className="grid grid-cols-3 gap-2 px-4 py-2.5 bg-gray-50 text-sm font-semibold tabular-nums">
        <span>{fmt(side.agreed)}</span><span className={s.tone}>{fmt(side.paid)}<Vat n={side.vat} /></span><span>{fmt(side.left)}</span>
      </footer>
    </section>
  );
}

function Editor({ editing, projects, offers, onClose, onSaved, onPayment }) {
  const { kind, line } = editing;
  const isOffer = kind === "offer";
  const [form, setForm] = useState({ direction: "in", phase: "Μελέτη", ...editing.record });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const offerId = useRef(null); // the planned line, once saved, so a retry does not save it twice
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const entity = isOffer ? base44.entities.StudyOffer : base44.entities.StudyPayment;

  const run = async (work) => {
    setBusy(true);
    setError("");
    try {
      await work();
      onSaved();
    } catch (e) {
      console.error(e);
      setError("Δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
      setBusy(false);
    }
  };
  const save = (e) => {
    e.preventDefault();
    const data = isOffer
      ? { project_id: form.project_id, direction: form.direction, phase: form.phase, assignment: (form.assignment || "").trim(), party: form.party.trim(), amount: number(form.amount), notes: form.notes || "", ...(form.direction === "out" && { pair_id: form.pair_id || "" }) }
      : { offer_id: form.offer_id, date: form.date || null, amount: number(form.amount), vat_amount: number(form.vat_amount), method: form.method || null, to_confirm: !!form.to_confirm, notes: form.notes || "", ...(line.direction === "out" && { to_prvk: !!form.to_prvk }) };
    run(async () => {
      if (!isOffer && line.planned && !offerId.current) {
        const { project_id, assignment, direction, phase, party, pair_id } = line;
        offerId.current = (await base44.entities.StudyOffer.create({ project_id, assignment, direction, phase, party, pair_id })).id;
      }
      if (offerId.current) data.offer_id = offerId.current;
      return form.id ? entity.update(form.id, data) : entity.create(data);
    });
  };
  const remove = () => {
    if (isOffer && line?.payments?.length) return setError("Η προσφορά έχει πληρωμές. Διάγραψε πρώτα αυτές.");
    if (window.confirm(isOffer ? "Διαγραφή προσφοράς;" : "Διαγραφή πληρωμής;")) run(() => entity.delete(form.id));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{isOffer ? "Προσφορά" : `${SIDES[line.direction].add}: ${line.party}`}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          {isOffer ? (
            <>
              <Field label="Έργο *"><select required className={field} value={form.project_id || ""} onChange={set("project_id")}><option value="">Επιλέξτε έργο...</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              <Field label="Ανάθεση (αν το έργο έχει πάνω από μία, π.χ. NEW)"><Input value={form.assignment || ""} onChange={set("assignment")} /></Field>
              <Field label="Είδος *"><select className={field} value={form.direction} onChange={set("direction")}><option value="in">Από πελάτη προς PRVK</option><option value="out">Από PRVK προς συνεργάτη</option></select></Field>
              <Field label={`${SIDES[form.direction].party} *`}><Input required pattern=".*\S.*" value={form.party || ""} onChange={set("party")} /></Field>
              {form.direction === "out" && (
                <Field label="Δίπλα στην προσφορά προς πελάτη">
                  <select className={field} value={form.pair_id || ""} onChange={set("pair_id")}>
                    <option value="">Καμία</option>
                    {offers.filter((o) => o.direction === "in" && o.project_id === form.project_id && (o.assignment || "") === (form.assignment || "").trim()).map((o) => <option key={o.id} value={o.id}>{o.party} ({o.phase})</option>)}
                  </select>
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Φάση *"><Input required list="study-phases" value={form.phase} onChange={set("phase")} /><datalist id="study-phases"><option value="Μελέτη" /><option value="Επίβλεψη" /></datalist></Field>
                <Field label="Καθαρό ποσό (€)"><Input type="number" step="0.01" min="0" value={form.amount ?? ""} onChange={set("amount")} /></Field>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Καθαρό ποσό (€)"><Input type="number" step="0.01" required={!form.to_confirm} value={form.amount ?? ""} onChange={set("amount")} /></Field>
                <Field label="ΦΠΑ (€)"><Input type="number" step="0.01" value={form.vat_amount ?? ""} onChange={set("vat_amount")} /></Field>
                <Field label="Ημερομηνία"><Input type="date" value={form.date?.slice(0, 10) || ""} onChange={set("date")} /></Field>
                <Field label="Τρόπος"><select className={field} value={form.method || ""} onChange={set("method")}><option value="">Άγνωστο</option><option value="cash">Μετρητά</option><option value="bank">Τράπεζα</option></select></Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={!!form.to_confirm} onChange={(e) => setForm((f) => ({ ...f, to_confirm: e.target.checked }))} />Προς επιβεβαίωση</label>
              {line.direction === "out" && (
                <label className="flex items-start gap-2 text-sm text-gray-700"><input type="checkbox" className="mt-1" checked={!!form.to_prvk} onChange={(e) => setForm((f) => ({ ...f, to_prvk: e.target.checked }))} /><span>Προς PRVK<span className="block text-xs text-gray-500">Φαίνεται στις πληρωμές συνεργατών, αλλά τα χρήματα μένουν στην PRVK.</span></span></label>
              )}
            </>
          )}
          <Field label="Σημειώσεις"><Input value={form.notes || ""} onChange={set("notes")} /></Field>
          {isOffer && form.id && line.direction === "in" && (
            <div>
              <p className="text-xs font-medium text-gray-500">Εισπράξεις</p>
              <Payments line={line} onPayment={onPayment} />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={busy} className="flex-1 bg-[#1e3a5f] hover:bg-[#152a45]">Αποθήκευση</Button>
            {form.id && <Button type="button" variant="outline" disabled={busy} className="text-red-600" onClick={remove}><Trash2 className="w-4 h-4 mr-1" />Διαγραφή</Button>}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function StudiesPanel() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const offers = useQuery({ queryKey: ["study-offers"], queryFn: () => base44.entities.StudyOffer.list("created_date") });
  const payments = useQuery({ queryKey: ["study-payments"], queryFn: () => base44.entities.StudyPayment.list("date") });
  const { data: projects = [] } = useQuery({ queryKey: ["projects-list"], queryFn: () => base44.entities.Project.list("name") });

  if (offers.isLoading || payments.isLoading) return <p className="py-16 text-center text-gray-500">Φόρτωση...</p>;
  if (offers.isError || payments.isError) return <p role="alert" className="py-16 text-center text-red-700">Οι προσφορές δεν φορτώθηκαν. Ανανέωσε τη σελίδα.</p>;

  const studies = buildStudies(offers.data, payments.data, projects);
  const total = studies.reduce((s, p) => s + p.kept, 0);
  const openOffer = (record) => setEditing({ kind: "offer", record, line: record });
  const openPayment = (record, line) => setEditing({ kind: "payment", record, line });
  const saved = () => {
    setEditing(null);
    for (const key of ["study-offers", "study-payments", "general-income", "general-incomes"]) queryClient.invalidateQueries({ queryKey: [key] });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">Τα ποσά είναι καθαρά. Ο ΦΠΑ φαίνεται επιπλέον, όπου υπάρχει.{studies.length > 1 && <> Μένει στην PRVK από όλες τις αναθέσεις: <strong className="text-[#1e3a5f] tabular-nums">{fmt(total)}</strong></>}</p>
        <Button className="bg-[#1e3a5f] hover:bg-[#152a45]" onClick={() => openOffer({})}><Plus className="w-4 h-4 mr-2" />Νέα προσφορά</Button>
      </div>
      {studies.length === 0 && <p className="bg-white rounded-xl border border-gray-100 py-16 text-center text-gray-500">Δεν υπάρχουν προσφορές ακόμα.</p>}
      {studies.map((p) => (
        <article key={p.key} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-[#1e3a5f]">{p.name}</h3>
            {p.toConfirm > 0 && <span className="text-xs rounded-md bg-amber-50 text-amber-900 border border-amber-300 px-2 py-1">{p.toConfirm} προς επιβεβαίωση</span>}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 px-4">
            <Side type="in" project={p} side={p.incoming} onOffer={openOffer} onPayment={openPayment} />
            <Side type="out" project={p} side={p.outgoing} onOffer={openOffer} onPayment={openPayment} />
          </div>
          <div className="px-4 py-4 bg-[#1e3a5f] text-white flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm">Μένει στην PRVK</p>
              <p className="text-2xl font-bold tabular-nums">{fmt(p.kept)}</p>
            </div>
            <div className="text-xs text-blue-100 space-y-0.5 tabular-nums">
              <p>{fmt(p.incoming.paid)} εισπράξεις − {fmt(p.partners.paid)} πληρωμές σε συνεργάτες</p>
              {p.toPrvk > 0 && <p>Πληρωμές προς PRVK, δεν αφαιρούνται: {fmt(p.toPrvk)}</p>}
              {(p.incoming.vat > 0 || p.partners.vat > 0) && <p>Επιπλέον ΦΠΑ: {fmt(p.incoming.vat)} στις εισπράξεις, {fmt(p.partners.vat)} στις πληρωμές</p>}
              <p>Οφείλονται ακόμη σε συνεργάτες: {fmt(p.partners.left)}</p>
              <p>{p.shared ? "Στο Income γράφεται ως «extras», μαζί με τις άλλες αναθέσεις του έργου" : "Γράφεται αυτόματα στο Income ως «extras»"}</p>
            </div>
          </div>
        </article>
      ))}
      {editing && <Editor key={`${editing.kind}-${editing.record.id || "new"}`} editing={editing} projects={projects} offers={offers.data} onClose={() => setEditing(null)} onSaved={saved} onPayment={openPayment} />}
    </div>
  );
}
