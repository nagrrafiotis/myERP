import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Check, CloudUpload, Copy } from "lucide-react";
import { disconnectDrive, driveStatus, newDriveScript } from "@/api/driveBackup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const DAY = 24 * 3600 * 1000;
const time = (date) => format(new Date(date), "dd/MM/yyyy HH:mm");

function State({ status, hasScript }) {
  if (!status) return <p className="text-sm text-gray-500">Δεν έχει συνδεθεί ακόμα.</p>;
  if (!status.last_backup_date) return <p className="text-sm text-amber-700">Περιμένω το πρώτο αντίγραφο από το Google.{!hasScript && " Αν δεν έβαλες το κείμενο στο Google, πάτα «Νέα σύνδεση» για να το πάρεις ξανά μαζί με τα βήματα."}</p>;
  const late = Date.now() - new Date(status.last_backup_date) > DAY;
  return (
    <p className={`text-sm ${late ? "text-red-600" : "text-emerald-700"}`}>
      Τελευταίο αντίγραφο στο Drive: {time(status.last_backup_date)}
      {late && ". Έχει πάνω από μία μέρα να τρέξει, κάνε ξανά τη σύνδεση."}
    </p>
  );
}

export default function DriveBackupCard() {
  const [script, setScript] = useState("");
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");
  const { data: status, isLoading, error, refetch } = useQuery({ queryKey: ["drive-backup"], queryFn: driveStatus, refetchInterval: script ? 15000 : false });

  const act = async (work) => {
    setProblem("");
    try {
      await work();
      await refetch();
    } catch (e) {
      setProblem(`Δεν ολοκληρώθηκε: ${e.message}`);
    }
  };
  const connect = () => {
    if (status && !window.confirm("Το προηγούμενο κλειδί θα σταματήσει να ισχύει και θα χρειαστεί να βάλεις το νέο κείμενο στο Google. Συνέχεια;")) return;
    act(async () => { setScript(await newDriveScript()); setCopied(false); });
  };
  const disconnect = () => {
    if (window.confirm("Θα σταματήσουν τα αυτόματα αντίγραφα. Όσα υπάρχουν στο Drive θα μείνουν. Συνέχεια;")) act(async () => { await disconnectDrive(); setScript(""); });
  };
  const copy = () => act(async () => { await navigator.clipboard.writeText(script); setCopied(true); });

  return (
    <Card className="bg-white shadow-sm mb-8">
      <CardHeader className="border-b border-gray-100">
        <div className="flex items-center gap-3">
          <CloudUpload className="w-6 h-6 shrink-0 text-[#1e3a5f]" />
          <div>
            <CardTitle className="text-xl text-[#1e3a5f]">Αυτόματο αντίγραφο στο Google Drive</CardTitle>
            <p className="text-sm text-gray-500 mt-1">Κάθε 6 ώρες, στον δικό σου λογαριασμό Google, και με κλειστό υπολογιστή</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-4">
        {!isLoading && !error && <State status={status} hasScript={!!script} />}
        <div className="flex flex-wrap gap-3">
          <Button onClick={connect} disabled={isLoading || !!error} className="bg-[#1e3a5f] hover:bg-[#152a45]">{status ? "Νέα σύνδεση" : "Σύνδεση με Google Drive"}</Button>
          {status && <Button variant="outline" onClick={disconnect}>Αποσύνδεση</Button>}
        </div>
        {(problem || error) && <p role="alert" className="text-sm text-red-600">{problem || `Δεν φόρτωσε: ${error.message}`}</p>}
        {script && (
          <ol className="list-decimal pl-5 space-y-3 text-sm text-gray-700">
            <li>
              <Button size="sm" variant="outline" onClick={copy}>
                {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                {copied ? "Αντιγράφηκε" : "Αντιγραφή κειμένου"}
              </Button>
              <span className="block mt-1 text-gray-500">Έχει μέσα το κλειδί σου. Μην το στείλεις σε κανέναν.</span>
            </li>
            <li>Άνοιξε το <a className="underline text-[#1e3a5f]" href="https://script.new" target="_blank" rel="noreferrer">script.new</a> από υπολογιστή, με τον λογαριασμό Google που θέλεις.</li>
            <li>Σβήσε ό,τι γράφει εκεί, κάνε επικόλληση (Ctrl+V) και αποθήκευσε (Ctrl+S).</li>
            <li>Πάνω, δίπλα στο «Debug», διάλεξε <b>start</b> και πάτα <b>Run</b>.</li>
            <li>Δώσε την άδεια που ζητάει το Google. Αν γράψει ότι η εφαρμογή δεν έχει επαληθευτεί, πάτα Advanced και μετά «Go to». Είναι το δικό σου πρόγραμμα.</li>
            <li>Σε λίγα λεπτά θα δεις εδώ την ώρα του πρώτου αντιγράφου, και στο Drive τον φάκελο «myERP αντίγραφα».</li>
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
