import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Download, HardDriveDownload, Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { createBackup, readBackup, restoreBackup } from "@/api/backup";
import { isBackupDue } from "@/lib/backupDue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function save(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

const time = (date) => format(new Date(date), "dd/MM/yyyy HH:mm");

function Plan({ plan, busy, onRestore, onCancel }) {
  const { missing, changed, files, absent } = plan.counts;
  const nothing = !missing && !files;
  return (
    <div role="region" aria-label="Επαναφορά" className="rounded-lg border border-gray-200 p-4 space-y-3 text-sm text-gray-700">
      <p className="font-medium text-gray-900">Αντίγραφο από {time(plan.date)}, με {plan.saved} εγγραφές</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Λείπουν σήμερα από το myERP: {missing} εγγραφές και {files + absent} αρχεία.</li>
        <li>Έχουν άλλες τιμές σήμερα: {changed} εγγραφές.</li>
        {absent > 0 && <li className="text-red-600">{absent} από τα αρχεία που λείπουν δεν υπάρχουν σε αυτό που διάλεξες. Διάλεξε ολόκληρο το ZIP, ή όλα τα ZIP μαζί αν το Google Drive έδωσε πολλά.</li>}
      </ul>
      {nothing && !changed && !absent && <p className="text-emerald-700">Όλα όσα έχει το αντίγραφο υπάρχουν ήδη στο myERP. Δεν χρειάζεται επαναφορά.</p>}
      <div className="flex flex-wrap gap-3">
        {!nothing && <Button size="sm" disabled={busy} onClick={() => onRestore(false)} className="bg-[#1e3a5f] hover:bg-[#152a45]">Φέρε πίσω όσα λείπουν</Button>}
        {changed > 0 && <Button size="sm" variant="outline" disabled={busy} onClick={() => onRestore(true)}>Επιστροφή και στις παλιές τιμές</Button>}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>Κλείσιμο</Button>
      </div>
    </div>
  );
}

export default function BackupCard({ user, onDone }) {
  const queryClient = useQueryClient();
  const input = useRef(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [plan, setPlan] = useState(null);

  const run = async (label, work) => {
    setBusy(label);
    setMessage(null);
    try {
      setMessage(await work());
    } catch (error) {
      console.error(error);
      setMessage({ bad: true, text: `Δεν ολοκληρώθηκε: ${error.message}` });
    }
    setBusy("");
  };

  const download = () => run("Ετοιμάζεται...", async () => {
    const { blob, records, files, failed } = await createBackup((done, all) => setBusy(`Αρχεία ${done} από ${all}`));
    save(blob, `myERP-backup-${format(new Date(), "yyyy-MM-dd-HHmm")}.zip`);
    const size = `${Math.max(1, Math.round(blob.size / 1e6))} MB`;
    if (failed.length) return { bad: true, text: `Το αντίγραφο κατέβηκε, αλλά λείπουν ${failed.length} αρχεία. Δοκίμασε ξανά.` };
    await base44.auth.updateMe({ last_backup_download_date: new Date().toISOString() });
    onDone();
    return { text: `Κατέβηκε: ${records} εγγραφές και ${files} αρχεία (${size}). Θα το βρεις στις Λήψεις.` };
  });

  const choose = (event) => {
    const files = [...event.target.files];
    event.target.value = "";
    if (!files.length) return;
    setPlan(null);
    run("Έλεγχος αντιγράφου...", async () => {
      const found = await readBackup(files);
      setPlan(found);
      return null;
    });
  };

  const restore = (withChanged) => {
    const { missing, changed, files } = plan.counts;
    if (withChanged && !window.confirm(`${changed} εγγραφές θα γυρίσουν όπως ήταν στις ${time(plan.date)}. Ό,τι άλλαξες σε αυτές μετά, θα χαθεί. Κατέβασε πρώτα ένα νέο αντίγραφο αν δεν είσαι σίγουρος. Συνέχεια;`)) return;
    run("Επαναφορά...", async () => {
      await restoreBackup(plan, { withChanged });
      queryClient.invalidateQueries();
      setPlan(null);
      return { text: `Ολοκληρώθηκε: επέστρεψαν ${missing} εγγραφές και ${files} αρχεία${withChanged ? `, και ${changed} γύρισαν στις παλιές τιμές` : ""}.` };
    });
  };

  return (
    <Card className="bg-white shadow-sm mb-8">
      <CardHeader className="border-b border-gray-100">
        <div className="flex items-center gap-3">
          <HardDriveDownload className="w-6 h-6 shrink-0 text-[#1e3a5f]" />
          <div>
            <CardTitle className="text-xl text-[#1e3a5f]">Αντίγραφο ασφαλείας</CardTitle>
            <p className="text-sm text-gray-500 mt-1">Όλα τα δεδομένα και τα αρχεία σε ένα ZIP στον υπολογιστή σου, μαζί με Excel</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-3">
        <div className="flex flex-wrap gap-3">
          <Button onClick={download} disabled={!!busy} className="bg-[#1e3a5f] hover:bg-[#152a45]">
            {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            {busy || "Κατέβασμα αντιγράφου"}
          </Button>
          <Button variant="outline" disabled={!!busy} onClick={() => input.current.click()} className="border-[#1e3a5f] text-[#1e3a5f]">
            <Upload className="w-4 h-4 mr-2" />
            Επαναφορά από αντίγραφο
          </Button>
          <input ref={input} id="backup-restore" type="file" accept=".zip,.json" multiple className="hidden" onChange={choose} />
        </div>
        <p className={`text-sm ${isBackupDue(user) ? "text-amber-700" : "text-gray-500"}`}>
          {user?.last_backup_download_date
            ? `Τελευταίο αντίγραφο: ${time(user.last_backup_download_date)}${isBackupDue(user) ? ". Πέρασε μία εβδομάδα, κατέβασε νέο." : ""}`
            : "Δεν έχεις κατεβάσει αντίγραφο ακόμα."}
        </p>
        {plan && <Plan plan={plan} busy={!!busy} onRestore={restore} onCancel={() => setPlan(null)} />}
        {message && <p role="status" className={`text-sm ${message.bad ? "text-red-600" : "text-emerald-700"}`}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
