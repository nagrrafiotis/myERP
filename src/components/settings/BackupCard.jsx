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

export default function BackupCard({ user, onDone }) {
  const queryClient = useQueryClient();
  const input = useRef(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);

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

  const restore = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    run("Επαναφορά...", async () => {
      const backup = await readBackup(file);
      const day = format(new Date(backup.data.exported_at), "dd/MM/yyyy HH:mm");
      if (!window.confirm(`Αντίγραφο από ${day}. Θα επιστρέψουν μόνο όσα λείπουν σήμερα. Ό,τι υπάρχει δεν θα αλλάξει. Συνέχεια;`)) return null;
      const { records, files } = await restoreBackup(backup);
      queryClient.invalidateQueries();
      return { text: records || files ? `Επέστρεψαν ${records} εγγραφές και ${files} αρχεία.` : "Δεν έλειπε τίποτα." };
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
          <input ref={input} id="backup-restore" type="file" accept=".zip,.json" className="hidden" onChange={restore} />
        </div>
        <p className={`text-sm ${isBackupDue(user) ? "text-amber-700" : "text-gray-500"}`}>
          {user?.last_backup_download_date
            ? `Τελευταίο αντίγραφο: ${format(new Date(user.last_backup_download_date), "dd/MM/yyyy HH:mm")}${isBackupDue(user) ? ". Πέρασε μία εβδομάδα, κατέβασε νέο." : ""}`
            : "Δεν έχεις κατεβάσει αντίγραφο ακόμα."}
        </p>
        {message && <p role="status" className={`text-sm ${message.bad ? "text-red-600" : "text-emerald-700"}`}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
